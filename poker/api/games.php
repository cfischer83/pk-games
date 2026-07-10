<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

/**
 * GET games.php -> {games:[{code, variant, players, maxPlayers, name}]}
 * Public games still waiting for players (full games excluded). No auth.
 */
api_run(function () {
    return svc()->publicGames();
});
