<?php
declare(strict_types=1);

/**
 * GameEngine — the poker rules engine. Pure functions: state array in, state
 * array out. No database access. See SPEC.md ("Variants", "Betting engine
 * rules", game-state JSON shape) for the binding contract.
 *
 * Supported variants: holdem, draw (5-card draw), stud (5-card stud).
 * Betting is no-limit for all variants. All chip amounts are integers.
 */

require_once __DIR__ . '/Cards.php';
require_once __DIR__ . '/HandEvaluator.php';

class InvalidActionException extends Exception
{
}

class GameEngine
{
    const RUNOUT_DELAY_MS   = 1500;
    const HAND_OVER_MS      = 6000;
    const HAND_OVER_BOTS_MS = 3500;
    const BOT_DELAY_MIN_MS  = 900;
    const BOT_DELAY_MAX_MS  = 2600;
    const SITOUT_DELAY_MS   = 500;
    const LOG_MAX           = 60;
    const TICK_MAX_LOOPS    = 25;

    // ------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------

    /**
     * Build the initial game state and start hand #1.
     *
     * @param array $players seat => ['name','isBot','botStyle','avatar']
     * @param array $config  see SPEC.md Config JSON
     * @param int   $nowMs   unix ms
     */
    public static function initGame(array $players, array $config, int $nowMs): array
    {
        $variant = self::variant($config);
        if ($variant === '') {
            throw new InvalidArgumentException('Invalid variant in config.');
        }
        $n = count($players);
        if ($n < 2 || $n > 8) {
            throw new InvalidArgumentException('Need 2..8 players, got ' . $n . '.');
        }
        $chips = self::cfg($config, 'startingChips', 2000);
        if ($chips < 1) {
            throw new InvalidArgumentException('startingChips must be positive.');
        }

        $ps = array();
        foreach ($players as $seat => $info) {
            if (!is_int($seat) || $seat < 0 || $seat > 7) {
                throw new InvalidArgumentException('Seat numbers must be integers 0..7.');
            }
            if (!is_array($info)) {
                throw new InvalidArgumentException('Bad player info for seat ' . $seat . '.');
            }
            $name = isset($info['name']) && is_string($info['name']) && $info['name'] !== ''
                ? $info['name'] : ('Player ' . ($seat + 1));
            $ps[$seat] = array(
                'name'           => $name,
                'isBot'          => !empty($info['isBot']),
                'botStyle'       => isset($info['botStyle']) && is_string($info['botStyle']) ? $info['botStyle'] : null,
                'avatar'         => isset($info['avatar']) && is_string($info['avatar']) ? $info['avatar'] : '',
                'chips'          => $chips,
                'betThisStreet'  => 0,
                'totalInvested'  => 0,
                'folded'         => false,
                'allIn'          => false,
                'out'            => false,
                'sittingOut'     => false,
                'cards'          => array(),
                'upCards'        => array(),
                'hasDrawn'       => false,
                'drawCount'      => null,
                'actedThisRound' => false,
                'canRaise'       => true,
                'lastAction'     => null,
                'revealed'       => false,
            );
        }
        ksort($ps);

        $state = array(
            'handNumber'        => 0,
            'phase'             => 'hand_over',
            'street'            => 0,
            'dealerSeat'        => null,
            'actionSeat'        => null,
            'actionDeadline'    => 0,
            'deck'              => array(),
            'muck'              => array(),
            'board'             => array(),
            'currentBet'        => 0,
            'minRaise'          => 0,
            'lastAggressorSeat' => null,
            'pots'              => array(),
            'players'           => $ps,
            'results'           => null,
            'autoAdvanceAt'     => 0,
            'botActAfter'       => 0,
            'log'               => array(),
            'chatSeq'           => 0,
        );
        return self::startHand($state, $config, $nowMs);
    }

    /**
     * Start the next hand (or detect game over). Preserves chips, log, seats.
     */
    public static function startHand(array $state, array $config, int $nowMs): array
    {
        // Bust players with no chips.
        foreach ($state['players'] as $s => $p) {
            if ($p['chips'] <= 0) {
                $state['players'][$s]['out'] = true;
            }
        }
        $alive = array();
        foreach ($state['players'] as $s => $p) {
            if (!$p['out']) {
                $alive[] = $s;
            }
        }
        if (count($alive) < 2) {
            $state['phase'] = 'game_over';
            self::clearTurn($state);
            $state['autoAdvanceAt'] = 0;
            $state['deck'] = array();
            if (count($alive) === 1) {
                $w = $alive[0];
                self::addLog($state, 'info', $state['players'][$w]['name'] . ' wins the game!', $w, $nowMs);
            }
            return $state;
        }

        $state['handNumber'] = (int) $state['handNumber'] + 1;

        // Dealer button: first hand picks a random live seat, then moves
        // clockwise to the next seat with chips.
        if ($state['dealerSeat'] === null || !isset($state['players'][$state['dealerSeat']])) {
            $state['dealerSeat'] = $alive[mt_rand(0, count($alive) - 1)];
        } else {
            $next = self::findFrom($state, ((int) $state['dealerSeat'] + 1) % 8, function ($p) {
                return !$p['out'];
            });
            $state['dealerSeat'] = $next === null ? $alive[0] : $next;
        }

        // Reset per-hand player fields (chips/name/flags preserved).
        foreach ($state['players'] as $s => $p) {
            $state['players'][$s]['betThisStreet']  = 0;
            $state['players'][$s]['totalInvested']  = 0;
            $state['players'][$s]['folded']         = false;
            $state['players'][$s]['allIn']          = false;
            $state['players'][$s]['cards']          = array();
            $state['players'][$s]['upCards']        = array();
            $state['players'][$s]['hasDrawn']       = false;
            $state['players'][$s]['drawCount']      = null;
            $state['players'][$s]['actedThisRound'] = false;
            $state['players'][$s]['canRaise']       = true;
            $state['players'][$s]['lastAction']     = null;
            $state['players'][$s]['revealed']       = false;
        }

        if (isset($state['_testDeck']) && is_array($state['_testDeck']) && count($state['_testDeck']) >= 15) {
            $state['deck'] = array_values($state['_testDeck']);
            unset($state['_testDeck']);
        } else {
            unset($state['_testDeck']);
            $state['deck'] = Cards::shuffled();
        }
        $state['muck']              = array();
        $state['board']             = array();
        $state['pots']              = array();
        $state['results']           = null;
        $state['street']            = 0;
        $state['phase']             = 'acting';
        $state['currentBet']        = 0;
        $state['minRaise']          = self::betUnit($config);
        $state['lastAggressorSeat'] = null;
        $state['autoAdvanceAt']     = 0;
        self::clearTurn($state);

        $variant = self::variant($config);
        $labels = array('holdem' => "Texas Hold'em", 'draw' => '5-Card Draw', 'stud' => '5-Card Stud');
        self::addLog($state, 'info', 'Hand #' . $state['handNumber'] . ' — ' . $labels[$variant], null, $nowMs);

        if ($variant === 'stud') {
            self::startStudHand($state, $config, $nowMs);
        } else {
            self::startBlindHand($state, $config, $variant === 'draw' ? 5 : 2, $nowMs);
        }
        return $state;
    }

    // ------------------------------------------------------------------
    // Hand-start helpers
    // ------------------------------------------------------------------

    /** Hold'em / draw: post blinds, deal hole cards, open preflop action. */
    private static function startBlindHand(array &$state, array $config, int $holeCount, int $nowMs): void
    {
        $dealer = (int) $state['dealerSeat'];
        $aliveFn = function ($p) {
            return !$p['out'];
        };
        $aliveCount = self::countWhere($state, $aliveFn);
        $sb = self::cfg($config, 'smallBlind', 10);
        $bb = $sb * 2;

        if ($aliveCount === 2) {
            $sbSeat = $dealer; // heads-up: dealer is the small blind
            $bbSeat = self::findFrom($state, ($dealer + 1) % 8, $aliveFn);
        } else {
            $sbSeat = self::findFrom($state, ($dealer + 1) % 8, $aliveFn);
            $bbSeat = self::findFrom($state, ($sbSeat + 1) % 8, $aliveFn);
        }

        $paid = self::postForced($state, $sbSeat, $sb, 'blind', true);
        self::addLog($state, 'action', $state['players'][$sbSeat]['name'] . ' posts small blind ' . $paid
            . ($state['players'][$sbSeat]['allIn'] ? ' (all in)' : ''), $sbSeat, $nowMs);
        $paid = self::postForced($state, $bbSeat, $bb, 'blind', true);
        self::addLog($state, 'action', $state['players'][$bbSeat]['name'] . ' posts big blind ' . $paid
            . ($state['players'][$bbSeat]['allIn'] ? ' (all in)' : ''), $bbSeat, $nowMs);

        // The big blind is a full bet even when posted short all-in.
        $state['currentBet']        = $bb;
        $state['minRaise']          = $bb;
        $state['lastAggressorSeat'] = null;

        for ($r = 0; $r < $holeCount; $r++) {
            self::dealRound($state, 'cards', $aliveFn);
        }
        self::addLog($state, 'deal', $holeCount . ' cards dealt to each player', null, $nowMs);

        // First to act: left of the big blind (heads-up: the dealer/SB).
        self::startRound($state, $config, ($bbSeat + 1) % 8, $nowMs);
    }

    /** Stud: antes, 1 down + 1 up, bring-in by lowest up card. */
    private static function startStudHand(array &$state, array $config, int $nowMs): void
    {
        $aliveFn = function ($p) {
            return !$p['out'];
        };
        $ante = self::cfg($config, 'ante', 0);
        $sb   = self::cfg($config, 'smallBlind', 10);

        if ($ante > 0) {
            $seat = self::findFrom($state, ((int) $state['dealerSeat'] + 1) % 8, $aliveFn);
            $first = $seat;
            do {
                self::postForced($state, $seat, $ante, 'ante', false);
                $seat = self::findFrom($state, ($seat + 1) % 8, $aliveFn);
            } while ($seat !== null && $seat !== $first);
            self::addLog($state, 'info', 'Antes posted (' . $ante . ' each)', null, $nowMs);
        }

        self::dealRound($state, 'cards', $aliveFn);   // 1 down
        self::dealRound($state, 'upCards', $aliveFn); // 1 up
        self::addLog($state, 'deal', 'One card down, one card up', null, $nowMs);

        // Bring-in: lowest up card; suit tiebreak c<d<h<s (lowest brings in).
        $bringSeat = null;
        $bringKey = null;
        foreach ($state['players'] as $s => $p) {
            if ($p['out'] || empty($p['upCards'])) {
                continue;
            }
            $card = $p['upCards'][0];
            $key = Cards::rank($card) * 4 + Cards::suitOrder($card);
            if ($bringKey === null || $key < $bringKey) {
                $bringKey = $key;
                $bringSeat = $s;
            }
        }

        $paid = self::postForced($state, $bringSeat, $sb, 'bringin', true);
        self::addLog($state, 'action', $state['players'][$bringSeat]['name'] . ' brings in for ' . $paid
            . ($state['players'][$bringSeat]['allIn'] ? ' (all in)' : ''), $bringSeat, $nowMs);

        // The bring-in is a full forced bet of smallBlind; min raise increment
        // is the game's bet unit (smallBlind*2) per spec.
        $state['currentBet']        = $sb;
        $state['minRaise']          = self::betUnit($config);
        $state['lastAggressorSeat'] = null;

        self::startRound($state, $config, ($bringSeat + 1) % 8, $nowMs);
    }

    /**
     * Post a forced amount (blind/ante/bring-in), capped by stack.
     * Antes do not count toward betThisStreet ($toStreet=false).
     */
    private static function postForced(array &$state, int $seat, int $amount, string $label, bool $toStreet): int
    {
        $p = &$state['players'][$seat];
        $pay = min($amount, $p['chips']);
        if ($pay < 0) {
            $pay = 0;
        }
        $p['chips'] -= $pay;
        if ($toStreet) {
            $p['betThisStreet'] += $pay;
        }
        $p['totalInvested'] += $pay;
        if ($p['chips'] === 0) {
            $p['allIn'] = true;
        }
        $p['lastAction'] = $label;
        unset($p);
        return $pay;
    }

    /** Deal one card to each player passing $pred, clockwise from dealer+1. */
    private static function dealRound(array &$state, string $pile, callable $pred): void
    {
        $start = ((int) $state['dealerSeat'] + 1) % 8;
        for ($i = 0; $i < 8; $i++) {
            $s = ($start + $i) % 8;
            if (!isset($state['players'][$s])) {
                continue;
            }
            if (!$pred($state['players'][$s], $s)) {
                continue;
            }
            $card = array_pop($state['deck']);
            if ($card === null) {
                throw new RuntimeException('Deck exhausted while dealing.');
            }
            $state['players'][$s][$pile][] = $card;
        }
    }

    // ------------------------------------------------------------------
    // Actions
    // ------------------------------------------------------------------

    /**
     * Apply a player action. $params: ['amount'=>int] for bet/raise (raise-TO
     * total for the street); ['discards'=>['As','2c']] for 'draw'.
     *
     * @throws InvalidActionException on any illegal action
     */
    public static function applyAction(array $state, array $config, int $seat, string $action, array $params, int $nowMs): array
    {
        if (!isset($state['players'][$seat])) {
            throw new InvalidActionException('No such seat.');
        }
        $phase = $state['phase'];
        if ($phase !== 'acting' && $phase !== 'drawing') {
            throw new InvalidActionException('No action is expected right now.');
        }
        if ($state['actionSeat'] !== $seat) {
            throw new InvalidActionException('It is not your turn.');
        }
        $p = $state['players'][$seat];
        if ($p['out'] || $p['folded']) {
            throw new InvalidActionException('You are not in this hand.');
        }

        if ($phase === 'drawing') {
            if ($action !== 'draw') {
                throw new InvalidActionException('Choose cards to discard (or stand pat).');
            }
            return self::applyDraw($state, $config, $seat, $params, $nowMs);
        }
        if ($action === 'draw') {
            throw new InvalidActionException('It is not the drawing round.');
        }

        $name = $p['name'];
        $currentBet = (int) $state['currentBet'];
        $owed = $currentBet - $p['betThisStreet'];

        switch ($action) {
            case 'fold':
                $state['players'][$seat]['folded'] = true;
                $state['players'][$seat]['actedThisRound'] = true;
                $state['players'][$seat]['lastAction'] = 'fold';
                // Cards go to the muck (needed for the draw-variant reshuffle).
                $state['muck'] = array_merge($state['muck'], $p['cards'], $p['upCards']);
                $state['players'][$seat]['cards'] = array();
                $state['players'][$seat]['upCards'] = array();
                self::addLog($state, 'action', $name . ' folds', $seat, $nowMs);
                break;

            case 'check':
                if ($owed > 0) {
                    throw new InvalidActionException('You cannot check facing a bet — call, raise or fold.');
                }
                $state['players'][$seat]['actedThisRound'] = true;
                $state['players'][$seat]['lastAction'] = 'check';
                self::addLog($state, 'action', $name . ' checks', $seat, $nowMs);
                break;

            case 'call':
                if ($owed <= 0) {
                    throw new InvalidActionException('Nothing to call — check instead.');
                }
                $pay = min($owed, $p['chips']);
                self::commitChips($state, $seat, $pay);
                $state['players'][$seat]['actedThisRound'] = true;
                $allIn = $state['players'][$seat]['allIn'];
                $state['players'][$seat]['lastAction'] = $allIn ? 'allin' : 'call';
                self::addLog($state, 'action', $name . ' calls ' . $pay . ($allIn ? ' (all in)' : ''), $seat, $nowMs);
                break;

            case 'bet':
                if ($currentBet > 0) {
                    throw new InvalidActionException('There is already a bet — raise instead.');
                }
                $amount = self::intParam($params, 'amount');
                $maxTo = $p['betThisStreet'] + $p['chips'];
                $unit = self::betUnit($config);
                if ($amount < 1 || $amount > $maxTo) {
                    throw new InvalidActionException('Invalid bet amount.');
                }
                if ($amount < $unit && $amount < $maxTo) {
                    throw new InvalidActionException('Minimum bet is ' . $unit . ' (or all-in for less).');
                }
                self::applyAggression($state, $config, $seat, $amount, $nowMs, 'bet');
                break;

            case 'raise':
                if ($currentBet <= 0) {
                    throw new InvalidActionException('Nothing to raise — bet instead.');
                }
                if (!$p['canRaise']) {
                    throw new InvalidActionException('You cannot re-raise — the short all-in did not reopen the betting.');
                }
                if (!self::hasOtherCanAct($state, $seat)) {
                    throw new InvalidActionException('No opponents can respond — call or fold.');
                }
                $amount = self::intParam($params, 'amount');
                $maxTo = $p['betThisStreet'] + $p['chips'];
                if ($amount <= $currentBet) {
                    throw new InvalidActionException('A raise must exceed the current bet of ' . $currentBet . '.');
                }
                if ($amount > $maxTo) {
                    throw new InvalidActionException('You do not have enough chips for that raise.');
                }
                $minTo = $currentBet + (int) $state['minRaise'];
                if ($amount < $minTo && $amount < $maxTo) {
                    throw new InvalidActionException('Minimum raise is to ' . $minTo . ' (or all-in for less).');
                }
                self::applyAggression($state, $config, $seat, $amount, $nowMs, 'raise');
                break;

            default:
                throw new InvalidActionException('Unknown action: ' . $action);
        }

        self::afterBetAction($state, $config, $seat, $nowMs);
        return $state;
    }

    /** Shared bet/raise bookkeeping incl. full-raise vs short all-in rules. */
    private static function applyAggression(array &$state, array $config, int $seat, int $amount, int $nowMs, string $kind): void
    {
        $p = $state['players'][$seat];
        $pay = $amount - $p['betThisStreet'];
        if ($pay <= 0 || $pay > $p['chips']) {
            throw new InvalidActionException('Invalid amount.');
        }
        self::commitChips($state, $seat, $pay);
        $increment = $amount - (int) $state['currentBet'];
        $isFull = $increment >= (int) $state['minRaise'];
        $state['currentBet'] = $amount;

        if ($isFull) {
            // A full bet/raise reopens the action for everyone.
            $state['minRaise'] = $increment;
            $state['lastAggressorSeat'] = $seat;
            foreach ($state['players'] as $s => $q) {
                if ($s === $seat || $q['out'] || $q['folded']) {
                    continue;
                }
                $state['players'][$s]['actedThisRound'] = false;
                $state['players'][$s]['canRaise'] = true;
            }
        } else {
            // Short all-in: players who already acted may call/fold but NOT re-raise.
            foreach ($state['players'] as $s => $q) {
                if ($s === $seat || $q['out'] || $q['folded']) {
                    continue;
                }
                if ($q['actedThisRound']) {
                    $state['players'][$s]['canRaise'] = false;
                }
            }
        }

        $state['players'][$seat]['actedThisRound'] = true;
        $allIn = $state['players'][$seat]['allIn'];
        $state['players'][$seat]['lastAction'] = $allIn ? 'allin' : $kind;
        $verb = $kind === 'bet' ? ('bets ' . $amount) : ('raises to ' . $amount);
        self::addLog($state, 'action', $p['name'] . ' ' . $verb . ($allIn ? ' (all in)' : ''), $seat, $nowMs);
    }

    /** Move chips from a player's stack into their street bet + hand total. */
    private static function commitChips(array &$state, int $seat, int $pay): void
    {
        $p = &$state['players'][$seat];
        $p['chips'] -= $pay;
        $p['betThisStreet'] += $pay;
        $p['totalInvested'] += $pay;
        if ($p['chips'] === 0) {
            $p['allIn'] = true;
        }
        unset($p);
    }

    /** After a betting action: fold-win, round end, or pass the action on. */
    private static function afterBetAction(array &$state, array $config, int $seat, int $nowMs): void
    {
        if (self::countWhere($state, array(__CLASS__, 'pInHand')) <= 1) {
            self::finishByFolds($state, $config, $nowMs);
            return;
        }
        if (self::roundComplete($state)) {
            self::endBettingRound($state, $config, $nowMs);
            return;
        }
        $next = self::nextActorAfter($state, $seat);
        if ($next === null) {
            // Defensive: nobody owes action — treat the round as complete.
            self::endBettingRound($state, $config, $nowMs);
            return;
        }
        self::assignTurn($state, $config, $next, $nowMs);
    }

    /** Draw-variant discard/replace for the acting player. */
    private static function applyDraw(array $state, array $config, int $seat, array $params, int $nowMs): array
    {
        $discards = isset($params['discards']) ? $params['discards'] : array();
        if (!is_array($discards)) {
            throw new InvalidActionException('discards must be an array of card codes.');
        }
        $discards = array_values($discards);
        if (count($discards) > 5) {
            throw new InvalidActionException('You may discard at most 5 cards.');
        }
        $hand = $state['players'][$seat]['cards'];
        $seen = array();
        foreach ($discards as $card) {
            if (!is_string($card) || isset($seen[$card]) || !in_array($card, $hand, true)) {
                throw new InvalidActionException('Invalid discard selection.');
            }
            $seen[$card] = true;
        }

        // Remove discards from the hand.
        $kept = array();
        foreach ($hand as $card) {
            if (!isset($seen[$card])) {
                $kept[] = $card;
            }
        }

        // Deal replacements; reshuffle the muck (NOT this player's own fresh
        // discards) if the deck runs out.
        $need = count($discards);
        for ($i = 0; $i < $need; $i++) {
            if (empty($state['deck'])) {
                $state['deck'] = self::shuffleCards($state['muck']);
                $state['muck'] = array();
                self::addLog($state, 'info', 'Deck exhausted — muck reshuffled', null, $nowMs);
                if (empty($state['deck'])) {
                    break; // cannot happen with <=8 players; defensive
                }
            }
            $kept[] = array_pop($state['deck']);
        }
        $state['muck'] = array_merge($state['muck'], $discards);

        $state['players'][$seat]['cards'] = $kept;
        $state['players'][$seat]['hasDrawn'] = true;
        $state['players'][$seat]['drawCount'] = $need;
        $state['players'][$seat]['lastAction'] = 'draw';
        $name = $state['players'][$seat]['name'];
        self::addLog($state, 'action', $need === 0 ? ($name . ' stands pat') : ($name . ' draws ' . $need), $seat, $nowMs);

        // Next drawer in seat order, or move to the postdraw betting round.
        $next = self::findFrom($state, ($seat + 1) % 8, function ($p) {
            return !$p['out'] && !$p['folded'] && !$p['hasDrawn'];
        });
        if ($next !== null) {
            self::assignTurn($state, $config, $next, $nowMs);
            return $state;
        }

        $state['phase'] = 'acting';
        $state['street'] = 1;
        self::resetStreetBets($state, $config);
        self::addLog($state, 'street', 'Draw complete — final betting round', null, $nowMs);
        self::startRound($state, $config, ((int) $state['dealerSeat'] + 1) % 8, $nowMs);
        return $state;
    }

    // ------------------------------------------------------------------
    // Betting round flow
    // ------------------------------------------------------------------

    /** Open a betting round: end it immediately if nobody can act. */
    private static function startRound(array &$state, array $config, int $candidateSeat, int $nowMs): void
    {
        if (self::countWhere($state, array(__CLASS__, 'pInHand')) <= 1) {
            self::finishByFolds($state, $config, $nowMs);
            return;
        }
        if (self::roundComplete($state)) {
            self::endBettingRound($state, $config, $nowMs);
            return;
        }
        $currentBet = (int) $state['currentBet'];
        $seat = self::findFrom($state, $candidateSeat % 8, function ($p) use ($currentBet) {
            return self::pCanAct($p) && (!$p['actedThisRound'] || $p['betThisStreet'] < $currentBet);
        });
        if ($seat === null) {
            self::endBettingRound($state, $config, $nowMs); // defensive
            return;
        }
        self::assignTurn($state, $config, $seat, $nowMs);
    }

    /**
     * A betting round is complete when every non-folded, non-all-in player has
     * acted since the last full raise and matched the current bet — or when at
     * most one such player remains and they have matched.
     */
    private static function roundComplete(array $state): bool
    {
        $currentBet = (int) $state['currentBet'];
        $canAct = array();
        foreach ($state['players'] as $s => $p) {
            if (self::pCanAct($p)) {
                $canAct[] = $s;
            }
        }
        if (count($canAct) === 0) {
            return true;
        }
        if (count($canAct) === 1) {
            return $state['players'][$canAct[0]]['betThisStreet'] >= $currentBet;
        }
        foreach ($canAct as $s) {
            $p = $state['players'][$s];
            if (!$p['actedThisRound'] || $p['betThisStreet'] < $currentBet) {
                return false;
            }
        }
        return true;
    }

    /** Next player clockwise after $seat who still owes action. */
    private static function nextActorAfter(array $state, int $seat): ?int
    {
        $currentBet = (int) $state['currentBet'];
        return self::findFrom($state, ($seat + 1) % 8, function ($p) use ($currentBet) {
            return self::pCanAct($p) && (!$p['actedThisRound'] || $p['betThisStreet'] < $currentBet);
        });
    }

    /** Betting on the current street is done — advance the hand. */
    private static function endBettingRound(array &$state, array $config, int $nowMs): void
    {
        $variant = self::variant($config);
        $last = count(self::streets($variant)) - 1;

        if ($variant === 'draw' && (int) $state['street'] === 0) {
            // Drawing phase happens even if players are all-in.
            self::resetStreetBets($state, $config);
            $state['phase'] = 'drawing';
            $first = self::findFrom($state, ((int) $state['dealerSeat'] + 1) % 8, function ($p) {
                return !$p['out'] && !$p['folded'] && !$p['hasDrawn'];
            });
            if ($first === null) {
                // Defensive: everyone somehow drew already.
                $state['phase'] = 'acting';
                $state['street'] = 1;
                self::startRound($state, $config, ((int) $state['dealerSeat'] + 1) % 8, $nowMs);
                return;
            }
            self::addLog($state, 'street', 'Drawing round — discard up to 5 cards', null, $nowMs);
            self::assignTurn($state, $config, $first, $nowMs);
            return;
        }

        if ((int) $state['street'] >= $last) {
            self::showdown($state, $config, $nowMs);
            return;
        }

        if (self::countWhere($state, array(__CLASS__, 'pCanAct')) <= 1) {
            self::enterRunout($state, $config, $nowMs);
            return;
        }

        // Normal street advance.
        self::resetStreetBets($state, $config);
        $state['street'] = (int) $state['street'] + 1;
        self::dealStreetCards($state, $config, $nowMs);
        self::startRound($state, $config, self::firstActorCandidate($state, $config), $nowMs);
    }

    /** New betting street: clear street bets and reopen raising rights. */
    private static function resetStreetBets(array &$state, array $config): void
    {
        $state['currentBet'] = 0;
        $state['minRaise'] = self::betUnit($config);
        $state['lastAggressorSeat'] = null;
        foreach ($state['players'] as $s => $p) {
            $state['players'][$s]['betThisStreet'] = 0;
            $state['players'][$s]['actedThisRound'] = false;
            $state['players'][$s]['canRaise'] = true;
            // Clear every player's last action when a betting round ends so the
            // UI badge can't be mistaken for something they did this round.
            // Folded players stay dimmed with mucked cards and all-in players
            // keep their own ALL-IN badge, so no state is lost here.
            $state['players'][$s]['lastAction'] = null;
        }
    }

    /** Deal the cards for the street the hand just advanced to. */
    private static function dealStreetCards(array &$state, array $config, int $nowMs): void
    {
        $variant = self::variant($config);
        $street = (int) $state['street'];
        if ($variant === 'holdem') {
            $n = $street === 1 ? 3 : 1;
            $dealt = array();
            for ($i = 0; $i < $n; $i++) {
                $card = array_pop($state['deck']);
                if ($card === null) {
                    throw new RuntimeException('Deck exhausted while dealing the board.');
                }
                $state['board'][] = $card;
                $dealt[] = $card;
            }
            $names = array(1 => 'Flop', 2 => 'Turn', 3 => 'River');
            self::addLog($state, 'street', $names[$street] . ': ' . implode(' ', $dealt), null, $nowMs);
        } elseif ($variant === 'stud') {
            self::dealRound($state, 'upCards', function ($p) {
                return !$p['out'] && !$p['folded'];
            });
            $names = array(1 => 'Third', 2 => 'Fourth', 3 => 'Fifth');
            self::addLog($state, 'street', $names[$street] . ' street dealt', null, $nowMs);
        }
        // draw: no cards are dealt on street advance (handled by the drawing phase)
    }

    /** Who opens the betting on a fresh street? (candidate seat number) */
    private static function firstActorCandidate(array $state, array $config): int
    {
        $variant = self::variant($config);
        if ($variant !== 'stud') {
            return ((int) $state['dealerSeat'] + 1) % 8; // left of dealer
        }
        // Stud: best showing up cards opens; ties -> earliest clockwise from dealer+1.
        $bestSeat = null;
        $bestScore = null;
        $start = ((int) $state['dealerSeat'] + 1) % 8;
        for ($i = 0; $i < 8; $i++) {
            $s = ($start + $i) % 8;
            if (!isset($state['players'][$s])) {
                continue;
            }
            $p = $state['players'][$s];
            if ($p['out'] || $p['folded'] || empty($p['upCards'])) {
                continue;
            }
            $score = HandEvaluator::partialScore($p['upCards']);
            if ($bestScore === null || HandEvaluator::compare($score, $bestScore) > 0) {
                $bestScore = $score;
                $bestSeat = $s;
            }
        }
        return $bestSeat === null ? $start : $bestSeat;
    }

    /** All-in situation with cards to come: stage the reveal. */
    private static function enterRunout(array &$state, array $config, int $nowMs): void
    {
        self::resetStreetBets($state, $config);
        self::clearTurn($state);
        $state['phase'] = 'runout';
        foreach ($state['players'] as $s => $p) {
            if (self::pInHand($p)) {
                $state['players'][$s]['revealed'] = true;
            }
        }
        $state['autoAdvanceAt'] = $nowMs + self::RUNOUT_DELAY_MS;
        self::addLog($state, 'info', 'All in — dealing out the remaining cards', null, $nowMs);
    }

    /** One staged runout step: deal the next street, or reach showdown. */
    private static function runoutStep(array &$state, array $config, int $nowMs): void
    {
        $last = count(self::streets(self::variant($config))) - 1;
        if ((int) $state['street'] < $last) {
            $state['street'] = (int) $state['street'] + 1;
            self::dealStreetCards($state, $config, $nowMs);
            $state['autoAdvanceAt'] = $nowMs + self::RUNOUT_DELAY_MS;
        } else {
            self::showdown($state, $config, $nowMs);
        }
    }

    // ------------------------------------------------------------------
    // Showdown / pots / results
    // ------------------------------------------------------------------

    /** Reveal, evaluate, build side pots, award, set results + hand_over. */
    private static function showdown(array &$state, array $config, int $nowMs): void
    {
        self::resetStreetBets($state, $config);
        self::clearTurn($state);
        $variant = self::variant($config);

        $scores = array();
        $hands = array();
        foreach ($state['players'] as $s => $p) {
            if (!self::pInHand($p)) {
                continue;
            }
            $state['players'][$s]['revealed'] = true;
            if ($variant === 'holdem') {
                $own = $p['cards'];
                $eval = HandEvaluator::best(array_merge($p['cards'], $state['board']));
            } elseif ($variant === 'stud') {
                $own = array_merge($p['cards'], $p['upCards']);
                $eval = HandEvaluator::best($own);
            } else { // draw
                $own = $p['cards'];
                $eval = HandEvaluator::best($own);
            }
            $scores[$s] = $eval['score'];
            $hands[$s] = array(
                'cards'    => array_values($own),
                'rankName' => $eval['name'],
                'best5'    => $eval['cards'],
            );
        }

        $pots = self::buildPots($state);
        $names = array();
        foreach ($hands as $s => $h) {
            $names[$s] = $h['rankName'];
        }
        $awarded = self::awardPots($state, $pots, $scores, $names, $nowMs);

        self::finishHand($state, $config, 'showdown', $awarded['pots'], $hands, $awarded['winnings'], $nowMs);
    }

    /** Everyone else folded: sole remaining player takes the pot(s) unseen. */
    private static function finishByFolds(array &$state, array $config, int $nowMs): void
    {
        self::resetStreetBets($state, $config);
        self::clearTurn($state);
        $pots = self::buildPots($state);
        $awarded = self::awardPots($state, $pots, null, null, $nowMs);
        self::finishHand($state, $config, 'folds', $awarded['pots'], array(), $awarded['winnings'], $nowMs);
    }

    /**
     * Layer pots by distinct totalInvested of non-folded players. Folded
     * players' chips are included in the layers they reach but folded players
     * are never eligible. Any contribution above the highest non-folded level
     * (defensive) is added to the top pot.
     *
     * @return array[] [['amount'=>int,'eligible'=>int[]], ...]
     */
    private static function buildPots(array $state): array
    {
        $levels = array();
        $inHandSeats = array();
        foreach ($state['players'] as $s => $p) {
            if (self::pInHand($p)) {
                $inHandSeats[] = $s;
                if ($p['totalInvested'] > 0) {
                    $levels[$p['totalInvested']] = true;
                }
            }
        }
        $levels = array_keys($levels);
        sort($levels);

        $pots = array();
        $prev = 0;
        foreach ($levels as $level) {
            $amount = 0;
            $eligible = array();
            foreach ($state['players'] as $s => $p) {
                $inv = (int) $p['totalInvested'];
                if ($inv > $prev) {
                    $amount += min($inv, $level) - $prev;
                }
                if (self::pInHand($p) && $inv >= $level) {
                    $eligible[] = $s;
                }
            }
            $pots[] = array('amount' => $amount, 'eligible' => $eligible);
            $prev = $level;
        }

        // Defensive: money invested above the top eligible level (should not
        // happen with legal action sequences) still belongs in a pot.
        $overflow = 0;
        foreach ($state['players'] as $p) {
            if ($p['totalInvested'] > $prev) {
                $overflow += $p['totalInvested'] - $prev;
            }
        }
        if ($overflow > 0) {
            if (!empty($pots)) {
                $pots[count($pots) - 1]['amount'] += $overflow;
            } else {
                $pots[] = array('amount' => $overflow, 'eligible' => $inHandSeats);
            }
        }
        return $pots;
    }

    /**
     * Pick winners per pot ($scores null = fold win), pay chips, log.
     * Odd chips go one each to the earliest eligible winners clockwise from
     * dealer+1.
     *
     * @return array ['pots'=>array with winners/share, 'winnings'=>seat=>int]
     */
    private static function awardPots(array &$state, array $pots, ?array $scores, ?array $names, int $nowMs): array
    {
        $winnings = array();
        $outPots = array();
        foreach ($pots as $pot) {
            $eligible = $pot['eligible'];
            $winners = array();
            if ($scores === null) {
                $winners = $eligible;
            } else {
                $best = null;
                foreach ($eligible as $s) {
                    if (!isset($scores[$s])) {
                        continue;
                    }
                    $cmp = $best === null ? 1 : HandEvaluator::compare($scores[$s], $scores[$best]);
                    if ($cmp > 0) {
                        $best = $s;
                    }
                }
                if ($best !== null) {
                    foreach ($eligible as $s) {
                        if (isset($scores[$s]) && HandEvaluator::compare($scores[$s], $scores[$best]) === 0) {
                            $winners[] = $s;
                        }
                    }
                }
            }
            if (empty($winners)) {
                $winners = $eligible; // defensive
            }

            // Order winners clockwise from dealer+1 for the odd-chip rule.
            $dealer = (int) $state['dealerSeat'];
            usort($winners, function ($a, $b) use ($dealer) {
                $ka = (($a - $dealer - 1) % 8 + 8) % 8;
                $kb = (($b - $dealer - 1) % 8 + 8) % 8;
                return $ka - $kb;
            });

            $n = count($winners);
            $share = $n > 0 ? intdiv($pot['amount'], $n) : 0;
            $rem = $n > 0 ? $pot['amount'] % $n : 0;
            foreach ($winners as $i => $s) {
                $take = $share + ($i < $rem ? 1 : 0);
                $state['players'][$s]['chips'] += $take;
                $winnings[$s] = (isset($winnings[$s]) ? $winnings[$s] : 0) + $take;
            }

            foreach ($winners as $s) {
                if ($pot['amount'] <= 0) {
                    continue;
                }
                $msg = $state['players'][$s]['name'] . ' wins ' . ($n > 1 ? intdiv($pot['amount'], $n) : $pot['amount']);
                if ($names !== null && isset($names[$s])) {
                    $msg .= ' with ' . $names[$s];
                } elseif ($scores === null) {
                    $msg .= ' (everyone else folded)';
                }
                self::addLog($state, 'win', $msg, $s, $nowMs);
            }

            $outPots[] = array(
                'amount'   => $pot['amount'],
                'eligible' => array_values($eligible),
                'winners'  => array_values($winners),
                'share'    => $share,
            );
        }
        return array('pots' => $outPots, 'winnings' => $winnings);
    }

    /** Common hand-end bookkeeping: results, phase, auto-advance timer. */
    private static function finishHand(array &$state, array $config, string $reason, array $pots, array $hands, array $winnings, int $nowMs): void
    {
        $net = array();
        $botsOnly = true;
        foreach ($state['players'] as $s => $p) {
            if ($p['out']) {
                continue;
            }
            $net[$s] = (isset($winnings[$s]) ? $winnings[$s] : 0) - (int) $p['totalInvested'];
            if (!$p['isBot']) {
                $botsOnly = false;
            }
        }
        $state['pots'] = $pots;
        $state['results'] = array(
            'reason'   => $reason,
            'pots'     => $pots,
            'hands'    => $hands,
            'netChips' => $net,
        );
        $state['phase'] = 'hand_over';
        self::clearTurn($state);
        $state['autoAdvanceAt'] = $nowMs + ($botsOnly ? self::HAND_OVER_BOTS_MS : self::HAND_OVER_MS);
    }

    // ------------------------------------------------------------------
    // tick(): due server work (bots, runout, next hand, timeouts)
    // ------------------------------------------------------------------

    /**
     * Advance all due timers. Bounded loop so a single request stays fast.
     *
     * @return array [newState, bool changed]
     */
    public static function tick(array $state, array $config, int $nowMs): array
    {
        $changed = false;
        for ($i = 0; $i < self::TICK_MAX_LOOPS; $i++) {
            $phase = $state['phase'];

            if ($phase === 'game_over') {
                break;
            }

            if ($phase === 'hand_over') {
                if ($state['autoAdvanceAt'] > 0 && $nowMs >= $state['autoAdvanceAt']) {
                    $state = self::startHand($state, $config, $nowMs);
                    $changed = true;
                    continue;
                }
                break;
            }

            if ($phase === 'runout') {
                if ($state['autoAdvanceAt'] > 0 && $nowMs >= $state['autoAdvanceAt']) {
                    self::runoutStep($state, $config, $nowMs);
                    $changed = true;
                    continue;
                }
                break;
            }

            if ($phase === 'acting' || $phase === 'drawing') {
                $seat = $state['actionSeat'];
                if ($seat === null || !isset($state['players'][$seat])) {
                    break; // defensive
                }
                $p = $state['players'][$seat];

                if ($p['isBot']) {
                    if ($state['botActAfter'] > 0 && $nowMs >= $state['botActAfter']) {
                        $state = self::botAct($state, $config, $seat, $nowMs);
                        $changed = true;
                        continue;
                    }
                    break;
                }

                // Humans: sitting-out players auto-act; live players time out.
                if (!empty($p['sittingOut'])) {
                    if ($state['botActAfter'] === 0 || $nowMs >= $state['botActAfter']) {
                        $state = self::autoAct($state, $config, $seat, false, $nowMs);
                        $changed = true;
                        continue;
                    }
                    break;
                }
                if ($state['actionDeadline'] > 0 && $nowMs >= $state['actionDeadline']) {
                    $state = self::autoAct($state, $config, $seat, true, $nowMs);
                    $changed = true;
                    continue;
                }
                break;
            }

            break; // unknown phase: do nothing
        }
        return array($state, $changed);
    }

    /** Ask Bot::decide, sanitize hard, apply with a check/fold fallback. */
    private static function botAct(array $state, array $config, int $seat, int $nowMs): array
    {
        if (!class_exists('Bot')) {
            require_once __DIR__ . '/Bot.php';
        }
        $legal = self::legalActions($state, $config, $seat);
        $decision = null;
        try {
            $decision = Bot::decide($state, $config, $seat);
        } catch (Throwable $e) {
            $decision = null;
        }

        if ($state['phase'] === 'drawing') {
            $discards = array();
            if (is_array($decision) && isset($decision['discards']) && is_array($decision['discards'])) {
                $hand = $state['players'][$seat]['cards'];
                foreach ($decision['discards'] as $card) {
                    if (is_string($card) && in_array($card, $hand, true) && !in_array($card, $discards, true)) {
                        $discards[] = $card;
                    }
                    if (count($discards) >= 5) {
                        break;
                    }
                }
            }
            try {
                return self::applyAction($state, $config, $seat, 'draw', array('discards' => $discards), $nowMs);
            } catch (InvalidActionException $e) {
                return self::applyAction($state, $config, $seat, 'draw', array('discards' => array()), $nowMs);
            }
        }

        $action = is_array($decision) && isset($decision['action']) && is_string($decision['action'])
            ? $decision['action'] : '';
        if (!in_array($action, $legal['actions'], true)) {
            $action = in_array('check', $legal['actions'], true) ? 'check' : 'fold';
        }
        $params = array();
        if ($action === 'bet' || $action === 'raise') {
            $min = $action === 'bet' ? $legal['minBet'] : $legal['minRaiseTo'];
            $amount = is_array($decision) && isset($decision['amount']) && is_numeric($decision['amount'])
                ? (int) $decision['amount'] : $min;
            $amount = max($min, min($amount, $legal['maxTo']));
            $params['amount'] = $amount;
        }
        try {
            return self::applyAction($state, $config, $seat, $action, $params, $nowMs);
        } catch (InvalidActionException $e) {
            $fallback = in_array('check', $legal['actions'], true) ? 'check' : 'fold';
            return self::applyAction($state, $config, $seat, $fallback, array(), $nowMs);
        }
    }

    /** Auto check/fold (or stand pat) for timeouts and sitting-out humans. */
    private static function autoAct(array $state, array $config, int $seat, bool $timedOut, int $nowMs): array
    {
        if ($timedOut) {
            self::addLog($state, 'info', $state['players'][$seat]['name'] . ' timed out', $seat, $nowMs);
        }
        if ($state['phase'] === 'drawing') {
            return self::applyAction($state, $config, $seat, 'draw', array('discards' => array()), $nowMs);
        }
        $legal = self::legalActions($state, $config, $seat);
        $action = in_array('check', $legal['actions'], true) ? 'check' : 'fold';
        return self::applyAction($state, $config, $seat, $action, array(), $nowMs);
    }

    // ------------------------------------------------------------------
    // Legal actions / views / scheduling
    // ------------------------------------------------------------------

    /**
     * Legal actions for the given seat (empty unless it is their turn).
     * amounts: callAmount = extra chips needed; minBet / minRaiseTo / maxTo
     * are raise-TO street totals.
     */
    public static function legalActions(array $state, array $config, int $seat): array
    {
        $out = array(
            'actions'    => array(),
            'callAmount' => 0,
            'minBet'     => 0,
            'minRaiseTo' => 0,
            'maxTo'      => 0,
            'canRaise'   => false,
        );
        if (!isset($state['players'][$seat]) || $state['actionSeat'] !== $seat) {
            return $out;
        }
        if ($state['phase'] === 'drawing') {
            $p = $state['players'][$seat];
            if (!$p['out'] && !$p['folded'] && !$p['hasDrawn']) {
                $out['actions'] = array('draw');
            }
            return $out;
        }
        if ($state['phase'] !== 'acting') {
            return $out;
        }
        $p = $state['players'][$seat];
        if (!self::pCanAct($p)) {
            return $out;
        }

        $currentBet = (int) $state['currentBet'];
        $owed = $currentBet - (int) $p['betThisStreet'];
        $maxTo = (int) $p['betThisStreet'] + (int) $p['chips'];
        $out['maxTo'] = $maxTo;

        $out['actions'][] = 'fold';
        if ($owed <= 0) {
            $out['actions'][] = 'check';
        } else {
            $out['actions'][] = 'call';
            $out['callAmount'] = min($owed, (int) $p['chips']);
        }

        if ($currentBet === 0) {
            if ($p['chips'] > 0 && self::hasOtherCanAct($state, $seat)) {
                $out['actions'][] = 'bet';
                $out['minBet'] = min(self::betUnit($config), $maxTo);
            }
        } else {
            if ($p['canRaise'] && $maxTo > $currentBet && self::hasOtherCanAct($state, $seat)) {
                $out['actions'][] = 'raise';
                $out['minRaiseTo'] = min($currentBet + (int) $state['minRaise'], $maxTo);
                $out['canRaise'] = true;
            }
        }
        return $out;
    }

    /**
     * Per-viewer filtered state, safe to send to a client. $seat null =
     * spectator. Strips deck/muck/internal fields; masks other players' hole
     * cards as 'cardCount' unless revealed. Adds you/legal/streetName/
     * potTotal/variant.
     */
    public static function viewFor(array $state, array $config, ?int $seat): array
    {
        $view = $state;
        unset($view['deck'], $view['muck'], $view['botActAfter'], $view['_testDeck']);

        $view['players'] = array();
        foreach ($state['players'] as $s => $p) {
            $q = $p;
            $q['cardCount'] = count($p['cards']);
            $show = ($seat !== null && $s === $seat) || !empty($p['revealed']);
            if (!$show) {
                unset($q['cards']);
            }
            $view['players'][$s] = $q;
        }

        $streets = self::streets(self::variant($config));
        $idx = (int) $state['street'];
        $view['you'] = $seat;
        $view['variant'] = self::variant($config);
        $view['streetName'] = isset($streets[$idx]) ? $streets[$idx] : '';

        $potTotal = 0;
        foreach ($state['players'] as $p) {
            $potTotal += (int) $p['totalInvested'];
        }
        $view['potTotal'] = $potTotal;

        if ($seat !== null && $state['actionSeat'] === $seat
            && ($state['phase'] === 'acting' || $state['phase'] === 'drawing')
        ) {
            $view['legal'] = self::legalActions($state, $config, $seat);
        }
        return $view;
    }

    /** When does the server next need to do work? unix ms or null. */
    public static function nextTickAt(array $state): ?int
    {
        $phase = $state['phase'];
        if ($phase === 'game_over') {
            return null;
        }
        if ($phase === 'hand_over' || $phase === 'runout') {
            return $state['autoAdvanceAt'] > 0 ? (int) $state['autoAdvanceAt'] : null;
        }
        if ($phase === 'acting' || $phase === 'drawing') {
            $due = array();
            if ($state['actionDeadline'] > 0) {
                $due[] = (int) $state['actionDeadline'];
            }
            if ($state['botActAfter'] > 0) {
                $due[] = (int) $state['botActAfter'];
            }
            // A sitting-out human with no timer set must be handled promptly.
            $seat = $state['actionSeat'];
            if (empty($due) && $seat !== null && isset($state['players'][$seat])) {
                $p = $state['players'][$seat];
                if (!$p['isBot'] && !empty($p['sittingOut'])) {
                    return 0;
                }
            }
            return empty($due) ? null : min($due);
        }
        return null;
    }

    // ------------------------------------------------------------------
    // Small shared helpers
    // ------------------------------------------------------------------

    /** Give the action to a seat and arm the right timer for its kind. */
    private static function assignTurn(array &$state, array $config, int $seat, int $nowMs): void
    {
        $state['actionSeat'] = $seat;
        $state['actionDeadline'] = 0;
        $state['botActAfter'] = 0;
        $p = $state['players'][$seat];
        if ($p['isBot']) {
            $state['botActAfter'] = $nowMs + mt_rand(self::BOT_DELAY_MIN_MS, self::BOT_DELAY_MAX_MS);
        } elseif (!empty($p['sittingOut'])) {
            $state['botActAfter'] = $nowMs + self::SITOUT_DELAY_MS;
        } else {
            $limit = self::cfg($config, 'turnTimeLimit', 0);
            if ($limit > 0) {
                $state['actionDeadline'] = $nowMs + $limit * 1000;
            }
        }
    }

    private static function clearTurn(array &$state): void
    {
        $state['actionSeat'] = null;
        $state['actionDeadline'] = 0;
        $state['botActAfter'] = 0;
    }

    /** First seat clockwise from $start (inclusive) whose player passes $pred. */
    private static function findFrom(array $state, int $start, callable $pred): ?int
    {
        for ($i = 0; $i < 8; $i++) {
            $s = ($start + $i) % 8;
            if (isset($state['players'][$s]) && $pred($state['players'][$s], $s)) {
                return $s;
            }
        }
        return null;
    }

    private static function countWhere(array $state, callable $pred): int
    {
        $n = 0;
        foreach ($state['players'] as $s => $p) {
            if ($pred($p, $s)) {
                $n++;
            }
        }
        return $n;
    }

    /** Dealt in and not folded. */
    public static function pInHand(array $p): bool
    {
        return !$p['out'] && !$p['folded'];
    }

    /** Can still take betting actions. */
    public static function pCanAct(array $p): bool
    {
        return !$p['out'] && !$p['folded'] && !$p['allIn'] && $p['chips'] > 0;
    }

    private static function hasOtherCanAct(array $state, int $seat): bool
    {
        foreach ($state['players'] as $s => $p) {
            if ($s !== $seat && self::pCanAct($p)) {
                return true;
            }
        }
        return false;
    }

    private static function addLog(array &$state, string $type, string $msg, ?int $seat, int $nowMs): void
    {
        $state['log'][] = array('t' => $type, 'msg' => $msg, 'seat' => $seat, 'ms' => $nowMs);
        $n = count($state['log']);
        if ($n > self::LOG_MAX) {
            $state['log'] = array_slice($state['log'], $n - self::LOG_MAX);
        }
    }

    private static function intParam(array $params, string $key): int
    {
        if (!isset($params[$key]) || !is_numeric($params[$key])) {
            throw new InvalidActionException('Missing or invalid amount.');
        }
        $v = $params[$key] + 0;
        if (is_float($v) && floor($v) !== $v) {
            throw new InvalidActionException('Amount must be a whole number of chips.');
        }
        return (int) $v;
    }

    private static function cfg(array $config, string $key, int $default): int
    {
        return isset($config[$key]) && is_numeric($config[$key]) ? (int) $config[$key] : $default;
    }

    /** Minimum bet / raise unit: bigBlind (holdem/draw) == smallBlind*2 (stud). */
    private static function betUnit(array $config): int
    {
        $unit = self::cfg($config, 'smallBlind', 10) * 2;
        return $unit > 0 ? $unit : 2;
    }

    private static function variant(array $config): string
    {
        $v = isset($config['variant']) && is_string($config['variant']) ? $config['variant'] : '';
        return in_array($v, array('holdem', 'draw', 'stud'), true) ? $v : '';
    }

    private static function streets(string $variant): array
    {
        if ($variant === 'draw') {
            return array('predraw', 'postdraw');
        }
        if ($variant === 'stud') {
            return array('second', 'third', 'fourth', 'fifth');
        }
        return array('preflop', 'flop', 'turn', 'river');
    }

    /** random_int Fisher-Yates over an arbitrary card list (muck reshuffle). */
    private static function shuffleCards(array $cards): array
    {
        $cards = array_values($cards);
        for ($i = count($cards) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            if ($j !== $i) {
                $tmp = $cards[$i];
                $cards[$i] = $cards[$j];
                $cards[$j] = $tmp;
            }
        }
        return $cards;
    }
}
