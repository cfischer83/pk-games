<?php
declare(strict_types=1);

/**
 * Integration simulation: full bots-only games through GameEngine + Bot,
 * exactly the way GameService drives them (tick loop), asserting invariants:
 *   - chip conservation at every step (chips + totalInvested constant)
 *   - no negative stacks
 *   - every game reaches game_over
 *   - viewFor never leaks another player's hole cards or the deck
 * Usage: php test/simulate.php [gamesPerVariant=3]
 */

require_once __DIR__ . '/../lib/Cards.php';
require_once __DIR__ . '/../lib/HandEvaluator.php';
require_once __DIR__ . '/../lib/GameEngine.php';
require_once __DIR__ . '/../lib/Bot.php';

error_reporting(E_ALL);
ini_set('display_errors', '1');

$gamesPerVariant = isset($argv[1]) ? max(1, (int)$argv[1]) : 3;
$fails = 0;
$checks = 0;

function check(bool $cond, string $msg): void
{
    global $fails, $checks;
    $checks++;
    if (!$cond) {
        $fails++;
        echo "FAIL: {$msg}\n";
    }
}

/**
 * Engine accounting convention: mid-hand, invested chips live in
 * totalInvested; at hand_over/game_over pots have been paid into chips and
 * totalInvested is kept (stale) only for the netChips display.
 */
function totalChips(array $state): int
{
    $atHandEnd = in_array($state['phase'], array('hand_over', 'game_over'), true);
    $sum = 0;
    foreach ($state['players'] as $p) {
        $sum += $p['chips'] + ($atHandEnd ? 0 : $p['totalInvested']);
    }
    return $sum;
}

foreach (array('holdem', 'draw', 'stud') as $variant) {
    for ($g = 0; $g < $gamesPerVariant; $g++) {
        mt_srand(1000 + $g * 7 + crc32($variant) % 97);
        $numPlayers = 2 + ($g % 7); // 2..8
        $config = array(
            'variant' => $variant,
            'maxPlayers' => $numPlayers,
            'startingChips' => 2000,
            'smallBlind' => 10,
            'ante' => $variant === 'stud' ? 10 : 0,
            'turnTimeLimit' => 0,
            'botCount' => $numPlayers,
            'isPublic' => false,
        );
        $players = array();
        for ($s = 0; $s < $numPlayers; $s++) {
            $persona = Bot::persona($s);
            $players[$s] = array(
                'name' => $persona['name'],
                'isBot' => true,
                'botStyle' => $persona['style'],
                'avatar' => $persona['avatar'],
            );
        }

        $nowMs = 1750000000000;
        $state = GameEngine::initGame($players, $config, $nowMs);
        $expected = $numPlayers * 2000;
        check(totalChips($state) === $expected, "$variant#$g initial chips");

        $iterations = 0;
        $maxIterations = 40000;
        $handsSeen = array();
        while ($state['phase'] !== 'game_over' && $iterations < $maxIterations) {
            $iterations++;
            $next = GameEngine::nextTickAt($state);
            // Jump time to whenever the engine next wants to act
            $nowMs = $next !== null ? max($nowMs + 1, $next) : $nowMs + 1000;
            $res = GameEngine::tick($state, $config, $nowMs);
            $state = $res[0];

            check(totalChips($state) === $expected, "$variant#$g chip conservation (iter $iterations, hand {$state['handNumber']})");
            foreach ($state['players'] as $seat => $p) {
                check($p['chips'] >= 0, "$variant#$g non-negative stack seat $seat");
            }
            $handsSeen[$state['handNumber']] = true;

            if ($state['phase'] === 'hand_over' && !empty($state['results']['netChips'])) {
                $netSum = array_sum($state['results']['netChips']);
                check($netSum === 0, "$variant#$g netChips sums to $netSum (hand {$state['handNumber']})");
            }

            // Info-leak audit on a random viewer each iteration
            $viewerSeat = array_rand($state['players']);
            $view = GameEngine::viewFor($state, $config, (int)$viewerSeat);
            check(!isset($view['deck']) && !isset($view['muck']), "$variant#$g view leaks deck/muck");
            foreach ($view['players'] as $seat => $vp) {
                if ((int)$seat !== (int)$viewerSeat && !empty($vp['cards']) && empty($vp['revealed'])) {
                    check(false, "$variant#$g view leaks seat $seat hole cards to seat $viewerSeat");
                }
            }
        }
        check($state['phase'] === 'game_over', "$variant#$g reached game_over (iters=$iterations, hands=" . count($handsSeen) . ")");
        echo sprintf("  %s game %d: %d hands, %d ticks, winner stack ok\n", $variant, $g + 1, count($handsSeen), $iterations);
    }
}

echo $fails === 0
    ? "SIMULATION PASS: {$checks} checks across " . (3 * $gamesPerVariant) . " full games.\n"
    : "SIMULATION FAIL: {$fails} of {$checks} checks failed.\n";
exit($fails === 0 ? 0 : 1);
