<?php
declare(strict_types=1);

if (!class_exists('Cards')) {
    require_once __DIR__ . '/Cards.php';
}
if (!class_exists('HandEvaluator')) {
    require_once __DIR__ . '/HandEvaluator.php';
}
if (!class_exists('GameEngine')) {
    require_once __DIR__ . '/GameEngine.php';
}

/**
 * Poker bot brain.
 *
 * decide() returns exactly one of:
 *   ['action' => 'fold'|'check'|'call']
 *   ['action' => 'bet'|'raise', 'amount' => int raise-TO street total]
 *   ['action' => 'draw', 'discards' => string[] subset of own cards]  (draw phase)
 *
 * Every choice is derived from GameEngine::legalActions() and every amount is
 * clamped into [min, maxTo], so the returned move is always legal. decide()
 * never throws: any internal failure degrades to check / cheap-call / fold
 * (or stand pat in the draw phase).
 *
 * Strength model:
 *  - Hold'em preflop: fast static table (Chen-formula-like, normalized to an
 *    approximate heads-up-equity 0..1 scale).
 *  - Everything else: ~150-iteration Monte Carlo vs ONE random opponent who
 *    completes the hand, excluding every card this bot can see (own cards,
 *    board, all visible up-cards). Stud opponents are anchored on a random
 *    live opponent's actual up-cards, so visible boards are respected and
 *    dead cards never reappear.
 *  - Multiway adjustment: p_adj = p ^ activeOpponents.
 *
 * The bot only reads information a fair player could see: its own cards, the
 * board, and public up-cards. It never looks at the deck, the muck, or other
 * players' hole cards.
 *
 * Personalities ('tight'|'loose'|'aggro'|'calling'|'balanced') modulate call
 * and raise thresholds, bluff frequency, slowplay frequency and bet sizing;
 * thresholds and amounts carry random jitter so play doesn't look robotic.
 */
class Bot
{
    /** Monte Carlo iterations per strength estimate. */
    const MC_ITERS = 150;

    /** p_adj at/above this is treated as a monster (raise, rarely slowplay). */
    const MONSTER = 0.87;

    /**
     * Curated bot personas: [name, style, avatar]. persona($i) cycles through
     * these, adding a numeric suffix on every full pass.
     *
     * @var array[]
     */
    private static $PERSONAS = array(
        array('Doyle Bot',      'tight',    '🤖'),
        array('Ivey.exe',       'balanced', '👾'),
        array('Bluff-o-Tron',   'aggro',    '🛸'),
        array('Sir Callsalot',  'calling',  '🐴'),
        array('Riverboat Rex',  'loose',    '🐊'),
        array('Granny Grinder', 'tight',    '🦉'),
        array('The Shark',      'aggro',    '🦈'),
        array('Foxy Foldem',    'tight',    '🦊'),
        array('Muck Norris',    'balanced', '🐻'),
        array('Tilty McShove',  'aggro',    '🐯'),
        array('Chip Munk',      'calling',  '🐿️'),
        array('Negreanu 9000',  'loose',    '🦾'),
        array('Dead Money Dan', 'loose',    '🐟'),
        array('Ice Queen',      'tight',    '🐧'),
        array('Wolf of Wall St','aggro',    '🐺'),
        array('Lady Luck',      'balanced', '🦄'),
        array('Count Chipula',  'aggro',    '🦇'),
        array('Hen Solo',       'tight',    '🐔'),
        array('Kitty Splits',   'loose',    '🐱'),
        array('RoboRaise',      'aggro',    '🦿'),
    );

    /**
     * Per-style tuning knobs.
     *  callPad   added to the pot-odds price (positive = tighter calls)
     *  raiseAt   p_eff needed to consider a value raise
     *  raiseFreq % chance to actually raise when above raiseAt
     *  bluff     % bluff frequency (bets; bluff-raises use half)
     *  slow      % chance to slowplay a monster (call/check instead of raise)
     *  betAt     p_eff needed to value-bet when checked to
     *  betFreq   % chance to actually bet when above betAt
     *  allin     % chance to overbet-shove with a near-nut hand
     *  sizing    shift on the bet-size mix (positive = bigger bets)
     *
     * @var array<string,array<string,float|int>>
     */
    private static $STYLES = array(
        'tight'    => array('callPad' => 0.04,  'raiseAt' => 0.74, 'raiseFreq' => 55, 'bluff' => 3,  'slow' => 30, 'betAt' => 0.64, 'betFreq' => 62, 'allin' => 4,  'sizing' => -8),
        'loose'    => array('callPad' => -0.07, 'raiseAt' => 0.68, 'raiseFreq' => 60, 'bluff' => 8,  'slow' => 15, 'betAt' => 0.57, 'betFreq' => 72, 'allin' => 6,  'sizing' => 4),
        'aggro'    => array('callPad' => -0.03, 'raiseAt' => 0.60, 'raiseFreq' => 78, 'bluff' => 12, 'slow' => 8,  'betAt' => 0.52, 'betFreq' => 85, 'allin' => 10, 'sizing' => 14),
        'calling'  => array('callPad' => -0.10, 'raiseAt' => 0.82, 'raiseFreq' => 35, 'bluff' => 2,  'slow' => 35, 'betAt' => 0.68, 'betFreq' => 45, 'allin' => 3,  'sizing' => -12),
        'balanced' => array('callPad' => 0.0,   'raiseAt' => 0.66, 'raiseFreq' => 65, 'bluff' => 6,  'slow' => 20, 'betAt' => 0.60, 'betFreq' => 70, 'allin' => 6,  'sizing' => 0),
    );

    // ------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------

    /**
     * Choose a legal move for $seat. Never throws.
     *
     * @return array ['action'=>..., 'amount'=>int?] or ['action'=>'draw','discards'=>string[]]
     */
    public static function decide(array $state, array $config, int $seat): array
    {
        try {
            return self::decideInner($state, $config, $seat);
        } catch (Throwable $e) {
            return self::fallback($state, $config, $seat);
        }
    }

    /**
     * Bot identity for the API layer: ['name','style','avatar'].
     * Cycles through the curated persona list; every full pass appends a
     * numeric suffix ("Doyle Bot 2", ...) so names stay distinct.
     */
    public static function persona(int $i): array
    {
        if ($i < 0) {
            $i = 0;
        }
        $n = count(self::$PERSONAS);
        $p = self::$PERSONAS[$i % $n];
        $cycle = intdiv($i, $n);
        $name = $p[0];
        if ($cycle > 0) {
            $name .= ' ' . ($cycle + 1);
        }
        return array('name' => $name, 'style' => $p[1], 'avatar' => $p[2]);
    }

    // ------------------------------------------------------------------
    // Decision core
    // ------------------------------------------------------------------

    private static function decideInner(array $state, array $config, int $seat): array
    {
        if (!isset($state['players'][$seat]) || !is_array($state['players'][$seat])) {
            return array('action' => 'fold');
        }
        $me = $state['players'][$seat];
        $phase = isset($state['phase']) && is_string($state['phase']) ? $state['phase'] : '';

        if ($phase === 'drawing') {
            $cards = isset($me['cards']) && is_array($me['cards']) ? array_values($me['cards']) : array();
            return array('action' => 'draw', 'discards' => self::chooseDiscards($cards));
        }

        $legal = GameEngine::legalActions($state, $config, $seat);
        $actions = isset($legal['actions']) && is_array($legal['actions']) ? $legal['actions'] : array();
        if (empty($actions)) {
            // Not actually our turn — return something harmless.
            return array('action' => 'check');
        }
        if (in_array('draw', $actions, true)) {
            $cards = isset($me['cards']) && is_array($me['cards']) ? array_values($me['cards']) : array();
            return array('action' => 'draw', 'discards' => self::chooseDiscards($cards));
        }

        return self::decideBetting($state, $config, $seat, $legal);
    }

    /** Betting decision: pot odds vs adjusted strength, styled thresholds. */
    private static function decideBetting(array $state, array $config, int $seat, array $legal): array
    {
        $me = $state['players'][$seat];
        $style = self::styleParams(isset($me['botStyle']) ? $me['botStyle'] : null);
        $actions = $legal['actions'];
        $canCheck = in_array('check', $actions, true);
        $canCall  = in_array('call', $actions, true);
        $canBet   = in_array('bet', $actions, true);
        $canRaise = in_array('raise', $actions, true);

        $variant = self::variant($config);
        $street = isset($state['street']) ? (int) $state['street'] : 0;

        // Opponents still contesting the pot (all-in players included).
        $opponents = 0;
        foreach ($state['players'] as $s => $q) {
            if ((int) $s !== $seat && is_array($q) && empty($q['out']) && empty($q['folded'])) {
                $opponents++;
            }
        }
        if ($opponents < 1) {
            $opponents = 1;
        }

        $pRaw = self::strength($state, $seat, $variant, $street);
        $pAdj = pow($pRaw, $opponents);
        // First street: immediate pot odds understate implied odds and fold
        // equity, so blend the raw and multiway-adjusted strengths.
        $pEff = $street === 0 ? ($pAdj + $pRaw) / 2.0 : $pAdj;

        $potTotal = 0;
        foreach ($state['players'] as $q) {
            if (is_array($q) && isset($q['totalInvested'])) {
                $potTotal += (int) $q['totalInvested'];
            }
        }

        $call = (int) $legal['callAmount'];
        $chips = (int) $me['chips'];
        $bigBlind = self::betUnit($config);
        $noise = mt_rand(-35, 35) / 1000.0;

        // ------------------------------------------------------ checked to us
        if ($canCheck) {
            $wantBet = false;
            if ($pEff >= self::MONSTER) {
                $wantBet = mt_rand(0, 99) >= $style['slow']; // occasional trap
            } elseif ($pEff + $noise >= $style['betAt']) {
                $wantBet = mt_rand(0, 99) < $style['betFreq'];
            } else {
                // Bluff less often into more opponents.
                $bluffPct = (int) max(1, round($style['bluff'] / $opponents));
                $wantBet = mt_rand(0, 99) < $bluffPct;
            }
            if ($wantBet && $canBet) {
                return array('action' => 'bet',
                    'amount' => self::chooseAmount($state, $config, $legal, $style, $pEff, false, $potTotal));
            }
            if ($wantBet && $canRaise) {
                // Big-blind option (check available but a live bet stands).
                return array('action' => 'raise',
                    'amount' => self::chooseAmount($state, $config, $legal, $style, $pEff, true, $potTotal));
            }
            return array('action' => 'check');
        }

        // ------------------------------------------------------- facing a bet
        $potOdds = $call > 0 ? $call / (float) ($potTotal + $call) : 0.0;
        $required = $potOdds + $style['callPad'] + $noise;
        if ($call <= max($bigBlind, (int) round($potTotal * 0.10))) {
            $required -= 0.05; // cheap price: defend wider
        }
        if ($chips > 0 && $call >= (int) round($chips * 0.6) && (int) $me['totalInvested'] < $chips) {
            $required += 0.10; // stack-threatening bet, not yet committed
        }
        if ($call > $potTotal) {
            $required += 0.04; // overbets get extra respect
        }

        // Damp raise wars: once we've already put chips in this street (or a
        // raise would risk a big chunk of the stack), re-raising needs a
        // clearly stronger hand. Monsters are exempt.
        $raiseAt = $style['raiseAt'];
        $raiseFreq = (int) $style['raiseFreq'];
        if ((int) $me['betThisStreet'] > 0) {
            $raiseAt += 0.07;
            $raiseFreq = (int) round($raiseFreq * 0.5);
        }
        if ($chips > 0 && $call >= (int) round($chips * 0.35)) {
            $raiseAt += 0.05;
        }

        if ($pEff >= self::MONSTER) {
            if ($canRaise && mt_rand(0, 99) >= $style['slow']) {
                return array('action' => 'raise',
                    'amount' => self::chooseAmount($state, $config, $legal, $style, $pEff, true, $potTotal));
            }
            if ($canCall) {
                return array('action' => 'call');
            }
        }
        if ($canRaise && $pEff + $noise >= $raiseAt && mt_rand(0, 99) < $raiseFreq) {
            return array('action' => 'raise',
                'amount' => self::chooseAmount($state, $config, $legal, $style, $pEff, true, $potTotal));
        }
        if ($canCall && $pEff >= $required) {
            return array('action' => 'call');
        }
        // Occasional bluff-raise when it can't wreck the stack.
        if ($canRaise && $opponents <= 2 && $call < (int) round($chips * 0.35)) {
            $bluffPct = (int) round($style['bluff'] / 2);
            if ($bluffPct > 0 && mt_rand(0, 99) < $bluffPct) {
                return array('action' => 'raise',
                    'amount' => self::chooseAmount($state, $config, $legal, $style, $pEff, true, $potTotal));
            }
        }
        if ($canCall && $call === 0) {
            return array('action' => 'call'); // defensive: never fold for free
        }
        return array('action' => 'fold');
    }

    /**
     * Pick a bet/raise-TO amount: pot-fraction mix (1/2, 2/3, pot, occasional
     * overbet), style-shifted, jittered, rounded to clean chip totals and
     * clamped into the legal [min, maxTo] window. Near-nut hands sometimes
     * just shove.
     */
    private static function chooseAmount(array $state, array $config, array $legal, array $style, float $pEff, bool $isRaise, int $potTotal): int
    {
        $maxTo = (int) $legal['maxTo'];
        $min = $isRaise ? (int) $legal['minRaiseTo'] : (int) $legal['minBet'];
        if ($min < 1) {
            $min = 1;
        }
        if ($maxTo <= $min) {
            return $maxTo;
        }

        // Occasional overbet shove with a near-nut hand.
        if ($pEff >= 0.90 && mt_rand(0, 99) < $style['allin']) {
            return $maxTo;
        }

        $call = (int) $legal['callAmount'];
        $basis = $potTotal + $call; // pot as it would be once we match
        if ($basis < 1) {
            $basis = self::betUnit($config) * 2;
        }

        $r = mt_rand(0, 99) + (int) $style['sizing'];
        if ($r < 32) {
            $frac = 0.5;
        } elseif ($r < 62) {
            $frac = 0.66;
        } elseif ($r < 90) {
            $frac = 1.0;
        } else {
            $frac = 1.5; // overbet
        }
        $frac *= (85 + mt_rand(0, 30)) / 100.0; // +-15% jitter

        $increment = (int) round($frac * $basis);
        if ($isRaise) {
            $currentBet = isset($state['currentBet']) ? (int) $state['currentBet'] : 0;
            $to = $currentBet + $increment;
        } else {
            $to = $increment;
        }

        // Round to a clean chip amount (nearest small blind).
        $sb = max(1, self::cfgInt($config, 'smallBlind', 10));
        $to = (int) (round($to / $sb) * $sb);

        if ($to < $min) {
            $to = $min;
        }
        if ($to > $maxTo) {
            $to = $maxTo;
        }
        // Don't leave crumbs behind a near-all-in sizing.
        if ($to >= (int) round($maxTo * 0.88)) {
            $to = $maxTo;
        }
        return $to;
    }

    // ------------------------------------------------------------------
    // Draw-phase strategy
    // ------------------------------------------------------------------

    /**
     * Standard 5-card-draw discard strategy. Always returns a subset of the
     * given cards (possibly empty = stand pat).
     *
     * Straight or better: stand pat. Trips: draw 2. Two pair: draw 1.
     * Low pair: prefer a 4-flush or open-ended 4-straight if present, else
     * keep the pair. High pair (J+): keep the pair. No pair: draw to
     * 4-flush / open-ender, else keep up to two big cards.
     *
     * @param string[] $cards
     * @return string[]
     */
    private static function chooseDiscards(array $cards): array
    {
        if (count($cards) !== 5) {
            return array();
        }
        $score = HandEvaluator::evaluate5($cards);
        $cat = $score[0];

        if ($cat >= HandEvaluator::STRAIGHT) {
            return array(); // straight/flush/boat/quads/sf: stand pat
        }

        $byRank = array(); // rank value => cards of that rank
        foreach ($cards as $c) {
            $byRank[Cards::rank($c)][] = $c;
        }

        if ($cat === HandEvaluator::TRIPS) {
            $out = array();
            foreach ($byRank as $grp) {
                if (count($grp) === 1) {
                    $out[] = $grp[0];
                }
            }
            return $out; // toss both kickers
        }

        if ($cat === HandEvaluator::TWO_PAIR) {
            foreach ($byRank as $grp) {
                if (count($grp) === 1) {
                    return array($grp[0]); // toss the kicker
                }
            }
            return array();
        }

        if ($cat === HandEvaluator::PAIR) {
            $pairRank = 0;
            foreach ($byRank as $r => $grp) {
                if (count($grp) >= 2) {
                    $pairRank = (int) $r;
                }
            }
            if ($pairRank < 11) {
                // A low pair yields to a strong one-card draw.
                $keep = self::fourFlush($cards);
                if ($keep === null) {
                    $keep = self::openEnder($cards);
                }
                if ($keep !== null) {
                    return self::allBut($cards, $keep);
                }
            }
            $out = array();
            foreach ($byRank as $grp) {
                if (count($grp) === 1) {
                    $out[] = $grp[0];
                }
            }
            return $out; // keep the pair, draw 3
        }

        // High card: chase strong one-card draws first.
        $keep = self::fourFlush($cards);
        if ($keep === null) {
            $keep = self::openEnder($cards);
        }
        if ($keep !== null) {
            return self::allBut($cards, $keep);
        }

        // Keep up to two big cards (Q or better), else a lone jack, else
        // pitch the whole hand.
        $sorted = $cards;
        usort($sorted, function ($a, $b) {
            return Cards::rank($b) - Cards::rank($a);
        });
        $keep = array();
        foreach ($sorted as $c) {
            if (Cards::rank($c) >= 12 && count($keep) < 2) {
                $keep[] = $c;
            }
        }
        if (empty($keep) && Cards::rank($sorted[0]) >= 11) {
            $keep[] = $sorted[0];
        }
        return self::allBut($cards, $keep);
    }

    /**
     * Four cards of one suit (a flush draw), or null.
     *
     * @param string[] $cards
     * @return string[]|null
     */
    private static function fourFlush(array $cards)
    {
        $bySuit = array();
        foreach ($cards as $c) {
            $bySuit[Cards::suit($c)][] = $c;
        }
        foreach ($bySuit as $grp) {
            if (count($grp) === 4) {
                return $grp;
            }
        }
        return null;
    }

    /**
     * Four distinct consecutive ranks that form an open-ended straight draw
     * (one card per rank), or null. Top card capped at King: J-Q-K-A is only
     * one-ended, while 2-3-4-5 counts (the ace completes the wheel).
     *
     * @param string[] $cards
     * @return string[]|null
     */
    private static function openEnder(array $cards)
    {
        $byRank = array();
        foreach ($cards as $c) {
            $r = Cards::rank($c);
            if (!isset($byRank[$r])) {
                $byRank[$r] = $c; // one card per rank is enough
            }
        }
        $ranks = array_keys($byRank);
        sort($ranks);
        $n = count($ranks);
        for ($i = 0; $i + 3 < $n; $i++) {
            if ($ranks[$i + 3] - $ranks[$i] === 3 && $ranks[$i + 3] <= 13) {
                return array(
                    $byRank[$ranks[$i]],
                    $byRank[$ranks[$i + 1]],
                    $byRank[$ranks[$i + 2]],
                    $byRank[$ranks[$i + 3]],
                );
            }
        }
        return null;
    }

    /**
     * The cards NOT in $keep (each card code is unique within a hand).
     *
     * @param string[] $cards
     * @param string[] $keep
     * @return string[]
     */
    private static function allBut(array $cards, array $keep)
    {
        return array_values(array_diff($cards, $keep));
    }

    // ------------------------------------------------------------------
    // Strength estimation
    // ------------------------------------------------------------------

    /** Win probability vs one random opponent, 0..1. */
    private static function strength(array $state, int $seat, string $variant, int $street): float
    {
        $me = $state['players'][$seat];
        $hole = isset($me['cards']) && is_array($me['cards']) ? array_values($me['cards']) : array();
        $up = isset($me['upCards']) && is_array($me['upCards']) ? array_values($me['upCards']) : array();

        if ($variant === 'holdem' && $street === 0 && count($hole) === 2) {
            return self::preflopStrength($hole[0], $hole[1]);
        }

        // Cards this bot can see: own cards, board, everyone's up-cards.
        $known = array();
        foreach ($hole as $c) {
            $known[$c] = true;
        }
        foreach ($up as $c) {
            $known[$c] = true;
        }
        $board = isset($state['board']) && is_array($state['board']) ? array_values($state['board']) : array();
        foreach ($board as $c) {
            $known[$c] = true;
        }
        $oppUps = array(); // live opponents' visible up-cards (stud anchors)
        foreach ($state['players'] as $s => $q) {
            if ((int) $s === $seat || !is_array($q)) {
                continue;
            }
            if (isset($q['upCards']) && is_array($q['upCards'])) {
                foreach ($q['upCards'] as $c) {
                    if (is_string($c)) {
                        $known[$c] = true;
                    }
                }
                if (empty($q['out']) && empty($q['folded']) && count($q['upCards']) > 0) {
                    $oppUps[] = array_values($q['upCards']);
                }
            }
        }
        $pool = array();
        foreach (Cards::deck() as $c) {
            if (!isset($known[$c])) {
                $pool[] = $c;
            }
        }

        if ($variant === 'draw') {
            return self::mcDraw($hole, $pool, $street, $me);
        }
        if ($variant === 'stud') {
            return self::mcStud(array_merge($hole, $up), $oppUps, $pool);
        }
        return self::mcHoldem($hole, $board, $pool);
    }

    /** Hold'em: complete the board, opponent gets 2 random hole cards. */
    private static function mcHoldem(array $hole, array $board, array $pool): float
    {
        if (count($hole) !== 2) {
            return 0.5;
        }
        $needBoard = 5 - count($board);
        if ($needBoard < 0) {
            $needBoard = 0;
        }
        $myFixed = $needBoard === 0 ? self::bestScore(array_merge($hole, $board)) : null;

        $wins = 0.0;
        for ($i = 0; $i < self::MC_ITERS; $i++) {
            $draw = self::sample($pool, $needBoard + 2);
            $fullBoard = $board;
            for ($j = 0; $j < $needBoard; $j++) {
                $fullBoard[] = $draw[$j];
            }
            $opp = array($draw[$needBoard], $draw[$needBoard + 1]);
            $mine = $myFixed !== null ? $myFixed : self::bestScore(array_merge($hole, $fullBoard));
            $theirs = self::bestScore(array_merge($opp, $fullBoard));
            $cmp = HandEvaluator::compare($mine, $theirs);
            if ($cmp > 0) {
                $wins += 1.0;
            } elseif ($cmp === 0) {
                $wins += 0.5;
            }
        }
        return $wins / self::MC_ITERS;
    }

    /**
     * 5-card draw. Before drawing, this bot's own draw is simulated (kept
     * cards + random replacements) so 4-flushes/open-enders are valued;
     * after drawing the hand is final. Opponent: 5 random cards.
     */
    private static function mcDraw(array $hole, array $pool, int $street, array $me): float
    {
        if (count($hole) !== 5) {
            return 0.5;
        }
        $hasDrawn = !empty($me['hasDrawn']);
        if ($street === 0 && !$hasDrawn) {
            $discards = self::chooseDiscards($hole);
            $kept = self::allBut($hole, $discards);
        } else {
            $kept = $hole;
        }
        $needMe = 5 - count($kept);
        $myFixed = $needMe === 0 ? HandEvaluator::evaluate5($kept) : null;

        $wins = 0.0;
        for ($i = 0; $i < self::MC_ITERS; $i++) {
            $draw = self::sample($pool, $needMe + 5);
            if ($myFixed !== null) {
                $mine = $myFixed;
            } else {
                $my5 = $kept;
                for ($j = 0; $j < $needMe; $j++) {
                    $my5[] = $draw[$j];
                }
                $mine = HandEvaluator::evaluate5($my5);
            }
            $opp5 = array_slice($draw, $needMe, 5);
            $theirs = HandEvaluator::evaluate5($opp5);
            $cmp = HandEvaluator::compare($mine, $theirs);
            if ($cmp > 0) {
                $wins += 1.0;
            } elseif ($cmp === 0) {
                $wins += 0.5;
            }
        }
        return $wins / self::MC_ITERS;
    }

    /**
     * 5-card stud. My hand is completed to 5 cards; the opponent is anchored
     * on a random live opponent's actual up-cards (their hidden down card and
     * future cards come from the unseen pool). All visible up-cards are
     * excluded from the pool as dead cards.
     *
     * @param string[]  $myCards 2..5 cards (down + up)
     * @param string[][] $oppUps  live opponents' up-card lists
     */
    private static function mcStud(array $myCards, array $oppUps, array $pool): float
    {
        $k = count($myCards);
        if ($k < 1 || $k > 5) {
            return 0.5;
        }
        if (empty($oppUps)) {
            return 0.9; // nobody visibly contesting; shouldn't happen mid-hand
        }
        $needMe = 5 - $k;
        $myFixed = $needMe === 0 ? HandEvaluator::evaluate5($myCards) : null;
        $anchors = count($oppUps);

        $wins = 0.0;
        for ($i = 0; $i < self::MC_ITERS; $i++) {
            $anchor = $oppUps[$anchors === 1 ? 0 : mt_rand(0, $anchors - 1)];
            $needOpp = 5 - count($anchor);
            if ($needOpp < 0) {
                $needOpp = 0;
            }
            $draw = self::sample($pool, $needMe + $needOpp);
            if ($myFixed !== null) {
                $mine = $myFixed;
            } else {
                $my5 = $myCards;
                for ($j = 0; $j < $needMe; $j++) {
                    $my5[] = $draw[$j];
                }
                $mine = HandEvaluator::evaluate5($my5);
            }
            $opp5 = $anchor;
            for ($j = 0; $j < $needOpp; $j++) {
                $opp5[] = $draw[$needMe + $j];
            }
            $theirs = HandEvaluator::evaluate5($opp5);
            $cmp = HandEvaluator::compare($mine, $theirs);
            if ($cmp > 0) {
                $wins += 1.0;
            } elseif ($cmp === 0) {
                $wins += 0.5;
            }
        }
        return $wins / self::MC_ITERS;
    }

    /**
     * Hold'em preflop strength from a static Chen-formula-like model,
     * normalized to an approximate heads-up-equity-vs-random 0..1 scale
     * (AA ~0.85, AKs ~0.68, 72o ~0.35).
     */
    private static function preflopStrength(string $c1, string $c2): float
    {
        $r1 = Cards::rank($c1);
        $r2 = Cards::rank($c2);
        $hi = $r1 > $r2 ? $r1 : $r2;
        $lo = $r1 > $r2 ? $r2 : $r1;

        if ($r1 === $r2) {
            // 22 -> 0.50 ... AA -> 0.85, roughly linear like real equities.
            return 0.50 + ($hi - 2) * (0.35 / 12.0);
        }

        $e = 26.0 + 0.136 * $hi * $hi + 0.97 * $lo;
        if (Cards::suit($c1) === Cards::suit($c2)) {
            $e += 2.5;
        }
        $gap = $hi - $lo;
        if ($gap === 1) {
            $e += 1.5;
        } elseif ($gap === 2) {
            $e += 0.7;
        } elseif ($gap === 3) {
            $e += 0.3;
        }
        $e /= 100.0;
        if ($e < 0.30) {
            $e = 0.30;
        }
        if ($e > 0.72) {
            $e = 0.72;
        }
        return $e;
    }

    // ------------------------------------------------------------------
    // Small helpers
    // ------------------------------------------------------------------

    /**
     * Best 5-card score from 5..7 cards (score array only — no name work,
     * keeps the Monte Carlo loop fast).
     *
     * @param string[] $cards
     * @return int[]
     */
    private static function bestScore(array $cards): array
    {
        $n = count($cards);
        if ($n <= 5) {
            return HandEvaluator::evaluate5($cards);
        }
        $best = null;
        foreach (self::combos5($n) as $idx) {
            $five = array(
                $cards[$idx[0]], $cards[$idx[1]], $cards[$idx[2]],
                $cards[$idx[3]], $cards[$idx[4]],
            );
            $s = HandEvaluator::evaluate5($five);
            if ($best === null || HandEvaluator::compare($s, $best) > 0) {
                $best = $s;
            }
        }
        return $best;
    }

    /**
     * All 5-element index combinations of $n items (6..7). Cached.
     *
     * @return int[][]
     */
    private static function combos5(int $n): array
    {
        static $cache = array();
        if (isset($cache[$n])) {
            return $cache[$n];
        }
        $result = array();
        for ($a = 0; $a <= $n - 5; $a++) {
            for ($b = $a + 1; $b <= $n - 4; $b++) {
                for ($c = $b + 1; $c <= $n - 3; $c++) {
                    for ($d = $c + 1; $d <= $n - 2; $d++) {
                        for ($e = $d + 1; $e <= $n - 1; $e++) {
                            $result[] = array($a, $b, $c, $d, $e);
                        }
                    }
                }
            }
        }
        $cache[$n] = $result;
        return $result;
    }

    /**
     * Sample $k distinct cards from the pool via partial Fisher-Yates.
     * The pool is shuffled in place (still the same multiset), so repeated
     * calls stay uniform and no per-iteration copies are needed.
     *
     * @param string[] $pool numerically indexed
     * @return string[] $k cards (fewer if the pool is short)
     */
    private static function sample(array &$pool, int $k): array
    {
        $n = count($pool);
        if ($k > $n) {
            $k = $n;
        }
        $out = array();
        for ($i = 0; $i < $k; $i++) {
            $j = mt_rand($i, $n - 1);
            if ($j !== $i) {
                $t = $pool[$i];
                $pool[$i] = $pool[$j];
                $pool[$j] = $t;
            }
            $out[] = $pool[$i];
        }
        return $out;
    }

    /** Style knobs with a safe default. */
    private static function styleParams($style): array
    {
        if (is_string($style) && isset(self::$STYLES[$style])) {
            return self::$STYLES[$style];
        }
        return self::$STYLES['balanced'];
    }

    private static function variant(array $config): string
    {
        $v = isset($config['variant']) && is_string($config['variant']) ? $config['variant'] : '';
        return in_array($v, array('holdem', 'draw', 'stud'), true) ? $v : 'holdem';
    }

    /** Bet unit: bigBlind (holdem/draw) == smallBlind*2 (stud). */
    private static function betUnit(array $config): int
    {
        $unit = self::cfgInt($config, 'smallBlind', 10) * 2;
        return $unit > 0 ? $unit : 2;
    }

    private static function cfgInt(array $config, string $key, int $default): int
    {
        return isset($config[$key]) && is_numeric($config[$key]) ? (int) $config[$key] : $default;
    }

    /**
     * Last-resort move when anything above fails: stand pat in the draw
     * phase, otherwise check if possible, call if cheap, else fold.
     */
    private static function fallback(array $state, array $config, int $seat): array
    {
        $phase = isset($state['phase']) && is_string($state['phase']) ? $state['phase'] : '';
        if ($phase === 'drawing') {
            return array('action' => 'draw', 'discards' => array());
        }
        try {
            $legal = GameEngine::legalActions($state, $config, $seat);
            $actions = isset($legal['actions']) && is_array($legal['actions']) ? $legal['actions'] : array();
            if (in_array('draw', $actions, true)) {
                return array('action' => 'draw', 'discards' => array());
            }
            if (in_array('check', $actions, true)) {
                return array('action' => 'check');
            }
            if (in_array('call', $actions, true)
                && (int) $legal['callAmount'] <= self::betUnit($config)
            ) {
                return array('action' => 'call');
            }
        } catch (Throwable $e) {
            // fall through to fold
        }
        return array('action' => 'fold');
    }
}
