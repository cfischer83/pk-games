<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST restart.php {gameId} -> {ok}
 * Host only; allowed once the game is over (phase 'game_over' / status
 * 'finished'). Rebuilds the game with the same seats/config, fresh chips.
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = (isset($in['gameId']) && is_numeric($in['gameId'])) ? (int) $in['gameId'] : 0;
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }

    return svc()->restart($gameId, $token);
});
