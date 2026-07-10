# Poker Game — Architecture Spec (v1)

Multiplayer poker (Texas Hold'em, 5-Card Draw, 5-Card Stud) for up to 8 players (humans + bots).
PHP backend (7.4+ compatible syntax — NO match expressions, enums, promoted constructors, named args,
readonly props), MySQL storage, polling-based sync (no websockets). Vanilla JS frontend, no build step,
no external CDNs. All money values are integer chips.

Local: MAMP, http://pkgames.localhost/poker/ , docroot /Users/cory/Sites/pk-games, app in /poker.
PHP CLI for tests: /Applications/MAMP/bin/php/php8.3.28/bin/php

## File ownership (each build agent writes ONLY its own files)

- Agent CARDS:  lib/Cards.php, lib/HandEvaluator.php, test/evaluator_test.php
- Agent ENGINE: lib/GameEngine.php, test/engine_test.php
- Agent BOT:    lib/Bot.php
- Agent API:    lib/GameService.php, api/*.php endpoints (bootstrap.php already exists)
- Agent VISUAL: css/style.css, js/cards.js, js/anim.js, js/sound.js
- Agent APP:    js/api.js, js/main.js, js/lobby.js, js/game.js, js/ui.js
- Already written (do not modify): SPEC.md, .env, .env.example, .htaccess, schema.sql,
  lib/Env.php, lib/DB.php, api/bootstrap.php, index.php

## Card codes

A card is a 2-char string: rank + suit. Ranks: `2 3 4 5 6 7 8 9 T J Q K A`. Suits: `s h d c`.
Examples: `"As"`, `"Td"`, `"2c"`. A deck is an array of 52 such strings.

---

## Database (schema.sql — already applied)

```sql
CREATE TABLE games (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code CHAR(6) NOT NULL,                       -- join code, uppercase letters/digits, no 0/O/1/I
  variant VARCHAR(10) NOT NULL,                -- 'holdem' | 'draw' | 'stud'
  status VARCHAR(10) NOT NULL DEFAULT 'waiting', -- 'waiting' | 'playing' | 'finished'
  is_public TINYINT(1) NOT NULL DEFAULT 0,
  config TEXT NOT NULL,                        -- JSON, see Config
  state MEDIUMTEXT NULL,                       -- JSON game state (null until started)
  version INT UNSIGNED NOT NULL DEFAULT 1,     -- bumped on EVERY change (lobby or game)
  next_tick_at DATETIME NULL,                  -- earliest time server work is due (bot act, runout, timer). NULL = none
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_code (code)
) ENGINE=InnoDB;

CREATE TABLE players (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  game_id INT UNSIGNED NOT NULL,
  seat TINYINT NOT NULL,                       -- 0..7
  name VARCHAR(24) NOT NULL,
  token CHAR(32) NULL,                         -- secret auth token; NULL for bots
  is_bot TINYINT(1) NOT NULL DEFAULT 0,
  bot_style VARCHAR(16) NULL,                  -- 'tight'|'loose'|'aggro'|'calling'|'balanced'
  avatar VARCHAR(8) NOT NULL DEFAULT '',       -- emoji
  is_host TINYINT(1) NOT NULL DEFAULT 0,
  is_ready TINYINT(1) NOT NULL DEFAULT 0,
  last_seen_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_seat (game_id, seat),
  KEY idx_token (token),
  KEY idx_game (game_id)
) ENGINE=InnoDB;
```

## Config JSON (games.config)

```json
{
  "variant": "holdem",          // 'holdem' | 'draw' | 'stud'
  "maxPlayers": 8,              // 2..8
  "startingChips": 2000,
  "smallBlind": 10,             // holdem+draw. bigBlind = 2*smallBlind. Also 'minBet' unit for stud.
  "ante": 10,                   // stud only (0 for others). Bring-in = smallBlind.
  "turnTimeLimit": 45,          // seconds; 0 = no limit. Auto check/fold on expiry (humans only)
  "botCount": 3,
  "isPublic": false
}
```
Derived: bigBlind = smallBlind*2; minimum bet/raise unit = bigBlind (holdem/draw) or smallBlind*2 (stud).
Betting is NO-LIMIT for all variants.

---

## Game state JSON (games.state) — SERVER-SIDE canonical form

Written/read only by GameEngine + GameService. All timestamps are integer unix ms.

```json
{
  "handNumber": 1,
  "phase": "acting",         // 'acting' | 'drawing' | 'runout' | 'showdown' | 'hand_over' | 'game_over'
  "street": 0,               // integer index into the variant's street list (see Variants)
  "dealerSeat": 2,
  "actionSeat": 4,           // seat to act; null unless phase is 'acting' or 'drawing'
  "actionDeadline": 0,       // unix ms when current human actor is auto-folded; 0 = none
  "deck": ["7h","2c", ...],  // remaining undealt cards (NEVER sent to clients)
  "muck": [],                // discarded/folded cards (for draw-variant reshuffle)
  "board": [],               // holdem community cards
  "currentBet": 20,          // highest betThisStreet this street
  "minRaise": 20,            // size of last full bet/raise this street (min increment)
  "lastAggressorSeat": null, // seat of last full bet/raise (or null)
  "pots": [],                // built at showdown: [{"amount":300,"eligible":[0,2],"winners":[...]}]
  "players": {
    "0": {
      "name": "Cory", "isBot": false, "botStyle": null, "avatar": "🙂",
      "chips": 1980,
      "betThisStreet": 20,     // chips committed on current street
      "totalInvested": 20,     // chips committed this hand (all streets) — used for side pots
      "folded": false,
      "allIn": false,
      "out": false,            // busted from the game (chips == 0 at hand start)
      "sittingOut": false,     // human left/disconnected: auto check/fold
      "cards": ["As","Kd"],    // hole (face-down) cards
      "upCards": [],           // stud face-up cards (public)
      "hasDrawn": false,       // draw variant: completed draw this hand
      "drawCount": null,       // how many cards drawn (public info after drawing)
      "actedThisRound": false, // has acted since last FULL raise on this street
      "canRaise": true,        // false if facing a short all-in after already acting
      "lastAction": null,      // 'fold'|'check'|'call'|'bet'|'raise'|'allin'|'blind'|'ante'|'bringin'|'draw' (UI display)
      "revealed": false        // cards shown at showdown
    }
  },
  "results": null,           // set at showdown/hand_over, see Results
  "autoAdvanceAt": 0,        // unix ms: when tick() should advance (runout reveal, next hand). 0 = none
  "log": [],                 // last 60 events: {"t":"deal"|"action"|"street"|"win"|"chat"|"info","msg":"...","seat":3,"ms":0}
  "chatSeq": 0
}
```

### Results object (when a hand ends)

```json
{
  "reason": "showdown" | "folds",      // folds = everyone else folded (no reveal)
  "pots": [ {"amount": 600, "eligible": [0,3], "winners": [3], "share": 600} ],
  "hands": { "3": {"cards":["As","Ad","Kh","Kd","2c"], "rankName": "Two Pair, Aces and Kings", "best5": ["As","Ad","Kh","Kd","2c"]} },
  "netChips": { "0": -300, "3": 580 }  // per-seat delta for the hand (for UI)
}
```
`hands` contains ONLY seats that revealed (showdown participants). On 'folds' wins, no hands are revealed.

---

## Variants — street/flow definitions (implemented inside GameEngine)

Street lists (state.street indexes into these):

- holdem: `["preflop","flop","turn","river"]`
  - Hand start: post SB (left of dealer) and BB; heads-up: dealer posts SB. Deal 2 hole cards each.
  - Preflop first actor: left of BB (heads-up: dealer/SB). Postflop: left of dealer (heads-up: non-dealer).
  - Streets deal 3/1/1 board cards. BB may check option preflop if unraised.
- draw: `["predraw","postdraw"]`
  - Blinds like holdem. Deal 5 hole cards each. Bet (first actor left of BB on predraw; BB has check option).
  - Then phase 'drawing': in seat order starting left of dealer, each non-folded player discards 0..5
    cards, receives replacements. If deck is exhausted, reshuffle `muck` into deck (excluding cards in play).
  - Then postdraw betting round, first actor left of dealer. Then showdown.
- stud: `["second","third","fourth","fifth"]`
  - Hand start: every player posts ante. Deal 1 down + 1 up card each.
  - Street "second": the player with the LOWEST up card posts the bring-in, a forced bet equal to
    smallBlind (tie-break: suit order clubs<diamonds<hearts<spades on the rank; lowest suit brings in).
    That posting sets currentBet=smallBlind, minRaise=bigBlind-ish: minRaise = smallBlind*2... use
    minRaise = config.smallBlind*2 (the game's bet unit). Action continues left of bring-in.
  - Streets third/fourth/fifth: deal 1 up card to each non-folded player, then a betting round
    starting with the BEST SHOWING up-card hand (partial-hand comparison; ties → lowest seat number
    starting from dealer+1 clockwise). currentBet starts 0 (checking allowed).
  - After "fifth" betting: showdown. Hands are exactly the 5 cards (1 down + 4 up).

Showdown reveal rule: last aggressor on the final street shows first (or first actor if checked
around); other non-folded players reveal in clockwise order (auto-reveal all — no manual muck option;
keep it simple, mark all non-folded showdown players revealed=true).

---

## Betting engine rules (no-limit; GameEngine)

- Actions: `fold`, `check` (only if betThisStreet == currentBet), `call` (match currentBet, capped by
  stack → allIn), `bet` (currentBet==0; amount >= betUnit, or all-in for less), `raise` (raise TO
  amount; amount >= currentBet + minRaise, or all-in for less).
  API 'amount' semantics: for `bet` and `raise`, amount = TOTAL betThisStreet the player is setting
  (raise-to), not the increment.
- A full raise (increment >= minRaise) resets all other players' `actedThisRound=false`, sets
  `canRaise=true` for all, updates minRaise=increment, lastAggressorSeat.
- A short all-in raise (increment < minRaise): players who already acted may call/fold but NOT
  re-raise (`canRaise=false` for those with actedThisRound==true at that moment).
- Betting round ends when every non-folded, non-all-in player has actedThisRound==true and
  betThisStreet==currentBet — or when <=1 non-folded player remains (instant win, phase='hand_over',
  results.reason='folds').
- When a street ends: chips stay in players' totalInvested (betThisStreet resets to 0). Pots (with
  side pots) are computed at hand end from totalInvested + folded flags.
- If all remaining players are all-in (or all but one, and that one has matched), set phase='runout':
  tick() reveals remaining streets one at a time with autoAdvanceAt delays of 1500ms each, then showdown.
  During runout, all-in players' hole cards are revealed (revealed=true) as in real poker.
- Side pots: layer by distinct totalInvested of all-in players. Folded players' chips are in the pots
  but folded players are never eligible. Odd chips on split pots go to earliest eligible seat clockwise
  from dealer+1.
- Hand end: phase='hand_over', results set, autoAdvanceAt = now + 6000ms (bots-only: 3500ms). tick()
  then starts next hand: dealer button moves to next seat with chips, players with 0 chips get out=true.
  If only one player has chips: phase='game_over' (no autoAdvance; host may restart).

## PHP class contracts

### lib/Cards.php
```php
class Cards {
  public static function deck(): array;                 // 52 codes, unshuffled
  public static function shuffled(): array;             // shuffled deck (random_int-based Fisher-Yates)
  public static function rank(string $card): int;       // 2..14 (A=14)
  public static function suit(string $card): string;    // 's','h','d','c'
  public static function suitOrder(string $card): int;  // c=0,d=1,h=2,s=3 (stud bring-in tiebreak)
}
```

### lib/HandEvaluator.php
```php
class HandEvaluator {
  // Evaluate exactly 5 cards. Returns comparable score array: [category, tiebreak...]
  // category: 8=straight flush,7=quads,6=full house,5=flush,4=straight,3=trips,2=two pair,1=pair,0=high card
  // Compare with HandEvaluator::compare(). Wheel (A-2-3-4-5) handled (5-high straight).
  public static function evaluate5(array $cards): array;
  // Best 5-card hand from 5..7 cards. Returns ['score'=>array,'cards'=>array 5 codes,'name'=>string]
  public static function best(array $cards): array;
  // -1/0/1 comparison of two score arrays
  public static function compare(array $a, array $b): int;
  // Human name, e.g. "Full House, Kings over Twos", "Pair of Aces", "Ace-High Straight"
  public static function name(array $score): string;
  // Partial-hand comparison for stud up-cards (1..4 cards): pairs/trips/quads/two-pair then high cards.
  // Returns comparable array; higher = better showing. (No straights/flushes counted in partials.)
  public static function partialScore(array $cards): array;
}
```

### lib/GameEngine.php  (pure functions: state in → state out; NO database access)
```php
class InvalidActionException extends Exception {}
class GameEngine {
  // Build initial state and start hand #1. $players: seat => ['name','isBot','botStyle','avatar']
  public static function initGame(array $players, array $config, int $nowMs): array;
  public static function startHand(array $state, array $config, int $nowMs): array;
  // $params: ['amount'=>int] for bet/raise; ['discards'=>['As','2c']] for action 'draw'
  public static function applyAction(array $state, array $config, int $seat, string $action, array $params, int $nowMs): array;
  // Advance due timers: runout reveals, hand_over -> next hand, human turn timeout (auto check/fold),
  // sittingOut auto-act. Returns [newState, bool changed].
  public static function tick(array $state, array $config, int $nowMs): array;
  // Legal actions for UI + bots:
  // ['actions'=>['fold','check','call','bet','raise','draw'], 'callAmount'=>int (extra chips needed),
  //  'minBet'=>int, 'minRaiseTo'=>int, 'maxTo'=>int (betThisStreet+chips), 'canRaise'=>bool]
  public static function legalActions(array $state, array $config, int $seat): array;
  // Per-viewer filtered state, safe for the client. $seat null = spectator view.
  // Strips deck/muck; other players' 'cards' replaced by integer 'cardCount' unless revealed=true.
  // Adds 'you'=>seat, and for the viewer 'legal'=>legalActions(...) if it's their turn.
  public static function viewFor(array $state, array $config, ?int $seat): array;
  // When does the server need to do work? Returns unix ms or null.
  // = min(autoAdvanceAt, actionDeadline, botActAfter) considering current phase.
  public static function nextTickAt(array $state): ?int;
}
```
Bot pacing: when actionSeat is a bot, engine sets `state['botActAfter'] = nowMs + random(900..2600)`
whenever the turn moves to a bot. tick() executes `Bot::decide()` when nowMs >= botActAfter.
(GameEngine may call Bot::decide directly inside tick.)

### lib/Bot.php
```php
class Bot {
  // Returns ['action'=>'fold|check|call|bet|raise', 'amount'=>int raise-to (when bet/raise)]
  // or ['action'=>'draw','discards'=>[cards]] during draw phase.
  // MUST only choose from GameEngine::legalActions(). Deterministic given same RNG state is fine;
  // use mt_rand. Styles: 'tight','loose','aggro','calling','balanced' modulate thresholds.
  public static function decide(array $state, array $config, int $seat): array;
}
```
Strength estimation: Monte Carlo vs one random opponent hand + random runout (~120-200 iters),
win probability adjusted for opponent count (p^(n)); pot odds vs strength + style aggression +
bluff frequency. Holdem preflop may use a static table (Chen-like) instead of MC.

### lib/GameService.php (ALL database access for game flow lives here)
```php
class GameService {
  public function __construct(PDO $pdo);
  // Each returns array payload for JSON response, or throws ApiError($msg, $httpCode).
  public function createGame(array $opts, string $name): array;   // creates game+host player (+bots)
  public function joinGame(string $code, string $name): array;
  public function lobbyState(int $gameId, string $token, int $since): array;
  public function setReady(int $gameId, string $token, bool $ready): array;
  public function addBot(int $gameId, string $token): array;      // host only
  public function removeSeat(int $gameId, string $token, int $seat): array; // host removes bot/kicks
  public function leave(int $gameId, string $token): array;
  public function startGame(int $gameId, string $token): array;   // host; all humans ready; >=2 players
  public function gameState(int $gameId, string $token, int $since): array; // poll: tick + filtered view
  public function action(int $gameId, string $token, string $action, array $params): array;
  public function chat(int $gameId, string $token, string $message): array;
  public function restart(int $gameId, string $token): array;     // after game_over: host resets chips, new game
  public function publicGames(): array;                           // list of joinable public games
}
```
Concurrency: every mutation runs in a transaction with `SELECT ... FOR UPDATE` on the games row.
Poll fast-path: `gameState` first does a cheap read (version, next_tick_at, status). If
version==since AND (next_tick_at is null or > now) → return ['changed'=>false,'v'=>version]
WITHOUT taking the lock. Otherwise lock, tick(), save if changed (version++, state, next_tick_at
from GameEngine::nextTickAt), and return the filtered view.
Version bump on every lobby/game mutation. last_seen_at updated on each authenticated call
(max once per ~10s). A human whose last_seen_at is older than 90s during a 'playing' game gets
sittingOut=true (tick handles auto-fold); they resume by polling again (sittingOut=false).

---

## HTTP API (all under api/; JSON in/out; charset utf-8)

Auth: header `X-Player-Token: <token>` (fallback: `token` in JSON body or query param).
Success: HTTP 200 `{ "ok": true, ...payload }`.
Error: HTTP 4xx `{ "ok": false, "error": "human-readable message" }`.
POST bodies are JSON (`Content-Type: application/json`). bootstrap.php provides helpers (see below).

- `POST create.php`  {name, variant, maxPlayers, startingChips, smallBlind, ante?, turnTimeLimit, botCount, isPublic}
   → {gameId, code, token, seat, lobby}
- `POST join.php`    {code, name} → {gameId, code, token, seat, lobby}   (409 if full/started; name deduped)
- `GET  lobby.php?gameId=&since=` → {changed:false, v} | {changed:true, v, lobby}
- `POST ready.php`   {gameId, ready} → {lobby}
- `POST add_bot.php` {gameId} → {lobby}
- `POST remove_seat.php` {gameId, seat} → {lobby}
- `POST leave.php`   {gameId} → {ok}
- `POST start.php`   {gameId} → {started:true}
- `GET  state.php?gameId=&since=` → {changed:false, v} | {changed:true, v, state:<filtered view>, status}
- `POST action.php`  {gameId, action, amount?, discards?} → {v, state:<filtered view>}  (action response includes fresh state — saves a poll round trip)
- `POST chat.php`    {gameId, message} → {ok}   (message max 200 chars; appended to state.log as {"t":"chat"})
- `POST restart.php` {gameId} → {ok}
- `GET  games.php`   → {games:[{code, variant, players, maxPlayers, name(host)}]}   (public, waiting only)

Lobby state object:
```json
{ "gameId":1, "code":"KQ7F2A", "variant":"holdem", "status":"waiting",
  "config":{...}, "hostSeat":0, "yourSeat":2,
  "players":[{"seat":0,"name":"Cory","isBot":false,"avatar":"🙂","isHost":true,"isReady":true}] }
```
When status flips to 'playing', clients switch to state.php polling.

### api/bootstrap.php (already written — INCLUDE IT: `require __DIR__.'/bootstrap.php';`)
Provides: `db(): PDO`, `json_input(): array`, `json_ok(array $payload)`, `json_err(string $msg, int $code)`,
`require_token(): string`, `now_ms(): int`, class `ApiError extends Exception` (msg + httpCode),
`svc(): GameService`, and a top-level try/catch wrapper helper `api_run(callable $fn)` that catches
ApiError/InvalidActionException → 4xx JSON, Throwable → 500 JSON (message logged, generic text to client).
Endpoints look like:
```php
<?php
require __DIR__.'/bootstrap.php';
api_run(function () {
  $in = json_input();
  return svc()->joinGame(strtoupper(trim($in['code'] ?? '')), trim($in['name'] ?? ''));
});
```

---

## Frontend

### Screens (index.php contains these containers — already written; JS toggles `.screen.active`)
- `#screen-home`: name input, Create Game / Join by Code / Browse public games
- `#screen-create`: game options form
- `#screen-lobby`: waiting room (players list, ready toggles, host controls, join code display)
- `#screen-game`: the table
- Overlay: `#toast` (transient messages), `#modal` (generic modal container)

localStorage keys: `poker.name`, `poker.session` = JSON {gameId, token, code} for reconnect.
On load: if saved session, hit state.php/lobby.php; if game live → resume straight to table.

### Module contracts (each file defines ONE global object; no ES modules; load order in index.php:
cards.js, sound.js, anim.js, api.js, ui.js, lobby.js, game.js, main.js)

**js/cards.js** → `window.CardsUI`
```js
CardsUI.el(code, opts) // -> HTMLElement .card; opts {faceDown:bool, small:bool}
                       // Renders inline SVG: crisp rank+suit pips, red/black; face-down = patterned back
CardsUI.flip(el, code) // animate flip from back to face showing `code`
```
Card element structure: `<div class="card [small] [face-down] suit-h" data-card="Ah"><svg…></svg></div>`

**js/sound.js** → `window.Sound` — WebAudio-synthesized (no audio files):
`Sound.play(name)` names: 'deal','flip','chip','check','fold','turn' (your-turn ding),'win','click','allin'.
`Sound.muted` get/set persisted to localStorage `poker.muted`. Must be resilient pre-user-gesture.

**js/anim.js** → `window.Anim`
```js
Anim.fly(el, fromEl, toEl, opts)   // FLIP-style translate animation, returns Promise
Anim.dealTo(seatEl, cardEl, delayMs) // deal from deck area (#deck-spot) to a seat/board slot
Anim.chipsToPot(seatEl)            // chip sprite flies seat bet -> pot
Anim.potToSeat(seatEl, amount)     // pot flies to winner
Anim.pulse(el) / Anim.shake(el)
Anim.confetti(containerEl)         // winner celebration (canvas or DOM particles, brief)
```

**js/api.js** → `window.Api`
```js
Api.call(endpoint, data)       // POST JSON, injects X-Player-Token, returns parsed payload; throws {message}
Api.get(endpoint, params)      // GET
Api.poll = {                   // adaptive poller
  start(endpoint, params, onUpdate),  // manages ?since=; calls onUpdate(payload) when changed:true
  stop(),
  kick()                       // poll immediately (after user action)
}
```
Adaptive interval: 800ms while status='playing' and a hand is live; 1200ms at showdown/hand_over;
2000ms in lobby; back off to 4000ms after ~2min of no changes AND document.hidden; instant kick()
after own actions. On fetch error: exponential backoff up to 10s, toast "reconnecting…".

**js/ui.js** → `window.UI` — DOM builders/updaters used by lobby.js and game.js:
`UI.toast(msg, kind)`, `UI.modal(contentEl|null)`, `UI.confirm(msg): Promise<bool>`,
`UI.chipStack(amount)` (stack of chip divs + label), `UI.formatChips(n)` (1,234 formatting), screen switch `UI.show(screenId)`.

**js/lobby.js** → `window.Lobby` — home/create/join/browse/waiting-room logic. Renders into
`#screen-lobby .lobby-players`. Host sees Start button (enabled when all humans ready && players>=2),
Add Bot, remove buttons. Non-hosts see Ready toggle. Shows join code big + copy button.
On `{status:'playing'}` → `Game.enter(session)`.

**js/game.js** → `window.Game` — the table. `Game.enter(session)` starts state polling.
Renders from filtered view (see viewFor). Key duties:
- Seat layout: seats positioned around an oval table (CSS classes seat-pos-0..7 relative to
  YOUR seat always at bottom center: rotate so you = position 0).
- Render diffing: keep last state; animate transitions (new cards dealt → Anim.dealTo; bets →
  chipsToPot; street change → board reveal; winner → potToSeat + confetti + Sound.win;
  your turn → highlight + Sound.turn + action bar).
- Action bar (#action-bar): buttons from state.legal — Fold / Check / Call N / Bet / Raise;
  bet/raise opens sizer: slider + quick buttons (Min, ½ Pot, ¾ Pot, Pot, All-In) + stepper. Amount
  semantics = raise-TO total for the street.
- Draw phase (your turn, variant=draw): overlay "select cards to discard" — tap your cards
  (toggle .selected), Confirm button sends action 'draw' with discards; "Stand Pat" = empty discards.
- Turn timer: if actionDeadline>0 and it's a human's turn, show a draining ring/bar on their seat.
- Showdown: reveal cards (CardsUI.flip), highlight winning 5 (`.card.winning` / dim others),
  banner with hand name; results.netChips shown as floating +N/-N.
- hand log + chat drawer (#log-drawer, toggle button; chat input posts chat.php).
- game_over: standings modal; host gets "Play Again" (restart.php), others wait; "Leave" always.

**js/main.js** → `window.App` — boot: restore session, wire home/create forms, route to screen.

### DOM/class contract (VISUAL styles these; APP creates them)

index.php provides static shells: `#poker-table` (felt + rim), `#board` (5 card slots),
`#pot-area` (#pot-chips, #pot-label), `#deck-spot`, `#seats` (container), `#action-bar`,
`#log-drawer`, `#game-hud` (hand #, variant label, leave/settings buttons).
APP builds per-seat: (template also in index.php as `<template id="tpl-seat">`)
```html
<div class="seat seat-pos-3 [folded|acting|all-in|out|winner|sitting-out|empty]" data-seat="5">
  <div class="seat-cards"></div>            <!-- .card elements -->
  <div class="seat-info">
    <div class="seat-avatar">🤖<div class="timer-ring"><svg>…</svg></div></div>
    <div class="seat-name">Rocky</div>
    <div class="seat-chips">1,240</div>
  </div>
  <div class="seat-bet"><!-- UI.chipStack --></div>
  <div class="seat-action-tag">RAISE</div>   <!-- lastAction badge, fades -->
  <div class="dealer-button">D</div>         <!-- shown when dealerSeat -->
</div>
```
Action bar: `#action-bar` contains `.ab-buttons` (`<button class="ab-btn ab-fold|ab-check|ab-call|ab-bet|ab-raise|ab-allin">`)
and `.bet-sizer` (hidden by default: `.sizer-slider input[type=range]`, `.sizer-amount`, `.sizer-quick button`, `.sizer-confirm`).
Toast: `#toast.show`. Modal: `#modal.open > .modal-box`.

### Visual direction (VISUAL agent)
Premium casino look, dark room: deep green/teal felt radial gradient table with wood/gold rim,
subtle vignette page bg (near-black, #0c1017-ish), gold accent (#d4af37-ish), clean sans
(system-ui stack). Cards: white faces, 2-color (or subtle 4-color hint) suits, elegant back pattern
(diamond lattice). Chips: CSS circles with dashed edge rings in denominations colors.
Smooth 150-350ms transitions everywhere; deals stagger 90ms. Everything responsive: desktop-first
table, but playable at 390px wide (seats shrink, action bar fixed bottom, board scales).
Respect prefers-reduced-motion. NO external assets/fonts/CDNs — pure CSS/SVG/emoji.

---

## Polling & bot execution model (no websockets)

Server work (bot turns, runout reveals, next-hand advance, human timeouts) happens lazily inside
ANY request via GameService tick path (state.php, action.php, lobby.php). Because every client polls
~1s, bots act promptly even if only one human is connected. Bots-only games advance whenever anyone
is watching (the creator's client polls). next_tick_at column enables the cheap "anything due?" check.
tick() loops: after applying a due bot action, recompute; process until nothing is due or 25 iterations
(then rely on the next poll) — keeps request time bounded. Poll handler must add small jitter NOT needed;
keep it simple.

## Security requirements
- PDO prepared statements ONLY (no string-interpolated SQL).
- Never send deck/muck/other players' hole cards to any client (viewFor is the single choke point).
- Tokens: 32 hex chars via random_bytes(16)->bin2hex. Compare with hash_equals.
- htmlspecialchars ALL user strings on render (names, chat) — frontend renders via textContent only.
- Validate: name 1..24 chars; numeric ranges (chips 100..1000000, blinds >=2, maxPlayers 2..8, botCount 0..7).
- .htaccess denies .env, lib/, test/, SPEC.md.
- CORS: same-origin only (no CORS headers needed).

## Definition of done (integration phase checks)
- `php test/evaluator_test.php` and `php test/engine_test.php` pass (assert-based, exit non-0 on fail).
- `test/simulate.php` runs N full bots-only games per variant headlessly through GameEngine
  (not HTTP), asserting invariants: chip conservation (sum == players*startingChips), no negative
  stacks, game reaches game_over, side pots correct.
- HTTP smoke: create bots-only game via curl → poll until hands play out.
- No PHP warnings/notices in Apache error log during smoke run.
