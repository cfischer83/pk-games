<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST remove_seat.php {gameId, seat} -> {lobby}   (host removes bot / kicks)
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = (isset($in['gameId']) && is_numeric($in['gameId'])) ? (int) $in['gameId'] : 0;
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }
    $seat = (isset($in['seat']) && is_numeric($in['seat'])) ? (int) $in['seat'] : -1;

    return svc()->removeSeat($gameId, $token, $seat);
});
