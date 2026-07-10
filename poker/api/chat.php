<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST chat.php {gameId, message} -> {ok}
 * Message is trimmed and capped at 200 chars; appended to state.log
 * as {"t":"chat","seat":N,"name":...,"msg":...} (log capped at 60 entries).
 */
api_run(function () {
    $token = require_token();
    $in = json_input();

    $gameId = (isset($in['gameId']) && is_numeric($in['gameId'])) ? (int) $in['gameId'] : 0;
    if ($gameId <= 0) {
        throw new ApiError('Missing gameId.', 400);
    }
    $message = (isset($in['message']) && is_scalar($in['message'])) ? (string) $in['message'] : '';

    return svc()->chat($gameId, $token, $message);
});
