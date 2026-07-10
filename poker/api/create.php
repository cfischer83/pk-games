<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * POST create.php {name, variant, maxPlayers, startingChips, smallBlind,
 *                  ante?, turnTimeLimit, botCount, isPublic}
 * -> {gameId, code, token, seat, lobby}
 */
api_run(function () {
    $in = json_input();
    $name = (isset($in['name']) && is_scalar($in['name'])) ? (string) $in['name'] : '';
    return svc()->createGame($in, $name);
});
