<?php /* Poker — single page app shell. All dynamic content is rendered by JS. */ ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>PK Poker</title>
<meta name="description" content="Play Texas Hold'em, 5-Card Draw, and 5-Card Stud with friends and bots.">
<link rel="stylesheet" href="css/style.css?v=1">
</head>
<body>

<!-- ============ HOME ============ -->
<section id="screen-home" class="screen active">
  <div class="home-wrap">
    <h1 class="logo">PK <span>Poker</span></h1>
    <p class="tagline">Hold'em · 5-Card Draw · 5-Card Stud — with friends or bots</p>

    <div class="home-card">
      <label for="player-name">Your name</label>
      <input id="player-name" type="text" maxlength="24" placeholder="e.g. Cory" autocomplete="nickname">

      <div class="home-actions">
        <button id="btn-create" class="btn btn-primary btn-lg">Create Game</button>
        <div class="join-row">
          <input id="join-code" type="text" maxlength="6" placeholder="CODE" autocapitalize="characters" autocomplete="off">
          <button id="btn-join" class="btn">Join</button>
        </div>
        <button id="btn-browse" class="btn btn-ghost">Browse public games</button>
      </div>
    </div>
    <div id="browse-list" class="browse-list hidden"></div>
  </div>
</section>

<!-- ============ CREATE ============ -->
<section id="screen-create" class="screen">
  <div class="create-wrap">
    <h2>New Game</h2>
    <form id="create-form">
      <div class="field">
        <label>Game</label>
        <div class="variant-picker" id="variant-picker">
          <button type="button" class="variant-opt selected" data-variant="holdem">
            <span class="v-icon">♠</span><span class="v-name">Texas Hold'em</span><span class="v-desc">2 hole cards, 5 community</span>
          </button>
          <button type="button" class="variant-opt" data-variant="draw">
            <span class="v-icon">♦</span><span class="v-name">5-Card Draw</span><span class="v-desc">Classic — discard &amp; replace</span>
          </button>
          <button type="button" class="variant-opt" data-variant="stud">
            <span class="v-icon">♣</span><span class="v-name">5-Card Stud</span><span class="v-desc">One down, four up</span>
          </button>
        </div>
      </div>
      <div class="field-grid">
        <div class="field"><label for="opt-maxplayers">Seats</label>
          <select id="opt-maxplayers"><option>2</option><option>3</option><option>4</option><option>5</option><option selected>6</option><option>7</option><option>8</option></select>
        </div>
        <div class="field"><label for="opt-bots">Bots</label>
          <select id="opt-bots"><option selected>0</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option><option>7</option></select>
        </div>
        <div class="field"><label for="opt-chips">Starting chips</label>
          <select id="opt-chips"><option>1000</option><option selected>2000</option><option>5000</option><option>10000</option></select>
        </div>
        <div class="field"><label for="opt-blind" id="opt-blind-label">Small blind</label>
          <select id="opt-blind"><option>5</option><option selected>10</option><option>25</option><option>50</option></select>
        </div>
        <div class="field"><label for="opt-timer">Turn timer</label>
          <select id="opt-timer"><option value="0">Off</option><option value="30">30s</option><option value="45" selected>45s</option><option value="60">60s</option></select>
        </div>
        <div class="field field-check"><label for="opt-public"><input type="checkbox" id="opt-public"> Public game</label></div>
      </div>
      <div class="form-actions">
        <button type="button" id="btn-create-back" class="btn btn-ghost">Back</button>
        <button type="submit" class="btn btn-primary btn-lg">Create &amp; open table</button>
      </div>
    </form>
  </div>
</section>

<!-- ============ LOBBY / WAITING ROOM ============ -->
<section id="screen-lobby" class="screen">
  <div class="lobby-wrap">
    <h2 id="lobby-title">Waiting room</h2>
    <div class="lobby-code-box">
      <span>Invite code</span>
      <strong id="lobby-code">——————</strong>
      <button id="btn-copy-code" class="btn btn-sm">Copy link</button>
    </div>
    <div id="lobby-meta" class="lobby-meta"></div>
    <div class="lobby-players"></div>
    <div class="lobby-actions">
      <button id="btn-ready" class="btn btn-primary btn-lg">I'm Ready</button>
      <button id="btn-add-bot" class="btn hidden">+ Add Bot</button>
      <button id="btn-start" class="btn btn-primary btn-lg hidden" disabled>Start Game</button>
      <button id="btn-leave-lobby" class="btn btn-ghost">Leave</button>
    </div>
    <p id="lobby-hint" class="lobby-hint"></p>
  </div>
</section>

<!-- ============ GAME TABLE ============ -->
<section id="screen-game" class="screen">
  <div id="game-hud">
    <div class="hud-left"><span id="hud-variant"></span><span id="hud-hand"></span><span id="hud-blinds"></span></div>
    <div class="hud-right">
      <button id="btn-sound" class="hud-btn" title="Sound">🔊</button>
      <button id="btn-log" class="hud-btn" title="Log & chat">💬</button>
      <button id="btn-leave-game" class="hud-btn" title="Leave">⏏</button>
    </div>
  </div>

  <div id="table-area">
    <div id="poker-table">
      <div id="table-center">
        <div id="deck-spot"></div>
        <div id="board"></div>
        <div id="pot-area"><div id="pot-chips"></div><div id="pot-label"></div></div>
        <div id="table-banner" class="hidden"></div>
      </div>
      <div id="seats"></div>
    </div>
  </div>

  <div id="action-bar" class="hidden">
    <div class="ab-buttons"></div>
    <div class="bet-sizer hidden">
      <div class="sizer-row">
        <input class="sizer-slider" type="range" min="0" max="100" value="0">
        <div class="sizer-amount">0</div>
      </div>
      <div class="sizer-quick"></div>
      <div class="sizer-actions">
        <button class="btn btn-ghost sizer-cancel">Cancel</button>
        <button class="btn btn-primary sizer-confirm">Confirm</button>
      </div>
    </div>
    <div class="draw-help hidden">Tap cards to discard, then confirm</div>
  </div>

  <aside id="log-drawer" class="hidden">
    <div class="log-head"><span>Table talk</span><button id="btn-log-close" class="hud-btn">✕</button></div>
    <div id="log-entries"></div>
    <form id="chat-form"><input id="chat-input" type="text" maxlength="200" placeholder="Say something…"><button class="btn btn-sm" type="submit">Send</button></form>
  </aside>
</section>

<!-- ============ SHARED OVERLAYS ============ -->
<div id="toast"></div>
<div id="modal"><div class="modal-box"></div></div>

<template id="tpl-seat">
  <div class="seat" data-seat="">
    <div class="seat-cards"></div>
    <div class="seat-info">
      <div class="seat-avatar"><span class="avatar-emoji"></span><div class="timer-ring"></div></div>
      <div class="seat-text"><div class="seat-name"></div><div class="seat-chips"></div></div>
    </div>
    <div class="seat-bet"></div>
    <div class="seat-action-tag"></div>
    <div class="dealer-button">D</div>
  </div>
</template>

<script src="js/cards.js?v=1"></script>
<script src="js/sound.js?v=1"></script>
<script src="js/anim.js?v=1"></script>
<script src="js/api.js?v=1"></script>
<script src="js/ui.js?v=1"></script>
<script src="js/lobby.js?v=1"></script>
<script src="js/game.js?v=1"></script>
<script src="js/main.js?v=1"></script>
</body>
</html>
