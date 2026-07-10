<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * GET lobby.php?gameId=&since= -> {changed:false, v} | {changed:true, v, lobby}
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = 0;
    if (isset($_GET['gameId']) && is_numeric($_GET['gameId'])) {
        $gameId = (int) $_GET['gameId'];
    } elseif (isset($in['gameId']) && is_numeric($in['gameId'])) {
        $gameId = (int) $in['gameId'];
    }
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }

    $since = 0;
    if (isset($_GET['since']) && is_numeric($_GET['since'])) {
        $since = (int) $_GET['since'];
    } elseif (isset($in['since']) && is_numeric($in['since'])) {
        $since = (int) $in['since'];
    }

    return svc()->lobbyState($gameId, $token, max(0, $since));
});
