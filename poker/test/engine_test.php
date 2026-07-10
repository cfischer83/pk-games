<?php
declare(strict_types=1);

/**
 * GameEngine tests. Run:
 *   /Applications/MAMP/bin/php/php8.3.28/bin/php test/engine_test.php
 * Exits non-zero on any failure.
 */

error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once __DIR__ . '/../lib/Cards.php';
require_once __DIR__ . '/../lib/HandEvaluator.php';
require_once __DIR__ . '/../lib/GameEngine.php';

// Real Bot.php is used when present; otherwise a minimal stand-in so the
// engine's tick() bot path can be exercised. (Fallback lives ONLY here.)
if (!class_exists('Bot') && is_file(__DIR__ . '/../lib/Bot.php')) {
    require_once __DIR__ . '/../lib/Bot.php';
}
if (!class_exists('Bot')) {
    class Bot
    {
        public static function decide(array $state, array $config, int $seat): array
        {
            if ($state['phase'] === 'drawing') {
                return array('action' => 'draw', 'discards' => array());
            }
            $legal = GameEngine::legalActions($state, $config, $seat);
            if (in_array('check', $legal['actions'], true)) {
                return array('action' => 'check');
            }
            if (in_array('call', $legal['actions'], true) && mt_rand(0, 99) < 80) {
                return array('action' => 'call');
            }
            return array('action' => 'fold');
        }
    }
}

$GLOBALS['__pass'] = 0;
$GLOBALS['__fail'] = 0;

function ok($cond, string $msg): void
{
    if ($cond) {
        $GLOBALS['__pass']++;
    } else {
        $GLOBALS['__fail']++;
        $bt = debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 3);
        $line = isset($bt[0]['line']) ? $bt[0]['line'] : (isset($bt[1]['line']) ? $bt[1]['line'] : '?');
        echo "FAIL (line $line): $msg\n";
    }
}

function eq($got, $want, string $msg): void
{
    ok($got === $want, $msg . ' — got ' . var_export($got, true) . ', want ' . var_export($want, true));
}

function throws_invalid(callable $fn, string $msg): void
{
    try {
        $fn();
        ok(false, $msg . ' (no exception thrown)');
    } catch (InvalidActionException $e) {
        ok(true, $msg);
    }
}

/** chips still in stacks plus chips committed to the current hand */
function sum_live(array $state): int
{
    $sum = 0;
    foreach ($state['players'] as $p) {
        $sum += $p['chips'] + $p['totalInvested'];
    }
    return $sum;
}

function sum_stacks(array $state): int
{
    $sum = 0;
    foreach ($state['players'] as $p) {
        $sum += $p['chips'];
    }
    return $sum;
}

function cfg_for(string $variant, array $over = array()): array
{
    $c = array(
        'variant'       => $variant,
        'maxPlayers'    => 8,
        'startingChips' => 2000,
        'smallBlind'    => 10,
        'ante'          => $variant === 'stud' ? 5 : 0,
        'turnTimeLimit' => 0,
        'botCount'      => 0,
        'isPublic'      => false,
    );
    return array_merge($c, $over);
}

function mk_players(int $n, bool $bots = false): array
{
    $ps = array();
    for ($s = 0; $s < $n; $s++) {
        $ps[$s] = array('name' => ($bots ? 'Bot' : 'P') . $s, 'isBot' => $bots, 'botStyle' => $bots ? 'balanced' : null, 'avatar' => '');
    }
    return $ps;
}

/** Full 52-card deck arranged so cards pop off in $popOrder. */
function make_deck(array $popOrder): array
{
    $rest = array_values(array_diff(Cards::deck(), $popOrder));
    return array_merge($rest, array_reverse($popOrder));
}

/**
 * Start a fully controlled hand: exact stacks, exact dealer seat, optionally
 * an exact deck (cards listed in the order they will be dealt).
 */
function scripted_hand(array $config, array $chips, int $dealer, ?array $popOrder, int $now): array
{
    $players = array();
    foreach ($chips as $s => $c) {
        $players[$s] = array('name' => 'P' . $s, 'isBot' => false, 'botStyle' => null, 'avatar' => '');
    }
    $state = GameEngine::initGame($players, $config, $now);
    foreach ($chips as $s => $c) {
        $state['players'][$s]['chips'] = $c;
        $state['players'][$s]['out'] = false;
        $state['players'][$s]['sittingOut'] = false;
    }
    $seats = array_keys($chips);
    sort($seats);
    $idx = array_search($dealer, $seats, true);
    $prev = $seats[($idx - 1 + count($seats)) % count($seats)];
    $state['dealerSeat'] = $prev; // startHand advances to $dealer
    $state['handNumber'] = 0;
    if ($popOrder !== null) {
        $state['_testDeck'] = make_deck($popOrder);
    }
    return GameEngine::startHand($state, $config, $now);
}

function act(array $state, array $config, int $seat, string $action, array $params, int $now): array
{
    return GameEngine::applyAction($state, $config, $seat, $action, $params, $now);
}

mt_srand(424242);
$NOW = 1750000000000;

// =====================================================================
// T1 — Heads-up blinds and action order (hold'em)
// =====================================================================
echo "T1 heads-up blinds/order\n";
$config = cfg_for('holdem');
$st = scripted_hand($config, array(0 => 2000, 1 => 2000), 0, null, $NOW);

eq($st['dealerSeat'], 0, 'T1 dealer seat');
eq($st['players'][0]['betThisStreet'], 10, 'T1 dealer posts SB heads-up');
eq($st['players'][0]['lastAction'], 'blind', 'T1 SB lastAction');
eq($st['players'][1]['betThisStreet'], 20, 'T1 other posts BB');
eq($st['currentBet'], 20, 'T1 currentBet is BB');
eq($st['minRaise'], 20, 'T1 minRaise is BB');
eq($st['phase'], 'acting', 'T1 phase acting');
eq($st['actionSeat'], 0, 'T1 dealer/SB acts first preflop heads-up');
eq(count($st['players'][0]['cards']), 2, 'T1 two hole cards');
eq(sum_live($st), 4000, 'T1 chip conservation after deal');

$legal = GameEngine::legalActions($st, $config, 0);
ok(in_array('call', $legal['actions'], true) && in_array('raise', $legal['actions'], true)
    && in_array('fold', $legal['actions'], true) && !in_array('check', $legal['actions'], true),
    'T1 SB legal = fold/call/raise');
eq($legal['callAmount'], 10, 'T1 SB call amount');
eq($legal['minRaiseTo'], 40, 'T1 SB min raise-to');
eq($legal['maxTo'], 2000, 'T1 SB max-to');

$st = act($st, $config, 0, 'call', array(), $NOW);
eq($st['actionSeat'], 1, 'T1 action passes to BB');
$legal = GameEngine::legalActions($st, $config, 1);
ok(in_array('check', $legal['actions'], true) && in_array('raise', $legal['actions'], true)
    && !in_array('call', $legal['actions'], true), 'T1 BB has check option + raise');

$st = act($st, $config, 1, 'check', array(), $NOW);
eq($st['street'], 1, 'T1 flop street after BB check');
eq(count($st['board']), 3, 'T1 flop has 3 cards');
eq($st['actionSeat'], 1, 'T1 BB (non-dealer) first postflop heads-up');
eq($st['currentBet'], 0, 'T1 postflop currentBet resets');
eq($st['players'][0]['betThisStreet'], 0, 'T1 street bets reset');

$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
eq($st['street'], 2, 'T1 turn street');
eq(count($st['board']), 4, 'T1 turn card dealt');
eq($st['actionSeat'], 1, 'T1 BB first on turn');
$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
eq($st['street'], 3, 'T1 river street');
eq(count($st['board']), 5, 'T1 river card dealt');
$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);

eq($st['phase'], 'hand_over', 'T1 hand over after river checks');
ok($st['results'] !== null, 'T1 results set');
eq($st['results']['reason'], 'showdown', 'T1 showdown reason');
eq(count($st['results']['hands']), 2, 'T1 both hands revealed');
ok($st['players'][0]['revealed'] && $st['players'][1]['revealed'], 'T1 revealed flags');
eq(array_sum($st['results']['netChips']), 0, 'T1 netChips sum zero');
eq(sum_stacks($st), 4000, 'T1 chips conserved at hand end');
ok($st['autoAdvanceAt'] === $NOW + 6000, 'T1 hand_over auto-advance 6000ms (humans)');
eq(GameEngine::nextTickAt($st), $NOW + 6000, 'T1 nextTickAt = autoAdvanceAt');

// =====================================================================
// T2 — 3-way, two all-ins, two side pots awarded correctly (scripted)
// =====================================================================
echo "T2 side pots\n";
$config = cfg_for('holdem');
$pop = array(
    'Ks', 'Qs', 'As',   // first hole card: p1, p2, p0 (dealer 0 deals from seat 1)
    'Kh', 'Qh', 'Ah',   // second hole card
    '2c', '3d', '8h',   // flop
    'Th',               // turn
    '5s',               // river
);
$st = scripted_hand($config, array(0 => 50, 1 => 200, 2 => 1000), 0, $pop, $NOW);
eq($st['players'][0]['cards'], array('As', 'Ah'), 'T2 p0 holds AA');
eq($st['players'][1]['cards'], array('Ks', 'Kh'), 'T2 p1 holds KK');
eq($st['players'][2]['cards'], array('Qs', 'Qh'), 'T2 p2 holds QQ');
eq($st['actionSeat'], 0, 'T2 UTG (dealer, 3-handed) acts first');

$st = act($st, $config, 0, 'raise', array('amount' => 50), $NOW); // all-in, full raise
ok($st['players'][0]['allIn'], 'T2 p0 all in');
eq($st['minRaise'], 30, 'T2 minRaise = raise increment 30');
eq($st['currentBet'], 50, 'T2 currentBet 50');

$st = act($st, $config, 1, 'raise', array('amount' => 200), $NOW); // all-in, full raise
ok($st['players'][1]['allIn'], 'T2 p1 all in');
eq($st['currentBet'], 200, 'T2 currentBet 200');

$legal = GameEngine::legalActions($st, $config, 2);
ok(!in_array('raise', $legal['actions'], true), 'T2 p2 cannot raise (no opponent can respond)');
eq($legal['callAmount'], 180, 'T2 p2 call amount');

$st = act($st, $config, 2, 'call', array(), $NOW);
eq($st['phase'], 'runout', 'T2 runout begins');
ok($st['players'][0]['revealed'] && $st['players'][1]['revealed'] && $st['players'][2]['revealed'],
    'T2 all-in cards revealed for runout');
eq($st['autoAdvanceAt'], $NOW + 1500, 'T2 runout staged 1500ms');
eq(GameEngine::nextTickAt($st), $NOW + 1500, 'T2 nextTickAt during runout');

list($st, $ch) = GameEngine::tick($st, $config, $NOW + 1400);
ok(!$ch, 'T2 tick before deadline does nothing');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 1500);
ok($ch, 'T2 tick reveals flop');
eq(count($st['board']), 3, 'T2 flop dealt in runout');
eq($st['board'], array('2c', '3d', '8h'), 'T2 scripted flop');
eq($st['phase'], 'runout', 'T2 still runout');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 3000);
eq(count($st['board']), 4, 'T2 turn dealt in runout');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 4500);
eq(count($st['board']), 5, 'T2 river dealt in runout');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 6000);
eq($st['phase'], 'hand_over', 'T2 showdown reached after runout');

$res = $st['results'];
eq($res['reason'], 'showdown', 'T2 showdown reason');
eq(count($res['pots']), 2, 'T2 two pots');
eq($res['pots'][0]['amount'], 150, 'T2 main pot 150');
eq($res['pots'][0]['eligible'], array(0, 1, 2), 'T2 main pot eligible all');
eq($res['pots'][0]['winners'], array(0), 'T2 main pot won by AA');
eq($res['pots'][1]['amount'], 300, 'T2 side pot 300');
eq($res['pots'][1]['eligible'], array(1, 2), 'T2 side pot excludes short all-in');
eq($res['pots'][1]['winners'], array(1), 'T2 side pot won by KK');
eq($res['netChips'][0], 100, 'T2 p0 net +100');
eq($res['netChips'][1], 100, 'T2 p1 net +100');
eq($res['netChips'][2], -200, 'T2 p2 net -200');
eq(array_sum($res['netChips']), 0, 'T2 netChips sum zero');
eq($st['players'][0]['chips'], 150, 'T2 p0 stack 150');
eq($st['players'][1]['chips'], 300, 'T2 p1 stack 300');
eq($st['players'][2]['chips'], 800, 'T2 p2 stack 800');
eq($res['hands'][0]['rankName'], 'Pair of Aces', 'T2 p0 hand name');
eq(sum_stacks($st), 1250, 'T2 conservation');

// =====================================================================
// T3 — Short all-in raise does NOT reopen betting
// =====================================================================
echo "T3 short all-in no-reopen\n";
$config = cfg_for('holdem');
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 90), 0, null, $NOW);
// dealer 0, SB p1(10), BB p2(20); UTG = p0
$st = act($st, $config, 0, 'raise', array('amount' => 60), $NOW); // full raise, minRaise 40
eq($st['minRaise'], 40, 'T3 minRaise 40 after raise to 60');
eq($st['lastAggressorSeat'], 0, 'T3 aggressor p0');
$st = act($st, $config, 1, 'fold', array(), $NOW);
// p2: 90 total, 20 posted, 70 behind -> all-in raise to 90 (increment 30 < 40 = short)
$st = act($st, $config, 2, 'raise', array('amount' => 90), $NOW);
ok($st['players'][2]['allIn'], 'T3 p2 all in');
eq($st['currentBet'], 90, 'T3 currentBet 90');
eq($st['minRaise'], 40, 'T3 minRaise unchanged by short all-in');
eq($st['lastAggressorSeat'], 0, 'T3 lastAggressor unchanged by short all-in');
eq($st['players'][0]['canRaise'], false, 'T3 p0 (already acted) cannot re-raise');

$legal = GameEngine::legalActions($st, $config, 0);
eq($legal['actions'], array('fold', 'call'), 'T3 p0 legal = fold/call only');
eq($legal['callAmount'], 30, 'T3 p0 owes 30');
eq($legal['canRaise'], false, 'T3 legal.canRaise false');
throws_invalid(function () use ($st, $config, $NOW) {
    GameEngine::applyAction($st, $config, 0, 'raise', array('amount' => 200), $NOW);
}, 'T3 re-raise rejected after short all-in');

$st = act($st, $config, 0, 'call', array(), $NOW);
eq($st['phase'], 'runout', 'T3 runout after call of all-in');
for ($t = 1; $t <= 4; $t++) {
    list($st, $ch) = GameEngine::tick($st, $config, (int) $st['autoAdvanceAt']);
}
eq($st['phase'], 'hand_over', 'T3 hand completes');
eq(array_sum($st['results']['netChips']), 0, 'T3 netChips sum zero');
eq(sum_stacks($st), 4090, 'T3 conservation');

// Contrast: a FULL raise reopens the action.
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, null, $NOW);
$st = act($st, $config, 0, 'raise', array('amount' => 60), $NOW);
$st = act($st, $config, 1, 'raise', array('amount' => 120), $NOW); // increment 60 >= 40: full
eq($st['minRaise'], 60, 'T3b full raise updates minRaise');
eq($st['players'][0]['actedThisRound'], false, 'T3b full raise resets actedThisRound');
eq($st['players'][0]['canRaise'], true, 'T3b full raise restores raising rights');

// =====================================================================
// T4 — Everyone folds: instant win, no reveal
// =====================================================================
echo "T4 fold win\n";
$config = cfg_for('holdem');
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, null, $NOW);
$st = act($st, $config, 0, 'fold', array(), $NOW);
eq($st['phase'], 'acting', 'T4 hand continues after one fold');
$st = act($st, $config, 1, 'fold', array(), $NOW);
eq($st['phase'], 'hand_over', 'T4 instant win when all but one fold');
$res = $st['results'];
eq($res['reason'], 'folds', 'T4 reason folds');
eq(count($res['hands']), 0, 'T4 no hands revealed on fold win');
ok(!$st['players'][2]['revealed'], 'T4 winner cards stay hidden');
eq(count($res['pots']), 1, 'T4 single pot');
eq($res['pots'][0]['amount'], 30, 'T4 pot = blinds');
eq($res['pots'][0]['winners'], array(2), 'T4 BB wins');
eq($res['netChips'][0], 0, 'T4 folder without blind net 0');
eq($res['netChips'][1], -10, 'T4 SB net -10');
eq($res['netChips'][2], 10, 'T4 BB net +10');
eq($st['players'][2]['chips'], 2010, 'T4 BB stack 2010');
eq($st['autoAdvanceAt'], $NOW + 6000, 'T4 auto-advance armed');
eq(sum_stacks($st), 6000, 'T4 conservation');

// =====================================================================
// T5 — Draw variant: full hand with drawing round
// =====================================================================
echo "T5 draw variant\n";
$config = cfg_for('draw');
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, null, $NOW);
eq(count($st['players'][0]['cards']), 5, 'T5 five cards each');
eq($st['actionSeat'], 0, 'T5 predraw first actor left of BB');
$st = act($st, $config, 0, 'call', array(), $NOW);
$st = act($st, $config, 1, 'call', array(), $NOW);
$st = act($st, $config, 2, 'check', array(), $NOW);

eq($st['phase'], 'drawing', 'T5 drawing phase after predraw');
eq($st['actionSeat'], 1, 'T5 drawing starts left of dealer');
$legal = GameEngine::legalActions($st, $config, 1);
eq($legal['actions'], array('draw'), 'T5 only draw is legal');
throws_invalid(function () use ($st, $config, $NOW) {
    GameEngine::applyAction($st, $config, 1, 'check', array(), $NOW);
}, 'T5 betting actions rejected in drawing phase');
throws_invalid(function () use ($st, $config, $NOW) {
    GameEngine::applyAction($st, $config, 1, 'draw', array('discards' => array('zz')), $NOW);
}, 'T5 bogus discard rejected');

$disc = array_slice($st['players'][1]['cards'], 0, 2);
$st = act($st, $config, 1, 'draw', array('discards' => $disc), $NOW);
eq(count($st['players'][1]['cards']), 5, 'T5 p1 back to 5 cards');
eq($st['players'][1]['drawCount'], 2, 'T5 p1 drawCount 2');
ok($st['players'][1]['hasDrawn'], 'T5 p1 hasDrawn');
foreach ($disc as $c) {
    ok(!in_array($c, $st['players'][1]['cards'], true), 'T5 discard left hand');
    ok(in_array($c, $st['muck'], true), 'T5 discard in muck');
}
eq($st['actionSeat'], 2, 'T5 next drawer clockwise');
$st = act($st, $config, 2, 'draw', array('discards' => array()), $NOW);
eq($st['players'][2]['drawCount'], 0, 'T5 stand pat drawCount 0');
$st = act($st, $config, 0, 'draw', array('discards' => $st['players'][0]['cards']), $NOW);
eq($st['players'][0]['drawCount'], 5, 'T5 draw all five allowed');

eq($st['phase'], 'acting', 'T5 postdraw betting');
eq($st['street'], 1, 'T5 street postdraw');
eq($st['actionSeat'], 1, 'T5 postdraw first actor left of dealer');
$view = GameEngine::viewFor($st, $config, 0);
eq($view['streetName'], 'postdraw', 'T5 streetName');
eq($view['players'][1]['drawCount'], 2, 'T5 drawCount is public');
ok(!isset($view['players'][1]['cards']), 'T5 opponent cards hidden');
eq($view['players'][1]['cardCount'], 5, 'T5 opponent cardCount');

$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 2, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
eq($st['phase'], 'hand_over', 'T5 showdown after postdraw');
eq($st['results']['reason'], 'showdown', 'T5 showdown reason');
eq(count($st['results']['hands']), 3, 'T5 all three revealed');
foreach ($st['results']['hands'] as $h) {
    eq(count($h['cards']), 5, 'T5 revealed hand has 5 cards');
    eq(count($h['best5']), 5, 'T5 best5 has 5 cards');
    ok(is_string($h['rankName']) && $h['rankName'] !== '', 'T5 rankName present');
}
eq(array_sum($st['results']['netChips']), 0, 'T5 netChips sum zero');
eq(sum_stacks($st), 6000, 'T5 conservation');

// Card accounting: deck + muck + all held cards = 52 unique
$all = $st['deck'];
$all = array_merge($all, $st['muck']);
foreach ($st['players'] as $p) {
    $all = array_merge($all, $p['cards'], $p['upCards']);
}
eq(count($all), 52, 'T5 all 52 cards accounted for');
eq(count(array_unique($all)), 52, 'T5 no duplicate cards');

// =====================================================================
// T6 — 8-player draw: deck exhaustion forces a muck reshuffle
// =====================================================================
echo "T6 draw reshuffle\n";
$config = cfg_for('draw');
$chips = array();
for ($s = 0; $s < 8; $s++) {
    $chips[$s] = 2000;
}
$st = scripted_hand($config, $chips, 0, null, $NOW);
// Everyone calls / checks the predraw round.
$guard = 0;
while ($st['phase'] === 'acting' && $guard++ < 20) {
    $seat = $st['actionSeat'];
    $legal = GameEngine::legalActions($st, $config, $seat);
    $a = in_array('call', $legal['actions'], true) ? 'call' : 'check';
    $st = act($st, $config, $seat, $a, array(), $NOW);
}
eq($st['phase'], 'drawing', 'T6 drawing reached');
eq(count($st['deck']), 52 - 40, 'T6 12 cards left after dealing 8x5');

// Every player draws all 5 — requires 40 replacements from 12 + reshuffles.
$guard = 0;
while ($st['phase'] === 'drawing' && $guard++ < 10) {
    $seat = $st['actionSeat'];
    $st = act($st, $config, $seat, 'draw', array('discards' => $st['players'][$seat]['cards']), $NOW);
}
eq($st['phase'], 'acting', 'T6 postdraw reached after reshuffle');
$sawReshuffle = false;
foreach ($st['log'] as $entry) {
    if (strpos($entry['msg'], 'reshuffled') !== false) {
        $sawReshuffle = true;
    }
}
ok($sawReshuffle, 'T6 reshuffle logged');

$all = array_merge($st['deck'], $st['muck']);
$held = array();
foreach ($st['players'] as $p) {
    eq(count($p['cards']), 5, 'T6 every hand has 5 cards');
    $held = array_merge($held, $p['cards']);
}
$all = array_merge($all, $held);
eq(count($all), 52, 'T6 card count preserved through reshuffle');
eq(count(array_unique($all)), 52, 'T6 no duplicates after reshuffle');

// Check the hand down to completion.
$guard = 0;
while ($st['phase'] === 'acting' && $guard++ < 20) {
    $seat = $st['actionSeat'];
    $st = act($st, $config, $seat, 'check', array(), $NOW);
}
eq($st['phase'], 'hand_over', 'T6 hand completes');
eq(array_sum($st['results']['netChips']), 0, 'T6 netChips sum zero');
eq(sum_stacks($st), 16000, 'T6 conservation');

// =====================================================================
// T7 — Stud: antes, bring-in (suit tiebreak), best-showing order
// =====================================================================
echo "T7 stud\n";
$config = cfg_for('stud'); // ante 5, bring-in 10, bet unit 20
$pop = array(
    'Ah', 'Kh', 'Qh',   // down cards: p1, p2, p0 (dealer 0)
    '2d', '2c', '9s',   // up cards:   p1, p2, p0 — tied deuces, clubs brings in
    '7d', '2s', 'Ad',   // third street ups: p1, p2 (pairs up), p0
    '8c', '3h', 'Kc',   // fourth street
    'Jc', '4h', 'Qd',   // fifth street
);
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, $pop, $NOW);
eq($st['players'][1]['cards'], array('Ah'), 'T7 p1 down card');
eq($st['players'][1]['upCards'], array('2d'), 'T7 p1 up card');
eq($st['players'][2]['upCards'], array('2c'), 'T7 p2 up card');
eq($st['players'][0]['totalInvested'], 5, 'T7 ante posted');
eq($st['players'][0]['betThisStreet'], 0, 'T7 ante not part of street bet');
eq($st['players'][2]['lastAction'], 'bringin', 'T7 lowest up card (suit tiebreak) brings in');
eq($st['players'][2]['betThisStreet'], 10, 'T7 bring-in = smallBlind');
eq($st['currentBet'], 10, 'T7 currentBet = bring-in');
eq($st['minRaise'], 20, 'T7 minRaise = bet unit');
eq($st['actionSeat'], 0, 'T7 action continues left of bring-in');

$st = act($st, $config, 0, 'call', array(), $NOW);
$st = act($st, $config, 1, 'call', array(), $NOW);
$legal = GameEngine::legalActions($st, $config, 2);
ok(in_array('check', $legal['actions'], true), 'T7 bring-in has the option');
$st = act($st, $config, 2, 'check', array(), $NOW);

eq($st['street'], 1, 'T7 third street');
eq(count($st['players'][0]['upCards']), 2, 'T7 second up card dealt');
eq($st['actionSeat'], 2, 'T7 pair of deuces showing acts first');
eq($st['currentBet'], 0, 'T7 later streets open with no forced bet');
$legal = GameEngine::legalActions($st, $config, 2);
ok(in_array('check', $legal['actions'], true) && in_array('bet', $legal['actions'], true),
    'T7 best showing may check or bet');
eq($legal['minBet'], 20, 'T7 min bet = unit');

$st = act($st, $config, 2, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
$st = act($st, $config, 1, 'check', array(), $NOW);
eq($st['street'], 2, 'T7 fourth street');
eq($st['actionSeat'], 2, 'T7 pair still best showing on fourth');
$st = act($st, $config, 2, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
$st = act($st, $config, 1, 'check', array(), $NOW);
eq($st['street'], 3, 'T7 fifth street');
eq(count($st['players'][0]['upCards']), 4, 'T7 four up cards');
eq(count($st['players'][0]['cards']), 1, 'T7 one down card');
eq($st['actionSeat'], 2, 'T7 pair still best showing on fifth');
$st = act($st, $config, 2, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
$st = act($st, $config, 1, 'check', array(), $NOW);

eq($st['phase'], 'hand_over', 'T7 showdown after fifth street');
$res = $st['results'];
eq($res['reason'], 'showdown', 'T7 showdown');
eq($res['pots'][0]['amount'], 45, 'T7 pot = 3 antes + 3x10');
eq($res['pots'][0]['winners'], array(0), 'T7 pair of queens wins');
eq($res['hands'][0]['rankName'], 'Pair of Queens', 'T7 winner rank name');
eq(count($res['hands'][0]['cards']), 5, 'T7 stud hand = 1 down + 4 up');
eq($res['netChips'][0], 30, 'T7 winner net +30');
eq($res['netChips'][1], -15, 'T7 p1 net -15');
eq($res['netChips'][2], -15, 'T7 p2 net -15');
eq(sum_stacks($st), 6000, 'T7 conservation');

// =====================================================================
// T7b — Split pot with an odd chip (earliest seat clockwise from dealer+1)
// =====================================================================
echo "T7b odd-chip split\n";
$config = cfg_for('stud'); // ante 5, bring-in 10 -> odd pot sizes possible
$pop = array(
    'Ac', '5d', 'Ah',   // downs: p1, p2, p0
    'Kc', '2c', 'Kh',   // ups — p2 (2c) brings in
    'Qs', '7s', 'Qd',   // third street
    'Jd', 'Js',         // fourth street (p2 folds on third)
    '9h', '9d',         // fifth street — p0 and p1 tie: A K Q J 9 high
);
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, $pop, $NOW);
eq($st['players'][2]['lastAction'], 'bringin', 'T7b p2 brings in');
$st = act($st, $config, 0, 'call', array(), $NOW);
$st = act($st, $config, 1, 'call', array(), $NOW);
$st = act($st, $config, 2, 'check', array(), $NOW);
eq($st['street'], 1, 'T7b third street');
eq($st['actionSeat'], 1, 'T7b showing tie broken clockwise from dealer+1');
$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 2, 'check', array(), $NOW);
$st = act($st, $config, 0, 'bet', array('amount' => 20), $NOW);
$st = act($st, $config, 1, 'call', array(), $NOW);
$st = act($st, $config, 2, 'fold', array(), $NOW);
eq($st['street'], 2, 'T7b fourth street');
$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
eq($st['street'], 3, 'T7b fifth street');
$st = act($st, $config, 1, 'check', array(), $NOW);
$st = act($st, $config, 0, 'check', array(), $NOW);
eq($st['phase'], 'hand_over', 'T7b showdown');
$res = $st['results'];
eq($res['pots'][0]['amount'], 85, 'T7b pot 85 (3x5 antes + 30 + 40)');
eq($res['pots'][0]['winners'], array(1, 0), 'T7b tie: winners ordered clockwise from dealer+1');
eq($res['pots'][0]['share'], 42, 'T7b base share 42');
eq($res['netChips'][1], 8, 'T7b odd chip to earliest winner clockwise (p1 +8)');
eq($res['netChips'][0], 7, 'T7b p0 +7');
eq($res['netChips'][2], -15, 'T7b folder -15');
eq(array_sum($res['netChips']), 0, 'T7b netChips sum zero');
eq($st['players'][1]['chips'], 2008, 'T7b p1 stack');
eq($st['players'][0]['chips'], 2007, 'T7b p0 stack');
eq(sum_stacks($st), 6000, 'T7b conservation');

// =====================================================================
// T8 — Turn timer auto check/fold; sitting-out auto-act
// =====================================================================
echo "T8 timeouts / sitting out\n";
$config = cfg_for('holdem', array('turnTimeLimit' => 30));
$st = scripted_hand($config, array(0 => 2000, 1 => 2000), 0, null, $NOW);
eq($st['actionDeadline'], $NOW + 30000, 'T8 human deadline armed');
eq(GameEngine::nextTickAt($st), $NOW + 30000, 'T8 nextTickAt = deadline');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 29999);
ok(!$ch, 'T8 no auto-action before deadline');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 30000);
ok($ch, 'T8 timeout acts');
eq($st['phase'], 'hand_over', 'T8 SB facing a bet auto-folds');
eq($st['results']['reason'], 'folds', 'T8 fold win for BB');
$sawTimeout = false;
foreach ($st['log'] as $e) {
    if (strpos($e['msg'], 'timed out') !== false) {
        $sawTimeout = true;
    }
}
ok($sawTimeout, 'T8 timeout logged');

// Timeout prefers check when free.
$st = scripted_hand($config, array(0 => 2000, 1 => 2000), 0, null, $NOW);
$st = act($st, $config, 0, 'call', array(), $NOW);
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 30000);
ok($ch, 'T8 BB timeout acts');
eq($st['street'], 1, 'T8 BB auto-checked to the flop');
eq($st['phase'], 'acting', 'T8 hand continues after auto-check');

// Sitting out: acts even with no turn timer.
$config = cfg_for('holdem'); // turnTimeLimit 0
$st = scripted_hand($config, array(0 => 2000, 1 => 2000), 0, null, $NOW);
eq($st['actionDeadline'], 0, 'T8 no deadline when timer off');
eq(GameEngine::nextTickAt($st), null, 'T8 nextTickAt null for live human, no timer');
$st['players'][0]['sittingOut'] = true;
eq(GameEngine::nextTickAt($st), 0, 'T8 sitting-out actor is due immediately');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 1);
ok($ch, 'T8 sitting-out player auto-acts');
eq($st['phase'], 'hand_over', 'T8 sitting-out SB folds to the blind');

// Sitting out set before the turn arrives: paced via botActAfter.
$st = scripted_hand($config, array(0 => 2000, 1 => 2000), 0, null, $NOW);
$st['players'][1]['sittingOut'] = true;
$st = act($st, $config, 0, 'call', array(), $NOW);
eq($st['botActAfter'], $NOW + 500, 'T8 sitting-out turn gets a short delay');
eq(GameEngine::nextTickAt($st), $NOW + 500, 'T8 nextTickAt = sit-out delay');
list($st, $ch) = GameEngine::tick($st, $config, $NOW + 500);
ok($ch, 'T8 sitting-out BB auto-checks');
eq($st['street'], 1, 'T8 flop reached');

// =====================================================================
// T9 — viewFor information hiding
// =====================================================================
echo "T9 viewFor\n";
$config = cfg_for('holdem');
$st = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, null, $NOW);
$view = GameEngine::viewFor($st, $config, 0);
ok(!array_key_exists('deck', $view), 'T9 deck stripped');
ok(!array_key_exists('muck', $view), 'T9 muck stripped');
ok(!array_key_exists('botActAfter', $view), 'T9 internal timer stripped');
eq($view['you'], 0, 'T9 you = viewer seat');
eq($view['variant'], 'holdem', 'T9 variant included');
eq($view['streetName'], 'preflop', 'T9 streetName');
eq($view['potTotal'], 30, 'T9 potTotal = blinds');
eq($view['currentBet'], 20, 'T9 currentBet included');
eq($view['minRaise'], 20, 'T9 minRaise included');
eq(count($view['players'][0]['cards']), 2, 'T9 own cards visible');
ok(!isset($view['players'][1]['cards']), 'T9 opponent cards hidden');
eq($view['players'][1]['cardCount'], 2, 'T9 opponent cardCount');
ok(isset($view['legal']) && in_array('raise', $view['legal']['actions'], true), 'T9 legal for actor');
$other = GameEngine::viewFor($st, $config, 1);
ok(!isset($other['legal']), 'T9 no legal when not your turn');
$spect = GameEngine::viewFor($st, $config, null);
eq($spect['you'], null, 'T9 spectator you=null');
ok(!isset($spect['players'][0]['cards']), 'T9 spectator sees no hole cards');
ok(!isset($spect['legal']), 'T9 spectator gets no legal');

// After showdown, revealed cards become visible to everyone.
$st2 = scripted_hand($config, array(0 => 2000, 1 => 2000), 0, null, $NOW);
$guard = 0;
while ($st2['phase'] === 'acting' && $guard++ < 30) {
    $seat = $st2['actionSeat'];
    $legal = GameEngine::legalActions($st2, $config, $seat);
    $st2 = act($st2, $config, $seat, in_array('call', $legal['actions'], true) ? 'call' : 'check', array(), $NOW);
}
eq($st2['phase'], 'hand_over', 'T9 checked down to showdown');
$sv = GameEngine::viewFor($st2, $config, null);
ok(isset($sv['players'][0]['cards']) && isset($sv['players'][1]['cards']), 'T9 revealed cards visible to spectator');
ok($sv['results'] !== null && $sv['results']['reason'] === 'showdown', 'T9 results in view');

// Stud up cards are public; down card hidden.
$config = cfg_for('stud');
$st3 = scripted_hand($config, array(0 => 2000, 1 => 2000, 2 => 2000), 0, null, $NOW);
$v3 = GameEngine::viewFor($st3, $config, 0);
$oppSeat = $st3['actionSeat'] === 0 ? 1 : ($st3['actionSeat'] === 1 ? 2 : 1);
eq(count($v3['players'][$oppSeat]['upCards']), 1, 'T9 stud up card public');
ok(!isset($v3['players'][$oppSeat]['cards']), 'T9 stud down card hidden');
eq($v3['players'][$oppSeat]['cardCount'], 1, 'T9 stud down cardCount 1');

// =====================================================================
// T10 — Bots-only game advances through tick() with pacing
// =====================================================================
echo "T10 bot ticking\n";
$config = cfg_for('holdem', array('turnTimeLimit' => 45));
$state = GameEngine::initGame(mk_players(3, true), $config, $NOW);
$due = GameEngine::nextTickAt($state);
ok($due !== null && $due > $NOW && $due <= $NOW + 2600, 'T10 bot turn scheduled 900..2600ms out');
eq($state['actionDeadline'], 0, 'T10 bots get no human deadline');

$now = $NOW;
$iters = 0;
$consErrs = 0;
while ($iters++ < 4000 && $state['phase'] !== 'game_over' && $state['handNumber'] < 4) {
    $due = GameEngine::nextTickAt($state);
    if ($due === null) {
        break;
    }
    $now = max($now + 1, $due);
    list($state, $ch) = GameEngine::tick($state, $config, $now);
    if ($state['phase'] === 'hand_over' || $state['phase'] === 'game_over') {
        if (sum_stacks($state) !== 6000) {
            $consErrs++;
            break;
        }
    } elseif (sum_live($state) !== 6000) {
        $consErrs++;
        break;
    }
}
eq($consErrs, 0, 'T10 chips conserved throughout bot game');
ok($state['handNumber'] >= 4 || $state['phase'] === 'game_over', 'T10 bots played multiple hands via tick');

// =====================================================================
// T11 — game_over reached and stays quiescent
// =====================================================================
echo "T11 game over\n";
$config = cfg_for('holdem');
$pop = array('Ks', 'As', 'Kh', 'Ah', '2c', '7d', '9h', '3s', '5d');
$st = scripted_hand($config, array(0 => 40, 1 => 40), 0, $pop, $NOW);
eq($st['players'][0]['cards'], array('As', 'Ah'), 'T11 p0 dealt AA');
$st = act($st, $config, 0, 'raise', array('amount' => 40), $NOW);
$st = act($st, $config, 1, 'call', array(), $NOW);
eq($st['phase'], 'runout', 'T11 both all in');
$guard = 0;
while ($st['phase'] === 'runout' && $guard++ < 6) {
    list($st, $ch) = GameEngine::tick($st, $config, (int) $st['autoAdvanceAt']);
}
eq($st['phase'], 'hand_over', 'T11 hand completes');
eq($st['players'][0]['chips'], 80, 'T11 AA scoops');
eq($st['players'][1]['chips'], 0, 'T11 loser felted');
list($st, $ch) = GameEngine::tick($st, $config, (int) $st['autoAdvanceAt']);
eq($st['phase'], 'game_over', 'T11 game over when one player has chips');
ok($st['players'][1]['out'], 'T11 busted player marked out');
eq(GameEngine::nextTickAt($st), null, 'T11 nextTickAt null at game_over');
list($st, $ch) = GameEngine::tick($st, $config, (int) $NOW + 999999);
ok(!$ch, 'T11 tick is a no-op at game_over');
eq(sum_stacks($st), 80, 'T11 conservation at game over');

// =====================================================================
// T12 — Fuzz: 200 random-legal-action hands per variant
// =====================================================================
echo "T12 fuzz\n";

function fuzz_choose(array $state, array $config, int $seat): array
{
    $legal = GameEngine::legalActions($state, $config, $seat);
    if ($state['phase'] === 'drawing') {
        $disc = array();
        foreach ($state['players'][$seat]['cards'] as $c) {
            if (mt_rand(0, 99) < 40) {
                $disc[] = $c;
            }
        }
        return array('action' => 'draw', 'params' => array('discards' => $disc));
    }
    $weights = array('fold' => 12, 'check' => 40, 'call' => 30, 'bet' => 16, 'raise' => 12);
    $pool = array();
    foreach ($legal['actions'] as $a) {
        $w = isset($weights[$a]) ? $weights[$a] : 5;
        for ($i = 0; $i < $w; $i++) {
            $pool[] = $a;
        }
    }
    if (empty($pool)) {
        return array('action' => 'fold', 'params' => array());
    }
    $a = $pool[mt_rand(0, count($pool) - 1)];
    $params = array();
    if ($a === 'bet' || $a === 'raise') {
        $min = $a === 'bet' ? (int) $legal['minBet'] : (int) $legal['minRaiseTo'];
        $max = (int) $legal['maxTo'];
        $r = mt_rand(0, 9);
        if ($r === 0) {
            $amt = $max;
        } elseif ($r <= 6) {
            $amt = $min;
        } else {
            $amt = mt_rand($min, $max);
        }
        $params['amount'] = $amt;
    }
    return array('action' => $a, 'params' => $params);
}

function fuzz_conserved(array $state, int $total): bool
{
    $stacks = 0;
    $inv = 0;
    foreach ($state['players'] as $p) {
        if ($p['chips'] < 0) {
            return false;
        }
        $stacks += $p['chips'];
        $inv += $p['totalInvested'];
    }
    if ($state['phase'] === 'hand_over' || $state['phase'] === 'game_over') {
        return $stacks === $total;
    }
    return $stacks + $inv === $total;
}

function fuzz_variant(string $variant, int $handsTarget, int $baseNow): void
{
    $sizes = array(2, 3, 4, 6, 8);
    $sizeIdx = 0;
    $played = 0;
    $games = 0;
    $gameOvers = 0;
    $now = $baseNow;
    $problems = 0;

    while ($played < $handsTarget && $problems === 0) {
        $n = $sizes[$sizeIdx % count($sizes)];
        $sizeIdx++;
        $config = cfg_for($variant, array('startingChips' => 500));
        $total = $n * 500;
        $state = GameEngine::initGame(mk_players($n), $config, $now);
        $games++;
        $lastCounted = 0;
        $stepsThisHand = 0;
        $lastHand = $state['handNumber'];

        while ($played < $handsTarget) {
            if ($state['handNumber'] !== $lastHand) {
                $lastHand = $state['handNumber'];
                $stepsThisHand = 0;
            }
            if (++$stepsThisHand > 3000) {
                ok(false, "T12 $variant: hand did not terminate");
                $problems++;
                break;
            }
            if (!fuzz_conserved($state, $total)) {
                ok(false, "T12 $variant: chips not conserved (or negative stack) hand#" . $state['handNumber']);
                $problems++;
                break;
            }
            $phase = $state['phase'];
            if ($phase === 'acting' || $phase === 'drawing') {
                $seat = $state['actionSeat'];
                if ($seat === null) {
                    ok(false, "T12 $variant: no action seat in $phase");
                    $problems++;
                    break;
                }
                $c = fuzz_choose($state, $config, $seat);
                try {
                    $state = GameEngine::applyAction($state, $config, $seat, $c['action'], $c['params'], $now);
                } catch (InvalidActionException $e) {
                    ok(false, "T12 $variant: legal-derived action rejected: " . $e->getMessage());
                    $problems++;
                    break;
                }
                $now += 1;
            } elseif ($phase === 'runout' || $phase === 'hand_over') {
                if ($phase === 'hand_over' && $state['results'] !== null && $state['handNumber'] > $lastCounted) {
                    $lastCounted = $state['handNumber'];
                    $played++;
                    if (array_sum($state['results']['netChips']) !== 0) {
                        ok(false, "T12 $variant: netChips did not sum to zero");
                        $problems++;
                        break;
                    }
                }
                $now = max($now + 1, (int) $state['autoAdvanceAt']);
                list($state, $ch) = GameEngine::tick($state, $config, $now);
            } elseif ($phase === 'game_over') {
                $gameOvers++;
                $maxChips = 0;
                foreach ($state['players'] as $p) {
                    $maxChips = max($maxChips, $p['chips']);
                }
                if ($maxChips !== $total) {
                    ok(false, "T12 $variant: game_over but winner does not hold all chips");
                    $problems++;
                }
                if (GameEngine::nextTickAt($state) !== null) {
                    ok(false, "T12 $variant: game_over still scheduling work");
                    $problems++;
                }
                break;
            } else {
                ok(false, "T12 $variant: unknown phase $phase");
                $problems++;
                break;
            }
        }
    }
    ok($problems === 0, "T12 $variant: no invariant violations");
    ok($played >= $handsTarget, "T12 $variant: played $played/$handsTarget hands");
    ok($gameOvers >= 1, "T12 $variant: at least one game reached game_over ($gameOvers)");
    echo "  $variant: $played hands, $games games, $gameOvers game overs\n";
}

fuzz_variant('holdem', 200, $NOW);
fuzz_variant('draw', 200, $NOW);
fuzz_variant('stud', 200, $NOW);

// =====================================================================
// Summary
// =====================================================================
$pass = $GLOBALS['__pass'];
$fail = $GLOBALS['__fail'];
echo "\n" . ($fail === 0 ? 'OK' : 'FAILED') . ": $pass passed, $fail failed\n";
exit($fail === 0 ? 0 : 1);
