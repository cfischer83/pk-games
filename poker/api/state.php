<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * GET state.php?gameId=&since=
 * -> {changed:false, v} | {changed:true, v, state:<filtered view>, status}
 *
 * Honors Env POLL_WAIT_MS: if > 0 and nothing changed, the request is held
 * server-side (200ms re-check steps, capped at 8000ms) before answering
 * changed:false — a light long-poll that cuts request counts.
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

    $waitMs = Env::getInt('POLL_WAIT_MS', 0);
    if ($waitMs < 0) {
        $waitMs = 0;
    }
    if ($waitMs > 8000) {
        $waitMs = 8000;
    }
    if ($waitMs > 0 && session_status() === PHP_SESSION_ACTIVE) {
        // Never hold a session lock while waiting (we don't use sessions,
        // but stay safe if the host environment auto-starts one).
        session_write_close();
    }

    return svc()->gameState($gameId, $token, max(0, $since), $waitMs);
});
