<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST ready.php {gameId, ready} -> {lobby}
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = (isset($in['gameId']) && is_numeric($in['gameId'])) ? (int) $in['gameId'] : 0;
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }

    $ready = false;
    if (isset($in['ready'])) {
        $raw = $in['ready'];
        if (is_bool($raw)) {
            $ready = $raw;
        } elseif (is_int($raw) || is_float($raw)) {
            $ready = ((int) $raw) !== 0;
        } elseif (is_string($raw)) {
            $ready = in_array(strtolower(trim($raw)), array('1', 'true', 'yes', 'on'), true);
        }
    }

    return svc()->setReady($gameId, $token, $ready);
});
