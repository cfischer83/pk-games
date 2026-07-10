-- Poker game schema. Run against the `poker` database:
--   mysql -u USER -p poker < schema.sql

CREATE TABLE IF NOT EXISTS games (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code CHAR(6) NOT NULL,
  variant VARCHAR(10) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'waiting',
  is_public TINYINT(1) NOT NULL DEFAULT 0,
  config TEXT NOT NULL,
  state MEDIUMTEXT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  next_tick_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_code (code),
  KEY idx_public (is_public, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS players (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id INT UNSIGNED NOT NULL,
  seat TINYINT NOT NULL,
  name VARCHAR(24) NOT NULL,
  token CHAR(32) NULL,
  is_bot TINYINT(1) NOT NULL DEFAULT 0,
  bot_style VARCHAR(16) NULL,
  avatar VARCHAR(8) NOT NULL DEFAULT '',
  is_host TINYINT(1) NOT NULL DEFAULT 0,
  is_ready TINYINT(1) NOT NULL DEFAULT 0,
  last_seen_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_seat (game_id, seat),
  KEY idx_token (token),
  KEY idx_game (game_id),
  CONSTRAINT fk_players_game FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
