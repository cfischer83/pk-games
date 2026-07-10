<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST join.php {code, name} -> {gameId, code, token, seat, lobby}
 * 409 if full or already started; name is deduped server-side.
 */
api_run(function () {
    $in = json_input();
    $code = (isset($in['code']) && is_scalar($in['code'])) ? (string) $in['code'] : '';
    $name = (isset($in['name']) && is_scalar($in['name'])) ? (string) $in['name'] : '';
    return svc()->joinGame($code, $name);
});
