/* lobby.js — window.Lobby: waiting room (players, ready, host controls, invite link). */
(function () {
  'use strict';

  var VARIANT_NAMES = { holdem: "Texas Hold'em", draw: '5-Card Draw', stud: '5-Card Stud' };

  var session = null;
  var lobby = null;
  var bound = false;
  var busy = false; // guard double-clicks on mutating buttons

  function el(id) { return document.getElementById(id); }

  function saveSession() {
    if (window.App && typeof App.saveSession === 'function') App.saveSession(session);
  }

  function goHome(msg) {
    Api.poll.stop();
    if (msg) UI.toast(msg, 'warn');
    if (window.App && typeof App.clearSession === 'function') {
      App.clearSession();
      App.goHome();
    } else {
      try { localStorage.removeItem('poker.session'); } catch (e) { /* ignore */ }
      window.location.href = window.location.pathname;
    }
  }

  function inviteUrl(code) {
    return window.location.origin + window.location.pathname + '?join=' + encodeURIComponent(code || '');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function mutate(endpoint, data, doneMsg) {
    if (busy) return Promise.resolve(null);
    busy = true;
    return Api.call(endpoint, data).then(function (payload) {
      busy = false;
      if (payload && payload.lobby) renderLobby(payload.lobby);
      if (doneMsg) UI.toast(doneMsg, 'good');
      Api.poll.kick();
      return payload;
    }).catch(function (err) {
      busy = false;
      UI.toast(err.message || 'Something went wrong', 'bad');
      return null;
    });
  }

  /* ---------------- Rendering ---------------- */

  function me() {
    if (!lobby || lobby.yourSeat === null || lobby.yourSeat === undefined) return null;
    for (var i = 0; i < lobby.players.length; i++) {
      if (lobby.players[i].seat === lobby.yourSeat) return lobby.players[i];
    }
    return null;
  }

  function isHost() {
    return !!(lobby && lobby.yourSeat !== null && lobby.yourSeat === lobby.hostSeat);
  }

  function metaText(cfg, variant) {
    var parts = [];
    parts.push(VARIANT_NAMES[variant] || variant);
    if (cfg) {
      if (variant === 'stud') {
        parts.push('Ante ' + UI.formatChips(cfg.ante || 0) + ' · Bring-in ' + UI.formatChips(cfg.smallBlind || 0));
      } else {
        parts.push('Blinds ' + UI.formatChips(cfg.smallBlind || 0) + '/' + UI.formatChips((cfg.smallBlind || 0) * 2));
      }
      parts.push(UI.formatChips(cfg.startingChips || 0) + ' chips');
      parts.push('up to ' + (cfg.maxPlayers || 8) + ' players');
    }
    return parts.join(' · ');
  }

  function playerRow(p, host) {
    var row = document.createElement('div');
    row.className = 'lobby-player' + (p.isBot ? ' is-bot' : '') + (p.isHost ? ' is-host' : '');
    row.setAttribute('data-seat', String(p.seat));

    var avatar = document.createElement('span');
    avatar.className = 'lp-avatar';
    avatar.textContent = p.avatar || (p.isBot ? '🤖' : '🙂');
    row.appendChild(avatar);

    var name = document.createElement('span');
    name.className = 'lp-name';
    name.textContent = p.name || '';
    row.appendChild(name);

    if (p.isHost) {
      var star = document.createElement('span');
      star.className = 'lp-host-star';
      star.title = 'Host';
      star.textContent = '★';
      row.appendChild(star);
    }
    if (p.isBot) {
      var bot = document.createElement('span');
      bot.className = 'lp-tag lp-bot';
      bot.textContent = 'BOT';
      row.appendChild(bot);
    }
    if (p.seat === lobby.yourSeat) {
      var you = document.createElement('span');
      you.className = 'lp-tag lp-you';
      you.textContent = 'YOU';
      row.appendChild(you);
    }

    var ready = document.createElement('span');
    ready.className = 'lp-ready';
    var isReady = !!p.isReady || p.isBot || p.isHost;
    if (isReady) {
      ready.classList.add('is-ready');
      ready.textContent = '✓';
      ready.title = 'Ready';
    } else {
      ready.textContent = '···';
      ready.title = 'Not ready yet';
    }
    row.appendChild(ready);

    if (host && p.seat !== lobby.yourSeat) {
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'btn btn-sm lp-remove';
      rm.textContent = '✕';
      rm.title = p.isBot ? 'Remove bot' : 'Remove player';
      (function (seat, isBot) {
        rm.addEventListener('click', function () {
          if (isBot) {
            mutate('remove_seat.php', { gameId: session.gameId, seat: seat });
          } else {
            UI.confirm('Remove this player from the game?').then(function (yes) {
              if (yes) mutate('remove_seat.php', { gameId: session.gameId, seat: seat });
            });
          }
        });
      })(p.seat, p.isBot);
      row.appendChild(rm);
    }
    return row;
  }

  function renderLobby(data) {
    if (!data) return;
    lobby = data;

    // keep session enriched for reconnect + game screen
    if (session) {
      session.code = lobby.code || session.code;
      session.isHost = isHost();
      saveSession();
    }

    if (el('lobby-code')) el('lobby-code').textContent = lobby.code || '——————';
    if (el('lobby-title')) el('lobby-title').textContent = 'Waiting room';
    if (el('lobby-meta')) el('lobby-meta').textContent = metaText(lobby.config, lobby.variant);

    var wrap = document.querySelector('#screen-lobby .lobby-players');
    if (wrap) {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
      var host = isHost();
      var players = (lobby.players || []).slice().sort(function (a, b) { return a.seat - b.seat; });
      for (var i = 0; i < players.length; i++) wrap.appendChild(playerRow(players[i], host));
      var maxP = (lobby.config && lobby.config.maxPlayers) ? lobby.config.maxPlayers : 8;
      for (var j = players.length; j < maxP; j++) {
        var empty = document.createElement('div');
        empty.className = 'lobby-player empty';
        var lbl = document.createElement('span');
        lbl.className = 'lp-name';
        lbl.textContent = 'Open seat';
        empty.appendChild(lbl);
        wrap.appendChild(empty);
      }
    }

    renderControls();

    if (lobby.status === 'playing') {
      Api.poll.stop();
      if (window.Game && typeof Game.enter === 'function') {
        Game.enter(session, null, lobby.config);
      }
    }
  }

  function renderControls() {
    var host = isHost();
    var players = lobby.players || [];
    var maxP = (lobby.config && lobby.config.maxPlayers) ? lobby.config.maxPlayers : 8;

    var btnReady = el('btn-ready');
    var btnAddBot = el('btn-add-bot');
    var btnStart = el('btn-start');
    var hint = el('lobby-hint');

    var humansReady = true;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (!p.isBot && !p.isHost && !p.isReady) humansReady = false;
    }
    var canStart = humansReady && players.length >= 2;

    if (btnReady) {
      btnReady.classList.toggle('hidden', host);
      if (!host) {
        var m = me();
        var ready = !!(m && m.isReady);
        btnReady.textContent = ready ? 'Ready ✓' : "I'm Ready";
        btnReady.classList.toggle('is-on', ready);
      }
    }
    if (btnAddBot) {
      btnAddBot.classList.toggle('hidden', !host);
      btnAddBot.disabled = players.length >= maxP;
    }
    if (btnStart) {
      btnStart.classList.toggle('hidden', !host);
      btnStart.disabled = !canStart;
    }
    if (hint) {
      if (host) {
        hint.textContent = canStart
          ? 'Everyone is ready — hit Start!'
          : (players.length < 2
            ? 'You need at least 2 players. Share the invite link or add a bot.'
            : 'Waiting for everyone to be ready…');
      } else {
        hint.textContent = 'Waiting for the host to start the game…';
      }
    }
  }

  /* ---------------- Events ---------------- */

  function bind() {
    if (bound) return;
    bound = true;

    var btnCopy = el('btn-copy-code');
    if (btnCopy) {
      btnCopy.addEventListener('click', function () {
        if (!lobby) return;
        copyText(inviteUrl(lobby.code)).then(function (ok) {
          UI.toast(ok ? 'Invite link copied' : 'Could not copy — code: ' + lobby.code, ok ? 'good' : 'warn');
        });
      });
    }

    var btnReady = el('btn-ready');
    if (btnReady) {
      btnReady.addEventListener('click', function () {
        var m = me();
        mutate('ready.php', { gameId: session.gameId, ready: !(m && m.isReady) });
      });
    }

    var btnAddBot = el('btn-add-bot');
    if (btnAddBot) {
      btnAddBot.addEventListener('click', function () {
        mutate('add_bot.php', { gameId: session.gameId });
      });
    }

    var btnStart = el('btn-start');
    if (btnStart) {
      btnStart.addEventListener('click', function () {
        if (busy) return;
        busy = true;
        btnStart.disabled = true;
        Api.call('start.php', { gameId: session.gameId }).then(function () {
          busy = false;
          Api.poll.stop();
          if (window.Game && typeof Game.enter === 'function') {
            Game.enter(session, null, lobby ? lobby.config : null);
          }
        }).catch(function (err) {
          busy = false;
          btnStart.disabled = false;
          UI.toast(err.message || 'Could not start the game', 'bad');
          Api.poll.kick();
        });
      });
    }

    var btnLeave = el('btn-leave-lobby');
    if (btnLeave) {
      btnLeave.addEventListener('click', function () {
        var msg = isHost() ? 'Leave and close this lobby for everyone?' : 'Leave this lobby?';
        UI.confirm(msg).then(function (yes) {
          if (!yes) return;
          Api.call('leave.php', { gameId: session.gameId }).catch(function () { /* leave anyway */ })
            .then(function () { goHome(); });
        });
      });
    }
  }

  /* ---------------- Entry ---------------- */

  function enter(sess, lobbyData) {
    session = sess;
    Api.setToken(session.token);
    bind();
    UI.show('screen-lobby');
    if (lobbyData) renderLobby(lobbyData);
    if (lobby && lobby.status === 'playing') return; // renderLobby already routed to Game

    Api.poll.setBase(2000);
    Api.poll.onFatal = function (err) {
      goHome(err && err.message ? err.message : 'You were removed from the game');
    };
    Api.poll.start('lobby.php', { gameId: session.gameId, since: 0 }, function (payload) {
      if (payload && payload.lobby) renderLobby(payload.lobby);
    });
  }

  window.Lobby = {
    enter: enter
  };
})();
