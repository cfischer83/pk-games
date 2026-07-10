<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST start.php {gameId} -> {started:true}   (host; all humans ready; >=2 players)
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = (isset($in['gameId']) && is_numeric($in['gameId'])) ? (int) $in['gameId'] : 0;
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }

    return svc()->startGame($gameId, $token);
});
