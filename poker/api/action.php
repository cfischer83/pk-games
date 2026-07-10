<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST action.php {gameId, action, amount?, discards?} -> {v, state}
 * The response includes the fresh filtered view AFTER the action and the
 * follow-up engine tick, saving the client a poll round trip.
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = (isset($in['gameId']) && is_numeric($in['gameId'])) ? (int) $in['gameId'] : 0;
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }
    $action = (isset($in['action']) && is_string($in['action'])) ? $in['action'] : '';

    $params = array();
    if (array_key_exists('amount', $in)) {
        $params['amount'] = $in['amount'];
    }
    if (array_key_exists('discards', $in)) {
        $params['discards'] = $in['discards'];
    }

    return svc()->action($gameId, $token, $action, $params);
});
