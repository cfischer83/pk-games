<?php
declare(strict_types=1);

/**
 * Assertion tests for lib/Cards.php and lib/HandEvaluator.php.
 * Run: /Applications/MAMP/bin/php/php8.3.28/bin/php test/evaluator_test.php
 * Exits 1 on the first failure; prints a PASS summary otherwise.
 */

require_once dirname(__DIR__) . '/lib/Cards.php';
require_once dirname(__DIR__) . '/lib/HandEvaluator.php';

$GLOBALS['passCount'] = 0;

function ok(bool $cond, string $label): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    $GLOBALS['passCount']++;
}

function eq($expected, $actual, string $label): void
{
    if ($expected !== $actual) {
        fwrite(STDERR, "FAIL: {$label}\n  expected: " . var_export($expected, true)
            . "\n  actual:   " . var_export($actual, true) . "\n");
        exit(1);
    }
    $GLOBALS['passCount']++;
}

function throwsInvalid(callable $fn, string $label): void
{
    try {
        $fn();
    } catch (InvalidArgumentException $e) {
        $GLOBALS['passCount']++;
        return;
    }
    fwrite(STDERR, "FAIL: {$label} (expected InvalidArgumentException)\n");
    exit(1);
}

/** True iff hand $a strictly beats hand $b, verified symmetrically. */
function beats(array $a, array $b, string $label): void
{
    $sa = HandEvaluator::evaluate5($a);
    $sb = HandEvaluator::evaluate5($b);
    ok(HandEvaluator::compare($sa, $sb) === 1, $label . ' (a > b)');
    ok(HandEvaluator::compare($sb, $sa) === -1, $label . ' (b < a, symmetry)');
}

function ties(array $a, array $b, string $label): void
{
    $sa = HandEvaluator::evaluate5($a);
    $sb = HandEvaluator::evaluate5($b);
    ok(HandEvaluator::compare($sa, $sb) === 0, $label . ' (a == b)');
    ok(HandEvaluator::compare($sb, $sa) === 0, $label . ' (b == a, symmetry)');
}

/* ---------------------------------------------------------------- *
 * Cards.php basics
 * ---------------------------------------------------------------- */

$deck = Cards::deck();
eq(52, count($deck), 'deck() has 52 cards');
eq(52, count(array_unique($deck)), 'deck() cards are unique');

$shuffled = Cards::shuffled();
eq(52, count($shuffled), 'shuffled() has 52 cards');
$a = $deck;
$b = $shuffled;
sort($a);
sort($b);
eq($a, $b, 'shuffled() is a permutation of deck()');

eq(14, Cards::rank('As'), "rank('As') = 14");
eq(2, Cards::rank('2c'), "rank('2c') = 2");
eq(10, Cards::rank('Td'), "rank('Td') = 10");
eq(13, Cards::rank('Kh'), "rank('Kh') = 13");
eq('h', Cards::suit('Ah'), "suit('Ah') = h");
eq('s', Cards::suit('2s'), "suit('2s') = s");
eq(0, Cards::suitOrder('9c'), 'suitOrder clubs = 0');
eq(1, Cards::suitOrder('9d'), 'suitOrder diamonds = 1');
eq(2, Cards::suitOrder('9h'), 'suitOrder hearts = 2');
eq(3, Cards::suitOrder('9s'), 'suitOrder spades = 3');

throwsInvalid(function () { Cards::rank('1s'); }, 'rank() rejects bad rank');
throwsInvalid(function () { Cards::rank('A'); }, 'rank() rejects short code');
throwsInvalid(function () { Cards::suit('Ax'); }, 'suit() rejects bad suit');
throwsInvalid(function () { Cards::rank('as'); }, 'rank() rejects lowercase rank');
throwsInvalid(function () { Cards::suitOrder('10h'); }, 'suitOrder() rejects 3-char code');

/* ---------------------------------------------------------------- *
 * All 9 categories + category ordering
 * ---------------------------------------------------------------- */

$ladder = array(
    array(0, array('2c', '4d', '6h', '8s', 'Ks'), 'high card'),
    array(1, array('2c', '2d', '6h', '8s', 'Ks'), 'pair'),
    array(2, array('2c', '2d', '8h', '8s', 'Ks'), 'two pair'),
    array(3, array('2c', '2d', '2h', '8s', 'Ks'), 'three of a kind'),
    array(4, array('2c', '3d', '4h', '5s', '6c'), 'straight'),
    array(5, array('2h', '4h', '6h', '8h', 'Kh'), 'flush'),
    array(6, array('2c', '2d', '2h', '8s', '8c'), 'full house'),
    array(7, array('2c', '2d', '2h', '2s', 'Ks'), 'four of a kind'),
    array(8, array('2h', '3h', '4h', '5h', '6h'), 'straight flush'),
);
$prevScore = null;
foreach ($ladder as $step) {
    list($cat, $hand, $label) = $step;
    $score = HandEvaluator::evaluate5($hand);
    eq($cat, $score[0], "category detected: {$label}");
    if ($prevScore !== null) {
        ok(HandEvaluator::compare($score, $prevScore) === 1, "category ordering: {$label} beats previous");
    }
    $prevScore = $score;
}

// Cross-category boundaries: the weakest hand of a category beats the
// strongest of the category below.
beats(
    array('2c', '3d', '4h', '5s', 'Ac'),          // wheel straight
    array('Ac', 'Ad', 'Ah', 'Ks', 'Qs'),          // best trips
    'lowest straight beats highest trips'
);
beats(
    array('2h', '3h', '4h', '5h', '7h'),          // lowest flush
    array('Th', 'Jc', 'Qd', 'Ks', 'Ah'),          // ace-high straight
    'lowest flush beats highest straight'
);
beats(
    array('2c', '2d', '2h', '3s', '3c'),          // lowest full house
    array('Ah', 'Kh', 'Qh', 'Jh', '9h'),          // best non-straight flush
    'lowest full house beats highest flush'
);

/* ---------------------------------------------------------------- *
 * Straights: wheel, ace-high, no wrap-around
 * ---------------------------------------------------------------- */

$wheel = HandEvaluator::evaluate5(array('As', '2d', '3c', '4h', '5s'));
eq(4, $wheel[0], 'wheel is a straight');
eq(5, $wheel[1], 'wheel is FIVE-high, not ace-high');

beats(
    array('2c', '3d', '4h', '5s', '6c'),
    array('As', '2d', '3c', '4h', '5s'),
    'six-high straight beats wheel'
);

$aceHigh = HandEvaluator::evaluate5(array('Ah', 'Kd', 'Qc', 'Js', 'Th'));
eq(4, $aceHigh[0], 'broadway is a straight');
eq(14, $aceHigh[1], 'broadway is ace-high');

$wrap = HandEvaluator::evaluate5(array('Qh', 'Kd', 'As', '2c', '3d'));
eq(0, $wrap[0], 'Q-K-A-2-3 does NOT wrap around (high card)');
eq(14, $wrap[1], 'wrap-around non-straight is ace high');

$wheelFlush = HandEvaluator::evaluate5(array('Ah', '2h', '3h', '4h', '5h'));
eq(8, $wheelFlush[0], 'steel wheel is a straight flush');
eq(5, $wheelFlush[1], 'steel wheel is FIVE-high');

beats(
    array('9s', '8s', '7s', '6s', '5s'),
    array('Ah', '2h', '3h', '4h', '5h'),
    'nine-high straight flush beats steel wheel'
);

$royal = HandEvaluator::evaluate5(array('As', 'Ks', 'Qs', 'Js', 'Ts'));
eq(8, $royal[0], 'royal flush is a straight flush');
eq(14, $royal[1], 'royal flush is ace-high');

/* ---------------------------------------------------------------- *
 * Kicker comparisons
 * ---------------------------------------------------------------- */

// Pair vs pair, same pair rank, different kickers.
beats(
    array('9s', '9h', 'Kd', '7c', '2s'),
    array('9c', '9d', 'Qd', '7d', '2h'),
    'pair of nines, K kicker beats Q kicker'
);
beats(
    array('9s', '9h', 'Kd', '7c', '3s'),
    array('9c', '9d', 'Kh', '7d', '2h'),
    'pair of nines, third kicker decides'
);
// Higher pair beats lower pair regardless of kickers.
beats(
    array('Ts', 'Th', '4d', '3c', '2s'),
    array('9c', '9d', 'Ah', 'Kd', 'Qh'),
    'pair of tens beats pair of nines with ace kickers'
);

// Two pair ordering: top pair first, then second pair, then kicker.
beats(
    array('As', 'Ah', '3d', '3c', '2s'),
    array('Ks', 'Kh', 'Qd', 'Qc', 'As'),
    'aces-up beats kings-up (top pair first)'
);
beats(
    array('As', 'Ah', '9d', '9c', '2s'),
    array('Ac', 'Ad', '8h', '8s', 'Kd'),
    'second pair decides when top pairs tie'
);
beats(
    array('As', 'Ah', '9d', '9c', 'Ks'),
    array('Ac', 'Ad', '9h', '9s', 'Qd'),
    'kicker decides when both pairs tie'
);

// Full house: trips rank first, then pair rank.
beats(
    array('Ks', 'Kh', 'Kd', '2c', '2s'),
    array('Qs', 'Qh', 'Qd', 'Ac', 'As'),
    'kings full of twos beats queens full of aces'
);
beats(
    array('3s', '3h', '3d', '2c', '2s'),
    array('2c', '2d', '2h', 'As', 'Ac'),
    'threes full beats twos full of aces'
);

// Flush: all 5 kickers compared in order.
beats(
    array('Ah', 'Kh', '7h', '4h', '3h'),
    array('As', 'Ks', '7s', '4s', '2s'),
    'flush fifth kicker decides'
);
beats(
    array('Ah', 'Kh', '8h', '4h', '2h'),
    array('As', 'Ks', '7s', '6s', '5s'),
    'flush third kicker decides'
);

// Quads: kicker decides (board quads scenario).
beats(
    array('9s', '9h', '9d', '9c', 'As'),
    array('9s', '9h', '9d', '9c', 'Ks'),
    'quad nines with ace kicker beats king kicker'
);
beats(
    array('Ts', 'Th', 'Td', 'Tc', '2s'),
    array('9s', '9h', '9d', '9c', 'As'),
    'higher quads beat lower quads regardless of kicker'
);

// Trips kickers.
beats(
    array('7s', '7h', '7d', 'Ac', '2s'),
    array('7s', '7h', '7d', 'Kc', 'Qs'),
    'trip sevens, ace kicker beats king-queen'
);

// High card: deep kicker.
beats(
    array('Ah', 'Kd', '9c', '5s', '3h'),
    array('As', 'Kh', '9d', '5c', '2h'),
    'high card fifth kicker decides'
);

/* ---------------------------------------------------------------- *
 * best() over 6 and 7 cards
 * ---------------------------------------------------------------- */

function assertBestValid(array $input, array $res, string $label): void
{
    eq(5, count($res['cards']), $label . ': best5 has 5 cards');
    $pool = $input;
    foreach ($res['cards'] as $c) {
        $i = array_search($c, $pool, true);
        ok($i !== false, $label . ": best5 card {$c} came from input (no reuse)");
        unset($pool[$i]);
    }
    ok(HandEvaluator::compare(HandEvaluator::evaluate5($res['cards']), $res['score']) === 0,
        $label . ': best5 cards re-evaluate to reported score');
}

// Board flush beats pocket pair (7 cards).
$in = array('Ac', 'Ad', '2h', '5h', '9h', 'Jh', 'Kh');
$res = HandEvaluator::best($in);
eq(5, $res['score'][0], 'board flush chosen over pocket aces');
$want = array('2h', '5h', '9h', 'Jh', 'Kh');
$got = $res['cards'];
sort($want);
$sortedGot = $got;
sort($sortedGot);
eq($want, $sortedGot, 'flush best5 is exactly the five hearts');
assertBestValid($in, $res, 'board flush');

// Two trips (board + hand) = full house.
$in = array('7c', '7d', '7h', '2s', '2d', '2c', 'Ah');
$res = HandEvaluator::best($in);
eq(array(6, 7, 2), $res['score'], 'two trips resolve to sevens full of twos');
eq('Full House, Sevens over Twos', $res['name'], 'two-trips full house name');
assertBestValid($in, $res, 'two trips');

// Trips + pair spread across 7 cards = full house with the higher pair.
$in = array('7c', '7d', '7h', '2s', '2d', 'Kc', 'Kh');
$res = HandEvaluator::best($in);
eq(array(6, 7, 13), $res['score'], 'full house picks the HIGHER pair (kings not twos)');
assertBestValid($in, $res, 'full house pair choice');

// 6 cards make a royal flush.
$in = array('As', 'Ks', 'Qs', 'Js', 'Ts', 'Ah');
$res = HandEvaluator::best($in);
eq(array(8, 14), $res['score'], '6-card royal flush found');
eq('Royal Flush', $res['name'], 'royal flush name via best()');
assertBestValid($in, $res, '6-card royal');

// 6 cards: keeps the three best kickers with a pair.
$in = array('9c', '9d', 'As', 'Ks', 'Qh', '2c');
$res = HandEvaluator::best($in);
eq(array(1, 9, 14, 13, 12), $res['score'], '6-card pair keeps A-K-Q kickers, drops the 2');
assertBestValid($in, $res, '6-card kicker selection');

// Straight preferred over trips within 7 cards.
$in = array('8h', '9c', 'Tc', 'Jd', 'Qs', 'Qh', 'Qd');
$res = HandEvaluator::best($in);
eq(array(4, 12), $res['score'], 'queen-high straight chosen over trip queens');
assertBestValid($in, $res, 'straight over trips');

// Wheel found in 7 cards over a pair of kings... (pair of kings loses to straight)
$in = array('As', '2d', '3c', '4h', '5s', 'Kd', 'Kh');
$res = HandEvaluator::best($in);
eq(array(4, 5), $res['score'], 'wheel found in 7 cards beats pair of kings');
eq('Straight, Five High', $res['name'], 'wheel name');
assertBestValid($in, $res, '7-card wheel');

// The board plays: everyone's best 5 is the community straight.
$in = array('2c', '7d', 'Th', 'Jc', 'Qd', 'Ks', 'Ah');
$res = HandEvaluator::best($in);
eq(array(4, 14), $res['score'], 'broadway from 7 cards');

/* ---------------------------------------------------------------- *
 * compare() symmetry and equality (split pots)
 * ---------------------------------------------------------------- */

ties(
    array('Ah', 'Kd', 'Qc', 'Js', 'Th'),
    array('As', 'Kh', 'Qd', 'Jc', 'Ts'),
    'identical straights in different suits split'
);
ties(
    array('Ah', 'Kh', '7h', '4h', '2h'),
    array('As', 'Ks', '7s', '4s', '2s'),
    'identical flushes in different suits split'
);
ties(
    array('9s', '9h', 'Kd', '7c', '2s'),
    array('9c', '9d', 'Kh', '7d', '2h'),
    'identical pairs+kickers split'
);
$s = HandEvaluator::evaluate5(array('As', '2d', '3c', '4h', '5s'));
eq(0, HandEvaluator::compare($s, $s), 'compare(x, x) is 0');

/* ---------------------------------------------------------------- *
 * name() polished strings
 * ---------------------------------------------------------------- */

$nameCases = array(
    array(array('As', 'Ks', 'Qs', 'Js', 'Ts'), 'Royal Flush'),
    array(array('9h', '8h', '7h', '6h', '5h'), 'Straight Flush, Nine High'),
    array(array('Qs', 'Qh', 'Qd', 'Qc', '2s'), 'Four of a Kind, Queens'),
    array(array('Ks', 'Kh', 'Kd', '2c', '2s'), 'Full House, Kings over Twos'),
    array(array('Ah', 'Kh', '7h', '4h', '2h'), 'Flush, Ace High'),
    array(array('Th', '9c', '8d', '7s', '6h'), 'Straight, Ten High'),
    array(array('7s', '7h', '7d', 'Kc', '2s'), 'Three of a Kind, Sevens'),
    array(array('As', 'Ah', '3d', '3c', 'Ks'), 'Two Pair, Aces and Threes'),
    array(array('Js', 'Jh', '9d', '5c', '2s'), 'Pair of Jacks'),
    array(array('As', 'Kh', '9d', '5c', '2s'), 'Ace High'),
    array(array('Ah', '2h', '3h', '4h', '5h'), 'Straight Flush, Five High'),
    array(array('As', '2d', '3c', '4h', '5s'), 'Straight, Five High'),
    array(array('6s', '6h', '6d', '3c', '2s'), 'Three of a Kind, Sixes'),
    array(array('Ts', 'Th', 'Td', 'Tc', '2s'), 'Four of a Kind, Tens'),
    array(array('2c', '4d', '6h', '8s', 'Qs'), 'Queen High'),
);
foreach ($nameCases as $case) {
    list($hand, $expect) = $case;
    eq($expect, HandEvaluator::name(HandEvaluator::evaluate5($hand)), "name(): {$expect}");
}

/* ---------------------------------------------------------------- *
 * partialScore() — stud up-card showings (1..4 cards)
 * ---------------------------------------------------------------- */

function partialBeats(array $a, array $b, string $label): void
{
    $sa = HandEvaluator::partialScore($a);
    $sb = HandEvaluator::partialScore($b);
    ok(HandEvaluator::compare($sa, $sb) === 1, $label . ' (a > b)');
    ok(HandEvaluator::compare($sb, $sa) === -1, $label . ' (b < a, symmetry)');
}

// Category order: quads > trips > two pair > pair > high card.
partialBeats(array('9s', '9h', '9d', '9c'), array('As', 'Ah', 'Ad', 'Kc'), 'partial: quads beat ace trips');
partialBeats(array('5s', '5h', '5d', '2c'), array('As', 'Ah', 'Kd', 'Kc'), 'partial: trips beat aces-up two pair (4 cards)');
partialBeats(array('As', 'Ah', 'Kd', 'Kc'), array('Qs', 'Qh', 'Jd', 'Ac'), 'partial: two pair beats a pair (4 cards)');
partialBeats(array('2s', '2h', '5d'), array('As', 'Kh', 'Qd'), 'partial: deuce pair beats AKQ high (3 cards)');
partialBeats(array('2s', '2h'), array('As', 'Kh'), 'partial: pair beats high cards (2 cards)');

// Same-category tiebreaks.
partialBeats(array('9s', '9h', '2d'), array('8s', '8h', 'Ad'), 'partial: pair rank first (nines beat eights)');
partialBeats(array('9s', '9h', 'Ad'), array('9c', '9d', 'Kd'), 'partial: pair kicker decides');
partialBeats(array('Ks', 'Qh', '9d', '3c'), array('Kh', 'Qd', '8d', '7c'), 'partial: high-card kickers in order');
partialBeats(array('As', 'Ah', '3d', '3c'), array('Ad', 'Ac', '2s', '2h'), 'partial: second pair rank decides two pair');

// Straights/flushes must NOT count in partials.
partialBeats(array('2s', '2h', '5d', '9c'), array('5h', '6h', '7h', '8h'), 'partial: pair beats 4-card suited run');
partialBeats(array('3s', '3h'), array('Kh', 'Qh'), 'partial: no flush credit on suited up-cards');

// Single-card comparisons.
partialBeats(array('As'), array('Ks'), 'partial: single ace beats single king');
$pa = HandEvaluator::partialScore(array('Qd'));
$pb = HandEvaluator::partialScore(array('Qh'));
eq(0, HandEvaluator::compare($pa, $pb), 'partial: equal single ranks tie (suit ignored)');
eq(array(0, 12), $pa, 'partial: single card score shape [0, rank]');

// Shapes.
eq(array(1, 9, 14), HandEvaluator::partialScore(array('9s', '9h', 'Ad')), 'partial pair shape [1, pair, kicker]');
eq(array(3, 5, 2), HandEvaluator::partialScore(array('5s', '5h', '5d', '2c')), 'partial trips shape [3, trips, kicker]');
eq(array(4, 9), HandEvaluator::partialScore(array('9s', '9h', '9d', '9c')), 'partial quads shape [4, rank]');
eq(array(2, 14, 13), HandEvaluator::partialScore(array('As', 'Ah', 'Kd', 'Kc')), 'partial two pair shape [2, hi, lo]');

/* ---------------------------------------------------------------- *
 * Bad input handling
 * ---------------------------------------------------------------- */

throwsInvalid(function () { HandEvaluator::evaluate5(array('As', 'Ks', 'Qs', 'Js')); }, 'evaluate5 rejects 4 cards');
throwsInvalid(function () { HandEvaluator::evaluate5(array('As', 'Ks', 'Qs', 'Js', 'Ts', '9s')); }, 'evaluate5 rejects 6 cards');
throwsInvalid(function () { HandEvaluator::evaluate5(array('As', 'As', 'Qs', 'Js', 'Ts')); }, 'evaluate5 rejects duplicates');
throwsInvalid(function () { HandEvaluator::evaluate5(array('As', 'Ks', 'Qs', 'Js', 'Xx')); }, 'evaluate5 rejects bad code');
throwsInvalid(function () { HandEvaluator::evaluate5(array('As', 'Ks', 'Qs', 'Js', '10h')); }, 'evaluate5 rejects 3-char code');
throwsInvalid(function () { HandEvaluator::best(array('As', 'Ks', 'Qs', 'Js')); }, 'best rejects 4 cards');
throwsInvalid(function () { HandEvaluator::best(array('As', 'Ks', 'Qs', 'Js', 'Ts', '9s', '8s', '7s')); }, 'best rejects 8 cards');
throwsInvalid(function () { HandEvaluator::partialScore(array()); }, 'partialScore rejects 0 cards');
throwsInvalid(function () { HandEvaluator::partialScore(array('As', 'Ks', 'Qs', 'Js', 'Ts')); }, 'partialScore rejects 5 cards');
throwsInvalid(function () { HandEvaluator::partialScore(array('As', 'As')); }, 'partialScore rejects duplicates');
throwsInvalid(function () { HandEvaluator::name(array()); }, 'name rejects empty score');
throwsInvalid(function () { HandEvaluator::name(array(9, 14)); }, 'name rejects unknown category');

/* ---------------------------------------------------------------- *
 * Exhaustive sanity: evaluate5 output is well-formed for random hands
 * and best() never loses to any of its own 5-card subsets.
 * ---------------------------------------------------------------- */

mt_srand(20260703);
for ($trial = 0; $trial < 200; $trial++) {
    $deck = Cards::deck();
    // mt_rand partial Fisher-Yates: pick 7.
    for ($i = 0; $i < 7; $i++) {
        $j = mt_rand($i, 51);
        $tmp = $deck[$i];
        $deck[$i] = $deck[$j];
        $deck[$j] = $tmp;
    }
    $seven = array_slice($deck, 0, 7);
    $res = HandEvaluator::best($seven);
    // Compare against a brute-force scan of all 21 subsets.
    $bestBrute = null;
    for ($a = 0; $a < 3; $a++) {
        for ($b = $a + 1; $b < 4; $b++) {
            for ($c = $b + 1; $c < 5; $c++) {
                for ($d = $c + 1; $d < 6; $d++) {
                    for ($e = $d + 1; $e < 7; $e++) {
                        $s = HandEvaluator::evaluate5(array($seven[$a], $seven[$b], $seven[$c], $seven[$d], $seven[$e]));
                        if ($bestBrute === null || HandEvaluator::compare($s, $bestBrute) > 0) {
                            $bestBrute = $s;
                        }
                    }
                }
            }
        }
    }
    if (HandEvaluator::compare($res['score'], $bestBrute) !== 0) {
        fwrite(STDERR, 'FAIL: best() mismatch vs brute force on ' . implode(',', $seven) . "\n");
        exit(1);
    }
    $GLOBALS['passCount']++;
}

/* ---------------------------------------------------------------- *
 * Performance: 50,000 evaluate5 calls
 * ---------------------------------------------------------------- */

$samples = array();
$base = Cards::deck();
for ($i = 0; $i < 50000; $i++) {
    $d = $base;
    for ($k = 0; $k < 5; $k++) {
        $j = mt_rand($k, 51);
        $tmp = $d[$k];
        $d[$k] = $d[$j];
        $d[$j] = $tmp;
    }
    $samples[] = array($d[0], $d[1], $d[2], $d[3], $d[4]);
}

$t0 = microtime(true);
foreach ($samples as $hand) {
    HandEvaluator::evaluate5($hand);
}
$elapsed = microtime(true) - $t0;
printf("Performance: 50,000 evaluate5() calls in %.3fs (%.1fus/call)\n", $elapsed, $elapsed * 1e6 / 50000);
ok($elapsed < 2.0, sprintf('performance: 50k evaluate5 under 2s (took %.3fs)', $elapsed));

printf("PASS: all %d assertions passed.\n", $GLOBALS['passCount']);
exit(0);
