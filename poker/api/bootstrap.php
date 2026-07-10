<?php
declare(strict_types=1);

/**
 * Shared bootstrap for all API endpoints. See SPEC.md.
 */

error_reporting(E_ALL);
ini_set('display_errors', '0');

$LIB = dirname(__DIR__) . '/lib';
require_once $LIB . '/Env.php';
require_once $LIB . '/DB.php';
require_once $LIB . '/Cards.php';
require_once $LIB . '/HandEvaluator.php';
require_once $LIB . '/GameEngine.php';
require_once $LIB . '/Bot.php';
require_once $LIB . '/GameService.php';

class ApiError extends Exception
{
    /** @var int */
    public $httpCode;

    public function __construct(string $message, int $httpCode = 400)
    {
        parent::__construct($message);
        $this->httpCode = $httpCode;
    }
}

function db(): PDO
{
    return DB::pdo();
}

function svc(): GameService
{
    static $svc = null;
    if ($svc === null) {
        $svc = new GameService(db());
    }
    return $svc;
}

function now_ms(): int
{
    return (int) round(microtime(true) * 1000);
}

/** Parsed JSON request body (also accepts form-encoded as fallback). */
function json_input(): array
{
    static $data = null;
    if ($data === null) {
        $raw = file_get_contents('php://input');
        $data = array();
        if ($raw !== false && $raw !== '') {
            $parsed = json_decode($raw, true);
            if (is_array($parsed)) {
                $data = $parsed;
            }
        }
        if (!$data && !empty($_POST)) {
            $data = $_POST;
        }
    }
    return $data;
}

/** Player auth token from header, body, or query string. */
function require_token(): string
{
    $token = '';
    if (isset($_SERVER['HTTP_X_PLAYER_TOKEN'])) {
        $token = (string) $_SERVER['HTTP_X_PLAYER_TOKEN'];
    }
    if ($token === '') {
        $in = json_input();
        if (isset($in['token'])) {
            $token = (string) $in['token'];
        }
    }
    if ($token === '' && isset($_GET['token'])) {
        $token = (string) $_GET['token'];
    }
    $token = trim($token);
    if (!preg_match('/^[a-f0-9]{32}$/', $token)) {
        throw new ApiError('Missing or invalid player token.', 401);
    }
    return $token;
}

function json_ok(array $payload): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    $payload = array_merge(array('ok' => true), $payload);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function json_err(string $msg, int $code = 400): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(array('ok' => false, 'error' => $msg), JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Run an endpoint handler with uniform error handling.
 * Handler returns a payload array for json_ok().
 */
function api_run(callable $fn): void
{
    try {
        $payload = $fn();
        json_ok(is_array($payload) ? $payload : array());
    } catch (ApiError $e) {
        json_err($e->getMessage(), $e->httpCode);
    } catch (InvalidActionException $e) {
        json_err($e->getMessage(), 409);
    } catch (Throwable $e) {
        error_log('[poker] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
        $msg = Env::getInt('DEBUG', 0) === 1
            ? ($e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine())
            : 'Server error. Please try again.';
        json_err($msg, 500);
    }
}
