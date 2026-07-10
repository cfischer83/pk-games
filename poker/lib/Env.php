<?php
declare(strict_types=1);

/**
 * Minimal .env loader. Reads KEY=VALUE lines, ignores blanks and # comments.
 */
class Env
{
    /** @var array<string,string>|null */
    private static $vars = null;

    public static function load(string $path): void
    {
        self::$vars = array();
        if (!is_readable($path)) {
            return;
        }
        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            return;
        }
        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#') {
                continue;
            }
            $eq = strpos($line, '=');
            if ($eq === false) {
                continue;
            }
            $key = trim(substr($line, 0, $eq));
            $val = trim(substr($line, $eq + 1));
            // Strip optional surrounding quotes
            if (strlen($val) >= 2 && ($val[0] === '"' || $val[0] === "'") && substr($val, -1) === $val[0]) {
                $val = substr($val, 1, -1);
            }
            self::$vars[$key] = $val;
        }
    }

    public static function get(string $key, string $default = ''): string
    {
        if (self::$vars === null) {
            self::load(dirname(__DIR__) . '/.env');
        }
        if (isset(self::$vars[$key])) {
            return self::$vars[$key];
        }
        $sys = getenv($key);
        return $sys !== false ? $sys : $default;
    }

    public static function getInt(string $key, int $default = 0): int
    {
        $v = self::get($key, (string)$default);
        return is_numeric($v) ? (int)$v : $default;
    }
}
