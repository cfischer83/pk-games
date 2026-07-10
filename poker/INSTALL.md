# PK Poker — Installation

Multiplayer poker (Texas Hold'em, 5-Card Draw, 5-Card Stud) for 2–8 players — humans, bots, or any mix.
Plain PHP + MySQL + vanilla JS. No build step, no Composer, no websockets (works on ordinary shared hosting).

## Requirements

- PHP 7.4 or newer (8.x recommended) with the `pdo_mysql` extension (standard everywhere)
- MySQL 5.7+ / MariaDB 10.2+
- Apache with `.htaccess` support (`AllowOverride All`), or equivalent rules on nginx (see below)
- HTTPS recommended in production (tokens travel in requests)

## Install on a web host

1. **Upload** the entire `poker/` folder to your web root (e.g. `public_html/poker/`).
2. **Create a database** (or reuse one) and a MySQL user with rights on it.
3. **Create the tables**: import `schema.sql` into that database — via phpMyAdmin (Import tab) or CLI:
   ```
   mysql -u YOUR_USER -p YOUR_DB < schema.sql
   ```
4. **Configure**: copy `.env.example` to `.env` in the `poker/` folder and fill in:
   ```
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=your_db
   DB_USER=your_user
   DB_PASS=your_password
   POLL_WAIT_MS=0
   DEBUG=0
   ```
5. **Verify protection**: open `https://yoursite.com/poker/.env` in a browser — it must return
   403/404 (the included `.htaccess` denies it). If it downloads instead, your host ignores
   `.htaccess` — fix that before going live.
6. Open `https://yoursite.com/poker/` and play.

## Local (MAMP) setup — already done on this machine

- URL: http://pkgames.localhost/poker/
- DB: `poker` on 127.0.0.1:3306, user/pass `root`/`root` (in `.env`)
- Tables created from `schema.sql`

## Polling performance tuning (no websockets)

Clients poll a lightweight endpoint about once per second during a hand. The "nothing changed"
response is a single indexed SELECT and a ~40-byte JSON body, so even several tables of players
is a trivial load.

Optional: set `POLL_WAIT_MS=3000` in `.env` to enable *micro long-polling* — the server holds a
"no change" response up to 3 seconds, re-checking every 200 ms. This cuts request count roughly
3× and makes updates feel faster. It keeps a PHP worker occupied per waiting client, so:

- Shared hosting with few players → fine, try `3000`.
- Constrained PHP-FPM worker pools or many concurrent players → leave at `0`.

## nginx equivalent of the .htaccess rules

```
location ~ /poker/\.env { deny all; }
location ~ ^/poker/(lib|test)/ { deny all; }
location ~ ^/poker/.*\.(md|sql)$ { deny all; }
```

## Housekeeping (optional)

Finished/abandoned games accumulate in the `games` table (each row is a few KB). If you ever care,
prune periodically:

```sql
DELETE FROM games WHERE updated_at < NOW() - INTERVAL 7 DAY;
```

(Player rows cascade automatically.)

## Troubleshooting

- **"Server error" on every call** → check `.env` DB credentials; set `DEBUG=1` temporarily to see
  the real message in API responses (set back to `0` after).
- **Game feels slow to update** → try `POLL_WAIT_MS=3000`; also confirm your host isn't caching
  API responses (the app sends `Cache-Control: no-store`).
- **Joining fails with 404 on api/...** → the `poker/api/` folder didn't upload, or a rewrite rule
  upstream is interfering.
