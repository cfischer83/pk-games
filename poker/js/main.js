/* main.js — window.App: boot, session restore, home/create/join/browse wiring. */
(function () {
  'use strict';

  var LS_NAME = 'poker.name';
  var LS_SESSION = 'poker.session';

  var browseTimer = null;
  var browseVisible = false;
  var joining = false;

  function el(id) { return document.getElementById(id); }

  /* ---------------- Session storage ---------------- */

  function loadSession() {
    try {
      var raw = localStorage.getItem(LS_SESSION);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (s && typeof s.gameId === 'number' && typeof s.token === 'string' && s.token) return s;
      return null;
    } catch (e) { return null; }
  }

  function saveSession(s) {
    try {
      if (s) localStorage.setItem(LS_SESSION, JSON.stringify(s));
    } catch (e) { /* storage full/blocked — session just won't survive reload */ }
  }

  function clearSession() {
    try { localStorage.removeItem(LS_SESSION); } catch (e) { /* ignore */ }
    Api.setToken(null);
  }

  function savedName() {
    try { return localStorage.getItem(LS_NAME) || ''; } catch (e) { return ''; }
  }

  function saveName(name) {
    try { localStorage.setItem(LS_NAME, name); } catch (e) { /* ignore */ }
  }

  /* ---------------- Name validation ---------------- */

  function nameErrorEl() {
    var e = el('name-error');
    if (!e) {
      e = document.createElement('div');
      e.id = 'name-error';
      e.className = 'field-error';
      e.style.color = '#e66';
      e.style.fontSize = '0.85em';
      e.style.marginTop = '4px';
      e.style.minHeight = '1em';
      var input = el('player-name');
      if (input && input.parentNode) input.parentNode.insertBefore(e, input.nextSibling);
      else document.body.appendChild(e);
    }
    return e;
  }

  function getValidName() {
    var input = el('player-name');
    var name = input ? input.value.trim() : '';
    var err = nameErrorEl();
    if (name.length < 1 || name.length > 24) {
      err.textContent = 'Please enter a name (1–24 characters).';
      if (input) {
        input.classList.add('invalid');
        try { input.focus(); } catch (e) { /* ignore */ }
      }
      return null;
    }
    err.textContent = '';
    if (input) input.classList.remove('invalid');
    saveName(name);
    return name;
  }

  /* ---------------- Boot / resume ---------------- */

  function goHome() {
    stopBrowse();
    UI.show('screen-home');
  }

  function resume(session) {
    Api.setToken(session.token);
    Api.get('state.php', { gameId: session.gameId, since: 0 }).then(function (payload) {
      if (payload && (payload.status === 'playing' || payload.status === 'finished') && payload.state) {
        Game.enter(session, payload);
      } else {
        resumeLobby(session);
      }
    }).catch(function () {
      resumeLobby(session);
    });
  }

  function resumeLobby(session) {
    Api.get('lobby.php', { gameId: session.gameId, since: 0 }).then(function (payload) {
      var lobby = payload && payload.lobby;
      if (!lobby) { clearSession(); goHome(); return; }
      if (lobby.status === 'playing') {
        Game.enter(session, null, lobby.config);
      } else if (lobby.status === 'waiting') {
        Lobby.enter(session, lobby);
      } else {
        clearSession();
        goHome();
      }
    }).catch(function () {
      clearSession();
      goHome();
    });
  }

  /* ---------------- Create form ---------------- */

  function selectedVariant() {
    var sel = document.querySelector('#variant-picker .variant-opt.selected');
    return sel ? (sel.getAttribute('data-variant') || 'holdem') : 'holdem';
  }

  function wireCreateForm() {
    var picker = el('variant-picker');
    if (picker) {
      picker.addEventListener('click', function (ev) {
        var btn = ev.target;
        while (btn && btn !== picker && !btn.classList.contains('variant-opt')) btn = btn.parentNode;
        if (!btn || btn === picker) return;
        var opts = picker.querySelectorAll('.variant-opt');
        for (var i = 0; i < opts.length; i++) opts[i].classList.remove('selected');
        btn.classList.add('selected');
        var label = el('opt-blind-label');
        if (label) label.textContent = (btn.getAttribute('data-variant') === 'stud') ? 'Ante' : 'Small blind';
      });
    }

    var back = el('btn-create-back');
    if (back) back.addEventListener('click', function () { goHome(); });

    var form = el('create-form');
    if (!form) return;
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (joining) return;
      var name = savedName();
      if (!name) { goHome(); getValidName(); return; }

      var variant = selectedVariant();
      var blind = parseInt(el('opt-blind') ? el('opt-blind').value : '10', 10) || 10;
      var maxPlayers = parseInt(el('opt-maxplayers') ? el('opt-maxplayers').value : '6', 10) || 6;
      var botCount = parseInt(el('opt-bots') ? el('opt-bots').value : '0', 10) || 0;
      if (botCount > maxPlayers - 1) botCount = maxPlayers - 1;

      var opts = {
        name: name,
        variant: variant,
        maxPlayers: maxPlayers,
        startingChips: parseInt(el('opt-chips') ? el('opt-chips').value : '2000', 10) || 2000,
        smallBlind: blind,
        ante: variant === 'stud' ? blind : 0,
        turnTimeLimit: parseInt(el('opt-timer') ? el('opt-timer').value : '45', 10) || 0,
        botCount: botCount,
        isPublic: !!(el('opt-public') && el('opt-public').checked)
      };

      joining = true;
      var submitBtn = form.querySelector('button[type=submit]');
      if (submitBtn) submitBtn.disabled = true;
      Api.call('create.php', opts).then(function (payload) {
        joining = false;
        if (submitBtn) submitBtn.disabled = false;
        enterFromJoin(payload, true);
      }).catch(function (err) {
        joining = false;
        if (submitBtn) submitBtn.disabled = false;
        UI.toast(err.message || 'Could not create the game', 'bad');
      });
    });
  }

  function enterFromJoin(payload, asHost) {
    var session = {
      gameId: payload.gameId,
      token: payload.token,
      code: payload.code,
      isHost: !!asHost
    };
    saveSession(session);
    Api.setToken(session.token);
    stopBrowse();
    // strip ?join= from URL after successful entry
    try {
      if (window.location.search) history.replaceState(null, '', window.location.pathname);
    } catch (e) { /* ignore */ }
    Lobby.enter(session, payload.lobby || null);
  }

  /* ---------------- Join ---------------- */

  function doJoin(code) {
    var name = getValidName();
    if (!name) return;
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) {
      UI.toast('Enter the 6-character game code', 'warn');
      var input = el('join-code');
      if (input) { try { input.focus(); } catch (e) { /* ignore */ } }
      return;
    }
    if (joining) return;
    joining = true;
    Api.call('join.php', { code: code, name: name }).then(function (payload) {
      joining = false;
      enterFromJoin(payload, false);
    }).catch(function (err) {
      joining = false;
      UI.toast(err.message || 'Could not join that game', 'bad');
    });
  }

  /* ---------------- Browse public games ---------------- */

  function stopBrowse() {
    browseVisible = false;
    if (browseTimer) { clearInterval(browseTimer); browseTimer = null; }
    var list = el('browse-list');
    if (list) list.classList.add('hidden');
  }

  function renderGames(games) {
    var list = el('browse-list');
    if (!list) return;
    while (list.firstChild) list.removeChild(list.firstChild);
    if (!games || games.length === 0) {
      var none = document.createElement('div');
      none.className = 'browse-empty';
      none.textContent = 'No public games right now — create one!';
      list.appendChild(none);
      return;
    }
    var names = { holdem: "Hold'em", draw: '5-Card Draw', stud: '5-Card Stud' };
    for (var i = 0; i < games.length; i++) {
      (function (g) {
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'browse-row';

        var host = document.createElement('span');
        host.className = 'br-host';
        host.textContent = (g.name || 'Someone') + "'s table";
        row.appendChild(host);

        var meta = document.createElement('span');
        meta.className = 'br-meta';
        meta.textContent = (names[g.variant] || g.variant) + ' · ' + g.players + '/' + g.maxPlayers + ' players · ' + g.code;
        row.appendChild(meta);

        row.addEventListener('click', function () {
          var codeInput = el('join-code');
          if (codeInput) codeInput.value = g.code;
          doJoin(g.code);
        });
        list.appendChild(row);
      })(games[i]);
    }
  }

  function refreshGames() {
    if (!browseVisible || document.hidden) return;
    var home = el('screen-home');
    if (!home || !home.classList.contains('active')) { stopBrowse(); return; }
    Api.get('games.php', {}).then(function (payload) {
      if (browseVisible) renderGames(payload.games || []);
    }).catch(function () { /* transient; keep last list */ });
  }

  function toggleBrowse() {
    var list = el('browse-list');
    if (!list) return;
    if (browseVisible) { stopBrowse(); return; }
    browseVisible = true;
    list.classList.remove('hidden');
    var loading = document.createElement('div');
    loading.className = 'browse-empty';
    loading.textContent = 'Looking for tables…';
    while (list.firstChild) list.removeChild(list.firstChild);
    list.appendChild(loading);
    refreshGames();
    browseTimer = setInterval(refreshGames, 5000);
  }

  /* ---------------- Wiring ---------------- */

  function wireHome() {
    var nameInput = el('player-name');
    if (nameInput) {
      nameInput.value = savedName();
      nameInput.addEventListener('input', function () {
        nameInput.classList.remove('invalid');
        var err = el('name-error');
        if (err) err.textContent = '';
      });
      nameInput.addEventListener('change', function () {
        var v = nameInput.value.trim();
        if (v) saveName(v);
      });
    }

    var joinInput = el('join-code');
    if (joinInput) {
      joinInput.addEventListener('input', function () {
        var v = joinInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (v !== joinInput.value) joinInput.value = v;
        else joinInput.value = v;
      });
      joinInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          doJoin(joinInput.value);
        }
      });
    }

    var btnCreate = el('btn-create');
    if (btnCreate) {
      btnCreate.addEventListener('click', function () {
        if (!getValidName()) return;
        stopBrowse();
        UI.show('screen-create');
      });
    }

    var btnJoin = el('btn-join');
    if (btnJoin) {
      btnJoin.addEventListener('click', function () {
        doJoin(joinInput ? joinInput.value : '');
      });
    }

    var btnBrowse = el('btn-browse');
    if (btnBrowse) btnBrowse.addEventListener('click', toggleBrowse);
  }

  function handleJoinParam() {
    var m = /[?&]join=([A-Za-z0-9]{1,12})/.exec(window.location.search || '');
    if (!m) return false;
    var code = m[1].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    var joinInput = el('join-code');
    if (joinInput) joinInput.value = code;
    var nameInput = el('player-name');
    if (nameInput && !nameInput.value.trim()) {
      try { nameInput.focus(); } catch (e) { /* ignore */ }
      UI.toast('Enter your name to join table ' + code, '');
    } else {
      UI.toast('Invite code ' + code + ' applied — hit Join', '');
    }
    return true;
  }

  function init() {
    wireHome();
    wireCreateForm();

    var session = loadSession();
    var m = /[?&]join=([A-Za-z0-9]{1,12})/.exec(window.location.search || '');
    var joinCode = m ? m[1].toUpperCase().slice(0, 6) : null;

    if (session && (!joinCode || session.code === joinCode)) {
      // No invite link, or invite to the game we're already in → resume.
      resume(session);
    } else {
      if (session && joinCode) clearSession(); // explicit invite link wins over old session
      UI.show('screen-home');
      handleJoinParam();
    }
  }

  window.App = {
    init: init,
    saveSession: saveSession,
    clearSession: clearSession,
    loadSession: loadSession,
    goHome: goHome
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
