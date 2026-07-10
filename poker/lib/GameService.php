<?php
declare(strict_types=1);

/**
 * GameService — ALL database access for game flow (see SPEC.md).
 *
 * Concurrency model:
 *  - Every mutation runs inside a transaction that first takes a
 *    SELECT ... FOR UPDATE lock on the games row, serializing writers.
 *  - The poll fast-path (gameState) does a cheap unlocked read of
 *    (version, status, next_tick_at) and only takes the lock when the
 *    version differs from the client's `since` or server work is due.
 *  - `version` is bumped on EVERY visible change (lobby or game).
 *  - `next_tick_at` mirrors GameEngine::nextTickAt(). MySQL DATETIME is
 *    second-granular, so sub-second-away ticks are floored to "now" to
 *    remain due.
 *
 * Throws ApiError (mapped to 4xx JSON) for expected failures and lets
 * InvalidActionException from the engine bubble up (mapped to 409).
 */
class GameService
{
    const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I
    const CODE_LENGTH = 6;
    const SIT_OUT_AFTER_S = 90;    // idle humans get sittingOut=true
    const LAST_SEEN_THROTTLE_S = 10;
    const LOG_CAP = 60;
    const CHAT_MAX_CHARS = 200;
    const MAX_WAIT_MS = 8000;      // hard cap for server-side poll hold

    /** @var PDO */
    private $pdo;

    /** @var string[] fallback avatars for humans, picked by seat */
    private static $humanAvatars = array('🙂', '😎', '🤠', '🧐', '😄', '🤓', '🙃', '😇');

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    // ------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------

    /**
     * Create a game + host player (+ optional bots).
     * Returns {gameId, code, token, seat, v, lobby}.
     */
    public function createGame(array $opts, string $name): array
    {
        $name = $this->cleanName($name);

        $variant = 'holdem';
        if (array_key_exists('variant', $opts) && $opts['variant'] !== null && $opts['variant'] !== '') {
            if (!is_string($opts['variant'])) {
                throw new ApiError('Unknown game variant.', 400);
            }
            $variant = strtolower(trim($opts['variant']));
        }
        if (!in_array($variant, array('holdem', 'draw', 'stud'), true)) {
            throw new ApiError('Unknown game variant.', 400);
        }

        $maxPlayers = $this->optInt($opts, 'maxPlayers', 8, 2, 8, 'Max players');
        $startingChips = $this->optInt($opts, 'startingChips', 2000, 100, 1000000, 'Starting chips');
        $smallBlind = $this->optInt($opts, 'smallBlind', 10, 2, max(2, intdiv($startingChips, 2)), 'Small blind');
        $ante = 0;
        if ($variant === 'stud') {
            $ante = $this->optInt($opts, 'ante', $smallBlind, 1, $startingChips, 'Ante');
        }
        $turnTimeLimit = $this->optInt($opts, 'turnTimeLimit', 45, 0, 300, 'Turn time limit');
        if ($turnTimeLimit !== 0 && $turnTimeLimit < 10) {
            throw new ApiError('Turn time limit must be 0 (off) or at least 10 seconds.', 400);
        }
        $botCount = $this->optInt($opts, 'botCount', 0, 0, 7, 'Bot count');
        if ($botCount > $maxPlayers - 1) {
            throw new ApiError('Too many bots for the table size.', 400);
        }
        $isPublic = $this->optBool($opts, 'isPublic', false);

        $avatarOpt = '';
        if (isset($opts['avatar']) && is_string($opts['avatar'])) {
            $avatarOpt = $opts['avatar'];
        }
        $avatar = $this->cleanAvatar($avatarOpt, 0);

        $config = array(
            'variant' => $variant,
            'maxPlayers' => $maxPlayers,
            'startingChips' => $startingChips,
            'smallBlind' => $smallBlind,
            'ante' => $ante,
            'turnTimeLimit' => $turnTimeLimit,
            'botCount' => $botCount,
            'isPublic' => $isPublic,
        );

        $token = bin2hex(random_bytes(16));

        return $this->tx(function () use ($config, $variant, $isPublic, $botCount, $name, $avatar, $token) {
            $now = $this->sqlNow();
            $gameId = 0;
            $code = '';
            for ($attempt = 0; $attempt < 12; $attempt++) {
                $try = $this->randomCode();
                try {
                    $st = $this->pdo->prepare(
                        "INSERT INTO games (code, variant, status, is_public, config, state, version, next_tick_at, created_at, updated_at)
                         VALUES (?, ?, 'waiting', ?, ?, NULL, 1, NULL, ?, ?)"
                    );
                    $st->execute(array($try, $variant, $isPublic ? 1 : 0, $this->encodeJson($config), $now, $now));
                    $gameId = (int) $this->pdo->lastInsertId();
                    $code = $try;
                    break;
                } catch (PDOException $e) {
                    if ((string) $e->getCode() === '23000') {
                        continue; // join-code collision — try another
                    }
                    throw $e;
                }
            }
            if ($gameId === 0) {
                throw new RuntimeException('Could not allocate a unique game code.');
            }

            // Host sits at seat 0 and is implicitly ready.
            $this->insertPlayer($gameId, 0, $name, $token, false, null, $avatar, true, true, $now);

            $usedNames = array(strtolower($name));
            $seat = 1;
            for ($i = 0; $i < $botCount; $i++) {
                $persona = $this->pickPersona($i, $usedNames);
                $this->insertPlayer($gameId, $seat, $persona['name'], null, true, $persona['style'], $persona['avatar'], false, true, $now);
                $usedNames[] = strtolower($persona['name']);
                $seat++;
            }

            $game = $this->fetchGame($gameId);
            return array(
                'gameId' => $gameId,
                'code' => $code,
                'token' => $token,
                'seat' => 0,
                'v' => (int) $game['version'],
                'lobby' => $this->lobbyPayload($game, $token),
            );
        });
    }

    /**
     * Join a waiting game by code. Returns {gameId, code, token, seat, v, lobby}.
     */
    public function joinGame(string $code, string $name): array
    {
        $name = $this->cleanName($name);
        $code = strtoupper(trim($code));
        if (!preg_match('/^[A-Z0-9]{6}$/', $code)) {
            throw new ApiError('That join code does not look right.', 400);
        }
        $token = bin2hex(random_bytes(16));

        return $this->tx(function () use ($code, $name, $token) {
            $st = $this->pdo->prepare('SELECT * FROM games WHERE code = ? FOR UPDATE');
            $st->execute(array($code));
            $game = $st->fetch();
            if (!$game) {
                throw new ApiError('Game not found. Double-check the code.', 404);
            }
            if ((string) $game['status'] !== 'waiting') {
                throw new ApiError('This game has already started.', 409);
            }
            $gameId = (int) $game['id'];
            $config = $this->decodeConfig($game);
            $maxPlayers = isset($config['maxPlayers']) ? (int) $config['maxPlayers'] : 8;

            $players = $this->fetchPlayers($gameId);
            if (count($players) >= $maxPlayers) {
                throw new ApiError('This game is full.', 409);
            }
            $usedNames = array();
            $takenSeats = array();
            foreach ($players as $p) {
                $usedNames[] = strtolower((string) $p['name']);
                $takenSeats[(int) $p['seat']] = true;
            }
            $name = $this->dedupeName($name, $usedNames);

            $seat = -1;
            for ($s = 0; $s < $maxPlayers; $s++) {
                if (empty($takenSeats[$s])) {
                    $seat = $s;
                    break;
                }
            }
            if ($seat < 0) {
                throw new ApiError('This game is full.', 409);
            }

            $now = $this->sqlNow();
            $this->insertPlayer($gameId, $seat, $name, $token, false, null, $this->cleanAvatar('', $seat), false, false, $now);
            $v = $this->bumpVersion($game);

            return array(
                'gameId' => $gameId,
                'code' => (string) $game['code'],
                'token' => $token,
                'seat' => $seat,
                'v' => $v,
                'lobby' => $this->lobbyPayload($game, $token),
            );
        });
    }

    /**
     * Lobby poll. Returns {changed:false, v} or {changed:true, v, lobby}.
     */
    public function lobbyState(int $gameId, string $token, int $since): array
    {
        if ($since < 0) {
            $since = 0;
        }
        $player = $this->authPlayer($gameId, $token);
        $this->touchLastSeen($player);

        $game = $this->fetchGame($gameId);
        $v = (int) $game['version'];
        if ($v === $since) {
            return array('changed' => false, 'v' => $v);
        }
        return array('changed' => true, 'v' => $v, 'lobby' => $this->lobbyPayload($game, $token));
    }

    /** Toggle the caller's ready flag (lobby only). Returns {v, lobby}. */
    public function setReady(int $gameId, string $token, bool $ready): array
    {
        return $this->tx(function () use ($gameId, $token, $ready) {
            $game = $this->lockGame($gameId);
            if ((string) $game['status'] !== 'waiting') {
                throw new ApiError('The game has already started.', 409);
            }
            $player = $this->authPlayer($gameId, $token);
            $this->touchLastSeen($player);
            $st = $this->pdo->prepare('UPDATE players SET is_ready = ? WHERE id = ?');
            $st->execute(array($ready ? 1 : 0, (int) $player['id']));
            $v = $this->bumpVersion($game);
            return array('v' => $v, 'lobby' => $this->lobbyPayload($game, $token));
        });
    }

    /** Host adds a bot to the lobby. Returns {v, lobby}. */
    public function addBot(int $gameId, string $token): array
    {
        return $this->tx(function () use ($gameId, $token) {
            $game = $this->lockGame($gameId);
            if ((string) $game['status'] !== 'waiting') {
                throw new ApiError('Bots can only be added before the game starts.', 409);
            }
            $player = $this->authPlayer($gameId, $token);
            if ((int) $player['is_host'] !== 1) {
                throw new ApiError('Only the host can add bots.', 403);
            }
            $this->touchLastSeen($player);

            $config = $this->decodeConfig($game);
            $maxPlayers = isset($config['maxPlayers']) ? (int) $config['maxPlayers'] : 8;
            $players = $this->fetchPlayers($gameId);
            if (count($players) >= $maxPlayers) {
                throw new ApiError('The table is full.', 409);
            }
            $usedNames = array();
            $takenSeats = array();
            $botCount = 0;
            foreach ($players as $p) {
                $usedNames[] = strtolower((string) $p['name']);
                $takenSeats[(int) $p['seat']] = true;
                if ((int) $p['is_bot'] === 1) {
                    $botCount++;
                }
            }
            $seat = -1;
            for ($s = 0; $s < $maxPlayers; $s++) {
                if (empty($takenSeats[$s])) {
                    $seat = $s;
                    break;
                }
            }
            if ($seat < 0) {
                throw new ApiError('The table is full.', 409);
            }
            $persona = $this->pickPersona($botCount, $usedNames);
            $this->insertPlayer($gameId, $seat, $persona['name'], null, true, $persona['style'], $persona['avatar'], false, true, $this->sqlNow());
            $v = $this->bumpVersion($game);
            return array('v' => $v, 'lobby' => $this->lobbyPayload($game, $token));
        });
    }

    /** Host removes a bot / kicks a player from the lobby. Returns {v, lobby}. */
    public function removeSeat(int $gameId, string $token, int $seat): array
    {
        if ($seat < 0 || $seat > 7) {
            throw new ApiError('Invalid seat.', 400);
        }
        return $this->tx(function () use ($gameId, $token, $seat) {
            $game = $this->lockGame($gameId);
            if ((string) $game['status'] !== 'waiting') {
                throw new ApiError('Seats can only be changed before the game starts.', 409);
            }
            $player = $this->authPlayer($gameId, $token);
            if ((int) $player['is_host'] !== 1) {
                throw new ApiError('Only the host can remove players.', 403);
            }
            $this->touchLastSeen($player);

            $st = $this->pdo->prepare('SELECT * FROM players WHERE game_id = ? AND seat = ?');
            $st->execute(array($gameId, $seat));
            $target = $st->fetch();
            if (!$target) {
                throw new ApiError('No player at that seat.', 404);
            }
            if ((int) $target['id'] === (int) $player['id']) {
                throw new ApiError('Use Leave to give up your own seat.', 400);
            }
            $st = $this->pdo->prepare('DELETE FROM players WHERE id = ?');
            $st->execute(array((int) $target['id']));
            $v = $this->bumpVersion($game);
            return array('v' => $v, 'lobby' => $this->lobbyPayload($game, $token));
        });
    }

    /**
     * Leave the game.
     * - waiting: seat row is deleted; host transfers; empty-of-humans games are deleted.
     * - playing: row stays (chips stay in play); marked sittingOut + is_ready=0;
     *   host transfers; if no humans remain the game is finished.
     * - finished: marked gone; the game is deleted once the last human leaves.
     */
    public function leave(int $gameId, string $token): array
    {
        return $this->tx(function () use ($gameId, $token) {
            $game = $this->lockGame($gameId);
            $player = $this->authPlayer($gameId, $token);
            $status = (string) $game['status'];
            $nowMs = $this->nowMs();

            if ($status === 'waiting') {
                $st = $this->pdo->prepare('DELETE FROM players WHERE id = ?');
                $st->execute(array((int) $player['id']));
                $remaining = $this->fetchPlayers($gameId);
                $humans = array();
                foreach ($remaining as $p) {
                    if ((int) $p['is_bot'] === 0) {
                        $humans[] = $p;
                    }
                }
                if (count($humans) === 0) {
                    $st = $this->pdo->prepare('DELETE FROM games WHERE id = ?');
                    $st->execute(array($gameId));
                    return array('left' => true);
                }
                if ((int) $player['is_host'] === 1) {
                    // Transfer host to the lowest-seat remaining human (auto-ready).
                    $st = $this->pdo->prepare('UPDATE players SET is_host = 1, is_ready = 1 WHERE id = ?');
                    $st->execute(array((int) $humans[0]['id']));
                }
                $this->bumpVersion($game);
                return array('left' => true);
            }

            // playing or finished: keep the seat row (chips stay in play).
            $st = $this->pdo->prepare('UPDATE players SET is_ready = 0, is_host = 0 WHERE id = ?');
            $st->execute(array((int) $player['id']));

            if ((int) $player['is_host'] === 1) {
                $st = $this->pdo->prepare(
                    'SELECT id FROM players WHERE game_id = ? AND is_bot = 0 AND is_ready = 1 ORDER BY seat ASC LIMIT 1'
                );
                $st->execute(array($gameId));
                $heir = $st->fetch();
                if ($heir) {
                    $st = $this->pdo->prepare('UPDATE players SET is_host = 1 WHERE id = ?');
                    $st->execute(array((int) $heir['id']));
                }
            }

            $st = $this->pdo->prepare(
                'SELECT COUNT(*) AS n FROM players WHERE game_id = ? AND is_bot = 0 AND is_ready = 1'
            );
            $st->execute(array($gameId));
            $row = $st->fetch();
            $activeHumans = $row ? (int) $row['n'] : 0;

            if ($status === 'finished' && $activeHumans === 0) {
                // Last human left a finished game — clean it up entirely.
                $st = $this->pdo->prepare('DELETE FROM games WHERE id = ?');
                $st->execute(array($gameId));
                return array('left' => true);
            }

            $state = $this->decodeState($game);
            $newStatus = $status;
            if (is_array($state)) {
                $seatKey = (string) ((int) $player['seat']);
                if (isset($state['players'][$seatKey]) && is_array($state['players'][$seatKey])) {
                    $state['players'][$seatKey]['sittingOut'] = true;
                }
                $state = $this->appendLog($state, array(
                    't' => 'info',
                    'seat' => (int) $player['seat'],
                    'msg' => (string) $player['name'] . ' left the game',
                    'ms' => $nowMs,
                ));
                if ($status === 'playing') {
                    $config = $this->decodeConfig($game);
                    $ticked = GameEngine::tick($state, $config, $nowMs);
                    $state = $ticked[0];
                    if (isset($state['phase']) && $state['phase'] === 'game_over') {
                        $newStatus = 'finished';
                    }
                }
            }
            if ($status === 'playing' && $activeHumans === 0) {
                // All humans gone from a live (bot) game — nothing left to play for.
                $newStatus = 'finished';
            }
            if (is_array($state)) {
                $this->saveGame($game, $state, $newStatus, $nowMs);
            } else {
                if ($newStatus !== $status) {
                    $st = $this->pdo->prepare('UPDATE games SET status = ? WHERE id = ?');
                    $st->execute(array($newStatus, $gameId));
                }
                $this->bumpVersion($game);
            }
            return array('left' => true);
        });
    }

    /** Host starts the game: >=2 players and every human ready. */
    public function startGame(int $gameId, string $token): array
    {
        return $this->tx(function () use ($gameId, $token) {
            $game = $this->lockGame($gameId);
            $player = $this->authPlayer($gameId, $token);
            if ((int) $player['is_host'] !== 1) {
                throw new ApiError('Only the host can start the game.', 403);
            }
            if ((string) $game['status'] === 'playing') {
                return array('started' => true); // double-tap safe
            }
            if ((string) $game['status'] !== 'waiting') {
                throw new ApiError('This game is already over.', 409);
            }
            $this->touchLastSeen($player);

            $players = $this->fetchPlayers($gameId);
            if (count($players) < 2) {
                throw new ApiError('You need at least 2 players to start.', 409);
            }
            foreach ($players as $p) {
                if ((int) $p['is_bot'] === 0 && (int) $p['is_ready'] !== 1) {
                    throw new ApiError('All players must be ready.', 409);
                }
            }

            $config = $this->decodeConfig($game);
            $nowMs = $this->nowMs();
            $state = GameEngine::initGame($this->enginePlayers($players), $config, $nowMs);
            $this->saveGame($game, $state, 'playing', $nowMs);
            return array('started' => true);
        });
    }

    /**
     * Game poll. Fast path avoids the row lock entirely; the slow path
     * locks, resumes/marks sitting-out players, runs the engine tick and
     * persists any change (version bump + next_tick_at refresh).
     *
     * $waitMs > 0 holds the request server-side (200ms re-check steps)
     * until something changes or the budget is spent.
     */
    public function gameState(int $gameId, string $token, int $since, int $waitMs = 0): array
    {
        if ($since < 0) {
            $since = 0;
        }
        if ($waitMs < 0) {
            $waitMs = 0;
        }
        if ($waitMs > self::MAX_WAIT_MS) {
            $waitMs = self::MAX_WAIT_MS;
        }

        $player = $this->authPlayer($gameId, $token);
        $this->touchLastSeen($player);

        $deadline = $this->nowMs() + $waitMs;
        $check = $this->pdo->prepare('SELECT version, status, next_tick_at FROM games WHERE id = ?');

        while (true) {
            $nowMs = $this->nowMs();
            $check->execute(array($gameId));
            $row = $check->fetch();
            if (!$row) {
                throw new ApiError('Game not found.', 404);
            }
            $version = (int) $row['version'];
            $due = $this->isDue($row['next_tick_at'], $nowMs);

            if ($version !== $since || $due) {
                $res = $this->gameStateLocked($gameId, $token, $since);
                if (!empty($res['changed'])) {
                    return $res;
                }
                $version = (int) $res['v'];
            }
            if ($this->nowMs() >= $deadline || connection_aborted()) {
                return array('changed' => false, 'v' => $version);
            }
            usleep(200000);
        }
    }

    /** Apply a player action, then tick, and return the fresh filtered view. */
    public function action(int $gameId, string $token, string $action, array $params): array
    {
        $action = strtolower(trim($action));
        if (!in_array($action, array('fold', 'check', 'call', 'bet', 'raise', 'draw'), true)) {
            throw new ApiError('Unknown action.', 400);
        }

        $clean = array();
        if (array_key_exists('amount', $params) && $params['amount'] !== null && $params['amount'] !== '') {
            $raw = $params['amount'];
            if (is_bool($raw) || !is_numeric($raw) || (float) $raw !== (float) (int) $raw || (int) $raw < 0) {
                throw new ApiError('Invalid amount.', 400);
            }
            $clean['amount'] = (int) $raw;
        }
        if (($action === 'bet' || $action === 'raise') && !isset($clean['amount'])) {
            throw new ApiError('An amount is required to bet or raise.', 400);
        }
        if (array_key_exists('discards', $params) && $params['discards'] !== null) {
            if (!is_array($params['discards'])) {
                throw new ApiError('Invalid discards.', 400);
            }
            $discards = array();
            foreach ($params['discards'] as $card) {
                if (!is_string($card) || !preg_match('/^[2-9TJQKA][shdc]$/', $card)) {
                    throw new ApiError('Invalid discard card.', 400);
                }
                $discards[] = $card;
            }
            if (count($discards) > 5) {
                throw new ApiError('You can discard at most 5 cards.', 400);
            }
            if (count(array_unique($discards)) !== count($discards)) {
                throw new ApiError('Duplicate discard card.', 400);
            }
            $clean['discards'] = $discards;
        }
        if ($action === 'draw' && !isset($clean['discards'])) {
            $clean['discards'] = array();
        }

        return $this->tx(function () use ($gameId, $token, $action, $clean) {
            $game = $this->lockGame($gameId);
            $player = $this->authPlayer($gameId, $token);
            $this->touchLastSeen($player);
            if ((string) $game['status'] !== 'playing') {
                throw new ApiError('The game is not in progress.', 409);
            }
            $state = $this->decodeState($game);
            if (!is_array($state)) {
                throw new RuntimeException('Game ' . $gameId . ' is playing but has no state.');
            }
            $config = $this->decodeConfig($game);
            $seat = (int) $player['seat'];
            $seatKey = (string) $seat;
            $nowMs = $this->nowMs();

            // Acting proves presence — clear an idle sit-out (unless they left).
            if ((int) $player['is_ready'] === 1
                && isset($state['players'][$seatKey])
                && !empty($state['players'][$seatKey]['sittingOut'])) {
                $state['players'][$seatKey]['sittingOut'] = false;
            }

            // May throw InvalidActionException -> tx rolls back -> 409 JSON.
            $state = GameEngine::applyAction($state, $config, $seat, $action, $clean, $nowMs);

            // Run due server work immediately so the response already
            // reflects queued bot replies / street advances.
            $ticked = GameEngine::tick($state, $config, $nowMs);
            $state = $ticked[0];

            $newStatus = (isset($state['phase']) && $state['phase'] === 'game_over') ? 'finished' : 'playing';
            $version = $this->saveGame($game, $state, $newStatus, $nowMs);

            return array(
                'v' => $version,
                'status' => $newStatus,
                'state' => GameEngine::viewFor($state, $config, $seat),
            );
        });
    }

    /** Append a chat line to state.log (game must have started). */
    public function chat(int $gameId, string $token, string $message): array
    {
        $msg = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $message);
        if ($msg === null) {
            throw new ApiError('Invalid message.', 400);
        }
        $msg = trim($msg);
        if ($msg === '') {
            throw new ApiError('Say something first.', 400);
        }
        if ($this->charLen($msg) > self::CHAT_MAX_CHARS) {
            $msg = rtrim($this->charCut($msg, self::CHAT_MAX_CHARS));
        }

        return $this->tx(function () use ($gameId, $token, $msg) {
            $game = $this->lockGame($gameId);
            $player = $this->authPlayer($gameId, $token);
            $this->touchLastSeen($player);
            $state = $this->decodeState($game);
            if ((string) $game['status'] === 'waiting' || !is_array($state)) {
                throw new ApiError('Chat opens once the game starts.', 409);
            }
            $nowMs = $this->nowMs();
            $state['chatSeq'] = (isset($state['chatSeq']) ? (int) $state['chatSeq'] : 0) + 1;
            $state = $this->appendLog($state, array(
                't' => 'chat',
                'seat' => (int) $player['seat'],
                'name' => (string) $player['name'],
                'msg' => $msg,
                'ms' => $nowMs,
            ));
            $this->saveGame($game, $state, (string) $game['status'], $nowMs);
            return array('sent' => true);
        });
    }

    /** Host restarts after game over: same seats/config, fresh chips. */
    public function restart(int $gameId, string $token): array
    {
        return $this->tx(function () use ($gameId, $token) {
            $game = $this->lockGame($gameId);
            $player = $this->authPlayer($gameId, $token);
            if ((int) $player['is_host'] !== 1) {
                throw new ApiError('Only the host can restart the game.', 403);
            }
            $status = (string) $game['status'];
            $state = $this->decodeState($game);
            $phase = (is_array($state) && isset($state['phase'])) ? (string) $state['phase'] : '';
            if (!($status === 'finished' || ($status === 'playing' && $phase === 'game_over'))) {
                throw new ApiError('You can only restart once the game is over.', 409);
            }
            $this->touchLastSeen($player);

            // The restarting host is present by definition.
            $st = $this->pdo->prepare('UPDATE players SET is_ready = 1 WHERE id = ?');
            $st->execute(array((int) $player['id']));
            // Drop humans who left during play (their rows were kept so
            // their chips stayed on the table for that game).
            $st = $this->pdo->prepare('DELETE FROM players WHERE game_id = ? AND is_bot = 0 AND is_ready = 0');
            $st->execute(array($gameId));

            $players = $this->fetchPlayers($gameId);
            if (count($players) < 2) {
                throw new ApiError('Not enough players to restart.', 409);
            }
            $config = $this->decodeConfig($game);
            $nowMs = $this->nowMs();
            $newState = GameEngine::initGame($this->enginePlayers($players), $config, $nowMs);
            $this->saveGame($game, $newState, 'playing', $nowMs);
            return array('restarted' => true);
        });
    }

    /** Joinable public games: waiting status, not full. */
    public function publicGames(): array
    {
        $st = $this->pdo->prepare(
            "SELECT g.id, g.code, g.variant, g.config,
                    (SELECT COUNT(*) FROM players p WHERE p.game_id = g.id) AS player_count,
                    (SELECT p2.name FROM players p2 WHERE p2.game_id = g.id AND p2.is_host = 1
                     ORDER BY p2.seat ASC LIMIT 1) AS host_name
             FROM games g
             WHERE g.is_public = 1 AND g.status = 'waiting'
             ORDER BY g.id DESC
             LIMIT 50"
        );
        $st->execute();
        $rows = $st->fetchAll();

        $games = array();
        foreach ($rows as $r) {
            $config = json_decode((string) $r['config'], true);
            $maxPlayers = (is_array($config) && isset($config['maxPlayers'])) ? (int) $config['maxPlayers'] : 8;
            $count = (int) $r['player_count'];
            if ($count >= $maxPlayers) {
                continue; // full
            }
            $games[] = array(
                'code' => (string) $r['code'],
                'variant' => (string) $r['variant'],
                'players' => $count,
                'maxPlayers' => $maxPlayers,
                'name' => $r['host_name'] !== null ? (string) $r['host_name'] : '',
            );
        }
        return array('games' => $games);
    }

    // ------------------------------------------------------------------
    // Locked poll path
    // ------------------------------------------------------------------

    /**
     * Slow poll path: lock the games row, apply presence changes and the
     * engine tick, persist, and answer relative to $since.
     */
    private function gameStateLocked(int $gameId, string $token, int $since): array
    {
        return $this->tx(function () use ($gameId, $token, $since) {
            $game = $this->lockGame($gameId);
            $player = $this->authPlayer($gameId, $token); // fresh row inside the lock
            $version = (int) $game['version'];
            $status = (string) $game['status'];
            $state = $this->decodeState($game);

            if ($status === 'waiting' || !is_array($state)) {
                if ($version === $since) {
                    return array('changed' => false, 'v' => $version);
                }
                return array('changed' => true, 'v' => $version, 'status' => $status, 'state' => null);
            }

            $config = $this->decodeConfig($game);
            $nowMs = $this->nowMs();
            $dirty = false;
            $seat = (int) $player['seat'];
            $seatKey = (string) $seat;

            if ($status === 'playing') {
                // Polling proves presence: auto-resume the caller if they
                // were idle-marked (is_ready=0 means they left for good).
                if ((int) $player['is_ready'] === 1
                    && isset($state['players'][$seatKey])
                    && is_array($state['players'][$seatKey])
                    && !empty($state['players'][$seatKey]['sittingOut'])) {
                    $state['players'][$seatKey]['sittingOut'] = false;
                    $state = $this->appendLog($state, array(
                        't' => 'info',
                        'seat' => $seat,
                        'msg' => (string) $player['name'] . ' is back',
                        'ms' => $nowMs,
                    ));
                    $dirty = true;
                }

                $idle = $this->markIdleHumans($gameId, $state, $seat, $nowMs);
                $state = $idle[0];
                $dirty = $dirty || $idle[1];

                $ticked = GameEngine::tick($state, $config, $nowMs);
                $state = $ticked[0];
                $dirty = $dirty || !empty($ticked[1]);
            }

            $newStatus = $status;
            if ($status === 'playing' && isset($state['phase']) && $state['phase'] === 'game_over') {
                $newStatus = 'finished';
            }

            if ($dirty || $newStatus !== $status) {
                $version = $this->saveGame($game, $state, $newStatus, $nowMs);
            } else {
                // Nothing visible changed; keep next_tick_at honest so the
                // fast path stays cheap (no version bump).
                $this->refreshNextTick($game, $state, $nowMs);
            }

            if ($version === $since) {
                return array('changed' => false, 'v' => $version);
            }
            return array(
                'changed' => true,
                'v' => $version,
                'status' => $newStatus,
                'state' => GameEngine::viewFor($state, $config, $seat),
            );
        });
    }

    /**
     * Mark humans idle for >90s as sittingOut (tick auto-folds them).
     * Returns [state, changed].
     */
    private function markIdleHumans(int $gameId, array $state, int $callerSeat, int $nowMs): array
    {
        $changed = false;
        $st = $this->pdo->prepare('SELECT seat, name, is_bot, is_ready, last_seen_at FROM players WHERE game_id = ?');
        $st->execute(array($gameId));
        $rows = $st->fetchAll();
        $cutoff = time() - self::SIT_OUT_AFTER_S;

        foreach ($rows as $r) {
            if ((int) $r['is_bot'] === 1 || (int) $r['is_ready'] !== 1) {
                continue;
            }
            $seat = (int) $r['seat'];
            if ($seat === $callerSeat) {
                continue; // the caller is polling right now
            }
            $sk = (string) $seat;
            if (!isset($state['players'][$sk]) || !is_array($state['players'][$sk])) {
                continue;
            }
            if (!empty($state['players'][$sk]['sittingOut']) || !empty($state['players'][$sk]['out'])) {
                continue;
            }
            $last = $r['last_seen_at'] !== null ? strtotime((string) $r['last_seen_at']) : false;
            if ($last !== false && $last > $cutoff) {
                continue;
            }
            $state['players'][$sk]['sittingOut'] = true;
            $state = $this->appendLog($state, array(
                't' => 'info',
                'seat' => $seat,
                'msg' => (string) $r['name'] . ' is sitting out',
                'ms' => $nowMs,
            ));
            $changed = true;
        }
        return array($state, $changed);
    }

    // ------------------------------------------------------------------
    // Persistence helpers
    // ------------------------------------------------------------------

    /** Run $fn inside a transaction; rollback + rethrow on failure. Retries once on deadlock. */
    private function tx(callable $fn)
    {
        for ($attempt = 0; ; $attempt++) {
            $this->pdo->beginTransaction();
            try {
                $result = $fn();
                $this->pdo->commit();
                return $result;
            } catch (Throwable $e) {
                if ($this->pdo->inTransaction()) {
                    $this->pdo->rollBack();
                }
                $isDeadlock = ($e instanceof PDOException)
                    && isset($e->errorInfo[1])
                    && (int) $e->errorInfo[1] === 1213;
                if ($isDeadlock && $attempt === 0) {
                    usleep(50000);
                    continue;
                }
                throw $e;
            }
        }
    }

    /** SELECT ... FOR UPDATE on the games row (serializes all mutations). */
    private function lockGame(int $gameId): array
    {
        $st = $this->pdo->prepare('SELECT * FROM games WHERE id = ? FOR UPDATE');
        $st->execute(array($gameId));
        $game = $st->fetch();
        if (!$game) {
            throw new ApiError('Game not found.', 404);
        }
        return $game;
    }

    private function fetchGame(int $gameId): array
    {
        $st = $this->pdo->prepare('SELECT * FROM games WHERE id = ?');
        $st->execute(array($gameId));
        $game = $st->fetch();
        if (!$game) {
            throw new ApiError('Game not found.', 404);
        }
        return $game;
    }

    private function fetchPlayers(int $gameId): array
    {
        $st = $this->pdo->prepare('SELECT * FROM players WHERE game_id = ? ORDER BY seat ASC');
        $st->execute(array($gameId));
        return $st->fetchAll();
    }

    /** Find the calling player by token (humans only; bots have no token). */
    private function authPlayer(int $gameId, string $token): array
    {
        $st = $this->pdo->prepare('SELECT * FROM players WHERE game_id = ? AND token = ? AND is_bot = 0 LIMIT 1');
        $st->execute(array($gameId, $token));
        $player = $st->fetch();
        if (!$player || !is_string($player['token']) || !hash_equals($player['token'], $token)) {
            throw new ApiError('You are not in this game.', 403);
        }
        return $player;
    }

    /** Throttled presence write (max ~1 per 10s per player). */
    private function touchLastSeen(array $player): void
    {
        $last = 0;
        if (isset($player['last_seen_at']) && $player['last_seen_at'] !== null) {
            $t = strtotime((string) $player['last_seen_at']);
            if ($t !== false) {
                $last = $t;
            }
        }
        if (time() - $last < self::LAST_SEEN_THROTTLE_S) {
            return;
        }
        $st = $this->pdo->prepare('UPDATE players SET last_seen_at = ? WHERE id = ?');
        $st->execute(array($this->sqlNow(), (int) $player['id']));
    }

    /** Version-bump only (lobby mutations). Caller must hold the row lock. */
    private function bumpVersion(array $game): int
    {
        $v = (int) $game['version'] + 1;
        $st = $this->pdo->prepare('UPDATE games SET version = ?, updated_at = ? WHERE id = ?');
        $st->execute(array($v, $this->sqlNow(), (int) $game['id']));
        return $v;
    }

    /**
     * Persist state + status, bump version, refresh next_tick_at. Caller
     * must hold the row lock. Returns the new version.
     */
    private function saveGame(array $game, array $state, string $status, int $nowMs): int
    {
        $v = (int) $game['version'] + 1;
        $tickSql = $this->computeNextTickSql((int) $game['id'], $state, $status, $nowMs);
        $st = $this->pdo->prepare(
            'UPDATE games SET state = ?, status = ?, version = ?, next_tick_at = ?, updated_at = ? WHERE id = ?'
        );
        $st->execute(array(
            $this->encodeJson($state),
            $status,
            $v,
            $tickSql,
            $this->sqlNow(),
            (int) $game['id'],
        ));
        return $v;
    }

    /** Sync next_tick_at without a version bump (no visible change). */
    private function refreshNextTick(array $game, array $state, int $nowMs): void
    {
        $tickSql = $this->computeNextTickSql((int) $game['id'], $state, (string) $game['status'], $nowMs);
        $current = $game['next_tick_at'] !== null ? (string) $game['next_tick_at'] : null;
        if ($tickSql === $current) {
            return;
        }
        $st = $this->pdo->prepare('UPDATE games SET next_tick_at = ? WHERE id = ?');
        $st->execute(array($tickSql, (int) $game['id']));
    }

    /**
     * next_tick_at = min(engine work, presence horizon).
     *
     * The presence horizon is the earliest moment an active human crosses
     * the 90s idle threshold. Folding it into next_tick_at keeps the poll
     * fast path a single games-row SELECT while guaranteeing idle players
     * get marked sittingOut even when no engine timer is pending (e.g.
     * turnTimeLimit=0 games would otherwise stall forever).
     */
    private function computeNextTickSql(int $gameId, array $state, string $status, int $nowMs): ?string
    {
        if ($status !== 'playing') {
            return null;
        }
        $candidates = array();
        $ms = GameEngine::nextTickAt($state);
        if ($ms !== null) {
            $candidates[] = (int) $ms;
        }
        $st = $this->pdo->prepare(
            'SELECT seat, last_seen_at FROM players WHERE game_id = ? AND is_bot = 0 AND is_ready = 1'
        );
        $st->execute(array($gameId));
        foreach ($st->fetchAll() as $r) {
            $sk = (string) ((int) $r['seat']);
            if (!isset($state['players'][$sk]) || !is_array($state['players'][$sk])) {
                continue;
            }
            if (!empty($state['players'][$sk]['sittingOut']) || !empty($state['players'][$sk]['out'])) {
                continue; // already marked — no work pending for them
            }
            $last = $r['last_seen_at'] !== null ? strtotime((string) $r['last_seen_at']) : false;
            if ($last === false) {
                $last = intdiv($nowMs, 1000) - self::SIT_OUT_AFTER_S; // unknown -> due now
            }
            $candidates[] = ($last + self::SIT_OUT_AFTER_S) * 1000;
        }
        if (count($candidates) === 0) {
            return null;
        }
        return $this->msToSql(min($candidates), $nowMs);
    }

    /**
     * unix-ms -> DATETIME string. MySQL DATETIME is second-granular: a tick
     * due within the current second is floored to "now" so it reads as due.
     */
    private function msToSql(int $ms, int $nowMs): string
    {
        $sec = intdiv($ms, 1000);
        $nowSec = intdiv($nowMs, 1000);
        if ($ms - $nowMs < 1000 && $sec > $nowSec) {
            $sec = $nowSec;
        }
        return date('Y-m-d H:i:s', $sec);
    }

    /** Is a stored next_tick_at due? (string compare, PHP clock on both sides) */
    private function isDue($nextTickAt, int $nowMs): bool
    {
        if ($nextTickAt === null || $nextTickAt === '') {
            return false;
        }
        return (string) $nextTickAt <= date('Y-m-d H:i:s', intdiv($nowMs, 1000));
    }

    // ------------------------------------------------------------------
    // Payload builders
    // ------------------------------------------------------------------

    /** Lobby object per SPEC (players, hostSeat, yourSeat, config...). */
    private function lobbyPayload(array $game, ?string $token): array
    {
        $st = $this->pdo->prepare(
            'SELECT seat, name, token, is_bot, avatar, is_host, is_ready FROM players WHERE game_id = ? ORDER BY seat ASC'
        );
        $st->execute(array((int) $game['id']));
        $rows = $st->fetchAll();

        $players = array();
        $hostSeat = null;
        $yourSeat = null;
        foreach ($rows as $r) {
            $seat = (int) $r['seat'];
            if ((int) $r['is_host'] === 1) {
                $hostSeat = $seat;
            }
            if ($token !== null && is_string($r['token']) && $r['token'] !== '' && hash_equals($r['token'], $token)) {
                $yourSeat = $seat;
            }
            $players[] = array(
                'seat' => $seat,
                'name' => (string) $r['name'],
                'isBot' => ((int) $r['is_bot'] === 1),
                'avatar' => (string) $r['avatar'],
                'isHost' => ((int) $r['is_host'] === 1),
                'isReady' => ((int) $r['is_ready'] === 1),
            );
        }
        $config = json_decode((string) $game['config'], true);
        return array(
            'gameId' => (int) $game['id'],
            'code' => (string) $game['code'],
            'variant' => (string) $game['variant'],
            'status' => (string) $game['status'],
            'config' => is_array($config) ? $config : array(),
            'hostSeat' => $hostSeat,
            'yourSeat' => $yourSeat,
            'players' => $players,
        );
    }

    /** players rows -> GameEngine::initGame() input (seat => info). */
    private function enginePlayers(array $rows): array
    {
        $out = array();
        foreach ($rows as $p) {
            $out[(int) $p['seat']] = array(
                'name' => (string) $p['name'],
                'isBot' => ((int) $p['is_bot'] === 1),
                'botStyle' => $p['bot_style'] !== null ? (string) $p['bot_style'] : null,
                'avatar' => (string) $p['avatar'],
            );
        }
        return $out;
    }

    private function insertPlayer(
        int $gameId,
        int $seat,
        string $name,
        ?string $token,
        bool $isBot,
        ?string $botStyle,
        string $avatar,
        bool $isHost,
        bool $isReady,
        string $nowSql
    ): void {
        $st = $this->pdo->prepare(
            'INSERT INTO players (game_id, seat, name, token, is_bot, bot_style, avatar, is_host, is_ready, last_seen_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $st->execute(array(
            $gameId,
            $seat,
            $name,
            $token,
            $isBot ? 1 : 0,
            $botStyle,
            $avatar,
            $isHost ? 1 : 0,
            $isReady ? 1 : 0,
            $isBot ? null : $nowSql,
            $nowSql,
        ));
    }

    /** Append a log entry, capped at LOG_CAP entries. */
    private function appendLog(array $state, array $entry): array
    {
        if (!isset($state['log']) || !is_array($state['log'])) {
            $state['log'] = array();
        }
        $state['log'][] = $entry;
        if (count($state['log']) > self::LOG_CAP) {
            $state['log'] = array_slice($state['log'], -self::LOG_CAP);
        }
        return $state;
    }

    // ------------------------------------------------------------------
    // Input validation / small utilities
    // ------------------------------------------------------------------

    private function optInt(array $opts, string $key, int $default, int $min, int $max, string $label): int
    {
        if (!array_key_exists($key, $opts) || $opts[$key] === null || $opts[$key] === '') {
            $v = $default;
        } else {
            $raw = $opts[$key];
            if (is_bool($raw) || !is_numeric($raw)) {
                throw new ApiError($label . ' must be a number.', 400);
            }
            if ((float) $raw !== (float) (int) $raw) {
                throw new ApiError($label . ' must be a whole number.', 400);
            }
            $v = (int) $raw;
        }
        if ($v < $min || $v > $max) {
            throw new ApiError($label . ' must be between ' . $min . ' and ' . $max . '.', 400);
        }
        return $v;
    }

    private function optBool(array $opts, string $key, bool $default): bool
    {
        if (!array_key_exists($key, $opts) || $opts[$key] === null || $opts[$key] === '') {
            return $default;
        }
        $v = $opts[$key];
        if (is_bool($v)) {
            return $v;
        }
        if (is_int($v) || is_float($v)) {
            return ((int) $v) !== 0;
        }
        if (is_string($v)) {
            return in_array(strtolower(trim($v)), array('1', 'true', 'yes', 'on'), true);
        }
        return $default;
    }

    /** Trim/collapse whitespace, strip control chars, enforce 1..24 chars. */
    private function cleanName(string $name): string
    {
        $name = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $name);
        if ($name === null) {
            throw new ApiError('Invalid name.', 400);
        }
        $name = preg_replace('/\s+/u', ' ', $name);
        $name = trim((string) $name);
        if ($name === '') {
            throw new ApiError('Please enter a name.', 400);
        }
        if ($this->charLen($name) > 24) {
            $name = rtrim($this->charCut($name, 24));
        }
        return $name;
    }

    /** Sanitized avatar (<=8 chars) with a per-seat default. */
    private function cleanAvatar(string $avatar, int $seat): string
    {
        $avatar = preg_replace('/[\x00-\x1F\x7F\s]+/u', '', $avatar);
        if ($avatar === null) {
            $avatar = '';
        }
        if ($avatar !== '' && $this->charLen($avatar) > 8) {
            $avatar = $this->charCut($avatar, 8);
        }
        if ($avatar === '') {
            $avatar = self::$humanAvatars[$seat % count(self::$humanAvatars)];
        }
        return $avatar;
    }

    /** A bot identity from Bot::persona() whose name is not already used. */
    private function pickPersona(int $startIndex, array $usedLowerNames): array
    {
        $fallback = null;
        for ($i = $startIndex; $i < $startIndex + 32; $i++) {
            $p = Bot::persona($i);
            $persona = array(
                'name' => isset($p['name']) && is_string($p['name']) ? rtrim($this->charCut(trim($p['name']), 24)) : '',
                'style' => isset($p['style']) && is_string($p['style']) ? $p['style'] : 'balanced',
                'avatar' => isset($p['avatar']) && is_string($p['avatar']) ? $this->charCut($p['avatar'], 8) : '🤖',
            );
            if ($persona['name'] === '') {
                $persona['name'] = 'Bot ' . ($i + 1);
            }
            if ($fallback === null) {
                $fallback = $persona;
            }
            if (!in_array(strtolower($persona['name']), $usedLowerNames, true)) {
                return $persona;
            }
        }
        $fallback['name'] = $this->dedupeName($fallback['name'], $usedLowerNames);
        return $fallback;
    }

    /** Make a name unique among $usedLowerNames by suffixing " 2", " 3", ... */
    private function dedupeName(string $name, array $usedLowerNames): string
    {
        if (!in_array(strtolower($name), $usedLowerNames, true)) {
            return $name;
        }
        for ($n = 2; $n <= 99; $n++) {
            $suffix = ' ' . $n;
            $base = rtrim($this->charCut($name, 24 - strlen($suffix)));
            $candidate = $base . $suffix;
            if (!in_array(strtolower($candidate), $usedLowerNames, true)) {
                return $candidate;
            }
        }
        return rtrim($this->charCut($name, 19)) . ' ' . mt_rand(1000, 9999);
    }

    private function randomCode(): string
    {
        $chars = self::CODE_CHARS;
        $max = strlen($chars) - 1;
        $code = '';
        for ($i = 0; $i < self::CODE_LENGTH; $i++) {
            $code .= $chars[random_int(0, $max)];
        }
        return $code;
    }

    private function decodeConfig(array $game): array
    {
        $config = json_decode((string) $game['config'], true);
        if (!is_array($config)) {
            throw new RuntimeException('Corrupt config for game ' . $game['id'] . '.');
        }
        return $config;
    }

    /** @return array|null */
    private function decodeState(array $game)
    {
        if (!isset($game['state']) || $game['state'] === null || $game['state'] === '') {
            return null;
        }
        $state = json_decode((string) $game['state'], true);
        return is_array($state) ? $state : null;
    }

    private function encodeJson(array $data): string
    {
        $json = json_encode($data, JSON_UNESCAPED_UNICODE);
        if ($json === false) {
            throw new RuntimeException('Failed to encode JSON: ' . json_last_error_msg());
        }
        return $json;
    }

    /** Unicode-aware char count (no mbstring dependency). */
    private function charLen(string $s): int
    {
        $n = preg_match_all('/./su', $s);
        return $n === false ? strlen($s) : (int) $n;
    }

    /** Unicode-aware prefix cut. */
    private function charCut(string $s, int $max): string
    {
        if ($max <= 0) {
            return '';
        }
        if (preg_match('/^.{0,' . $max . '}/su', $s, $m) === 1) {
            return $m[0];
        }
        return substr($s, 0, $max);
    }

    private function sqlNow(): string
    {
        return date('Y-m-d H:i:s');
    }

    private function nowMs(): int
    {
        if (function_exists('now_ms')) {
            return now_ms();
        }
        return (int) round(microtime(true) * 1000);
    }
}
