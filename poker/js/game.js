/* game.js — window.Game: the live table. Renders filtered state, animates diffs,
   drives the action bar, draw phase, showdown, log/chat, timers, game over. */
(function () {
  'use strict';

  var VARIANT_NAMES = { holdem: "Texas Hold'em", draw: '5-Card Draw', stud: '5-Card Stud' };
  var STREET_BANNERS = {
    flop: 'FLOP', turn: 'TURN', river: 'RIVER',
    postdraw: 'AFTER THE DRAW',
    third: 'THIRD STREET', fourth: 'FOURTH STREET', fifth: 'FIFTH STREET'
  };
  // seat-pos classes per player count; index 0 = you (bottom center)
  var POS_MAP = {
    1: [0],
    2: [0, 4],
    3: [0, 3, 5],
    4: [0, 2, 4, 6],
    5: [0, 2, 3, 5, 6],
    6: [0, 2, 3, 4, 5, 6],
    7: [0, 1, 2, 3, 5, 6, 7],
    8: [0, 1, 2, 3, 4, 5, 6, 7]
  };

  var session = null;
  var cfg = null;
  var bound = false;

  var prev = null;              // last rendered state
  var youSeat = null;
  var seatEls = {};             // absolute seat -> element
  var seatLayoutKey = '';
  var seatCardKeys = {};        // seat -> array of 'B' | card code
  var prevBets = {};            // seat -> last betThisStreet
  var tagKeys = {};             // seat -> last shown action-tag key
  var boardKeys = [];
  var lastPotTotal = -1;

  var timerRAF = 0;
  var countdownIv = 0;
  var bannerTimer = 0;

  var drawerOpen = false;
  var unread = 0;
  var lastLogSig = '';
  var lastLogMs = 0;

  var submitting = false;
  var lastBarKey = '';
  var lastTurnKey = '';
  var barBtns = {};             // action name -> button element (for shortcuts)
  var selected = {};            // draw-phase discard selection (code -> true)
  var drawSelectable = false;

  var resultsShownFor = 0;
  var gameOverShown = false;
  var animateFirstRender = false; // true when arriving from the lobby as the game starts

  function el(id) { return document.getElementById(id); }

  /* ---------------- Guarded helpers around VISUAL modules ---------------- */

  function snd(name) {
    try {
      if (window.Sound && typeof Sound.play === 'function') Sound.play(name);
    } catch (e) { /* sound is best-effort */ }
  }

  function anim(name) {
    try {
      if (window.Anim && typeof Anim[name] === 'function') {
        return Anim[name].apply(Anim, Array.prototype.slice.call(arguments, 1));
      }
    } catch (e) { /* animation is best-effort */ }
    return null;
  }

  function makeCard(code, opts) {
    try {
      if (window.CardsUI && typeof CardsUI.el === 'function') return CardsUI.el(code, opts);
    } catch (e) { /* fall through */ }
    var d = document.createElement('div');
    d.className = 'card' + ((opts && opts.faceDown) ? ' face-down' : '') + ((opts && opts.small) ? ' small' : '');
    if (code && !(opts && opts.faceDown)) {
      d.setAttribute('data-card', code);
      d.textContent = code;
    }
    return d;
  }

  function flipCard(cardEl, code) {
    try {
      if (window.CardsUI && typeof CardsUI.flip === 'function') {
        CardsUI.flip(cardEl, code);
        // selection / winner-marking rely on data-card being present
        if (!cardEl.getAttribute('data-card')) cardEl.setAttribute('data-card', code);
        return;
      }
    } catch (e) { /* fall through */ }
    var fresh = makeCard(code, { small: cardEl.classList.contains('small') });
    fresh.setAttribute('data-card', code);
    if (cardEl.parentNode) cardEl.parentNode.replaceChild(fresh, cardEl);
  }

  function dealCard(container, code, small, delayMs) {
    // Creates a face-down card, flies it in, then flips if a code is known.
    var cardEl = makeCard(code, { faceDown: true, small: !!small });
    container.appendChild(cardEl);
    var pr = anim('dealTo', container, cardEl, delayMs || 0);
    if (code) {
      var doFlip = function () { flipCard(cardEl, code); };
      if (pr && typeof pr.then === 'function') pr.then(doFlip, doFlip);
      else setTimeout(doFlip, (delayMs || 0) + 380);
    }
    return cardEl;
  }

  /* ---------------- Seat layout ---------------- */

  function ensureSeats(state) {
    var seats = [];
    for (var k in state.players) {
      if (Object.prototype.hasOwnProperty.call(state.players, k)) seats.push(parseInt(k, 10));
    }
    seats.sort(function (a, b) { return a - b; });
    var you = (state.you === null || state.you === undefined) ? null : state.you;
    var anchor = (you !== null && seats.indexOf(you) >= 0) ? you : seats[0];
    var key = seats.join(',') + '|' + anchor;
    if (key === seatLayoutKey) return false;

    seatLayoutKey = key;
    seatEls = {};
    seatCardKeys = {};
    prevBets = {};
    tagKeys = {};

    var container = el('seats');
    if (!container) return true;
    while (container.firstChild) container.removeChild(container.firstChild);

    var ordered = seats.slice().sort(function (a, b) {
      return ((a - anchor + 8) % 8) - ((b - anchor + 8) % 8);
    });
    var posArr = POS_MAP[ordered.length] || POS_MAP[8];
    var tpl = document.getElementById('tpl-seat');

    for (var i = 0; i < ordered.length; i++) {
      var seat = ordered[i];
      var node;
      if (tpl && tpl.content && tpl.content.firstElementChild) {
        node = tpl.content.firstElementChild.cloneNode(true);
      } else {
        node = document.createElement('div');
        node.className = 'seat';
      }
      node.className = 'seat seat-pos-' + posArr[i];
      node.setAttribute('data-seat', String(seat));
      container.appendChild(node);
      seatEls[seat] = node;
    }
    return true;
  }

  /* ---------------- Seat rendering ---------------- */

  function cardDescs(p) {
    var list = [];
    var i;
    if (Object.prototype.toString.call(p.cards) === '[object Array]') {
      for (i = 0; i < p.cards.length; i++) list.push(p.cards[i]);
    } else {
      var n = parseInt(p.cardCount, 10) || 0;
      for (i = 0; i < n; i++) list.push(null);
    }
    if (Object.prototype.toString.call(p.upCards) === '[object Array]') {
      for (i = 0; i < p.upCards.length; i++) list.push(p.upCards[i]);
    }
    return list; // array of code|null
  }

  function rebuildCards(container, descs, small, animate) {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (descs.length && animate) snd('deal');
    for (var i = 0; i < descs.length; i++) {
      var code = descs[i];
      if (animate) {
        dealCard(container, code, small, i * 90);
      } else {
        container.appendChild(makeCard(code, { faceDown: !code, small: small }));
      }
    }
  }

  function renderSeatCards(seat, p, mode) {
    var seatEl = seatEls[seat];
    if (!seatEl) return;
    var container = seatEl.querySelector('.seat-cards');
    if (!container) return;

    var descs = cardDescs(p);
    var keys = [];
    for (var i = 0; i < descs.length; i++) keys.push(descs[i] ? descs[i] : 'B');
    var old = seatCardKeys[seat] || [];
    var small = (youSeat === null) ? true : (seat !== youSeat);

    if (mode === 'initial') {
      rebuildCards(container, descs, small, false);
    } else if (mode === 'newhand') {
      rebuildCards(container, descs, small, true);
    } else {
      // diff mode
      var children = container.children;
      var compatible = (old.length <= keys.length) && (children.length === old.length);
      if (compatible) {
        for (var j = 0; j < old.length; j++) {
          if (old[j] === keys[j]) continue;
          if (old[j] === 'B' && keys[j] !== 'B') continue; // reveal
          compatible = false;
          break;
        }
      }
      if (!compatible) {
        rebuildCards(container, descs, small, false);
      } else {
        var revealed = false;
        for (var r = 0; r < old.length; r++) {
          if (old[r] === 'B' && keys[r] !== 'B') {
            flipCard(children[r], descs[r]);
            revealed = true;
          }
        }
        if (revealed) snd('flip');
        if (keys.length > old.length) {
          snd('deal');
          for (var a = old.length; a < keys.length; a++) {
            dealCard(container, descs[a], small, (a - old.length) * 90);
          }
        }
      }
    }
    seatCardKeys[seat] = keys;
  }

  function actionTagText(p) {
    var a = p.lastAction;
    if (!a) return '';
    if (a === 'draw') {
      if (p.drawCount === 0) return 'STAND PAT';
      if (p.drawCount > 0) return 'DRAW ' + p.drawCount;
      return 'DRAW';
    }
    var map = {
      fold: 'FOLD', check: 'CHECK', call: 'CALL', bet: 'BET', raise: 'RAISE',
      allin: 'ALL-IN', blind: 'BLIND', ante: 'ANTE', bringin: 'BRING-IN'
    };
    return map[a] || String(a).toUpperCase();
  }

  /*
   * Set (or clear, with an empty string) a seat's action badge. An empty tag
   * is faded out by the .seat-action-tag:empty rule, which is how the badges
   * disappear when a betting round ends. Passing a null `action` updates the
   * label silently - used when re-rendering rather than reacting to a move.
   */
  function setActionTag(seat, text, action) {
    var seatEl = seatEls[seat];
    if (!seatEl) return;
    var tag = seatEl.querySelector('.seat-action-tag');
    if (!tag) return;
    if (tag.textContent === text) return;
    tag.textContent = text;
    if (!text) return;
    // Replay the pop-in for the new label.
    tag.style.animation = 'none';
    void tag.offsetWidth;
    tag.style.animation = '';
    // Animate the info pill rather than the whole seat: shaking/scaling the
    // seat would drag the player's cards around with it.
    var pill = seatEl.querySelector('.seat-info') || seatEl;
    if (action === 'fold') { snd('fold'); anim('shake', pill); }
    else if (action === 'check') snd('check');
    else if (action === 'allin') { snd('allin'); anim('pulse', pill); }
  }

  function updateSeat(seat, p, state, mode, winnerSet) {
    var seatEl = seatEls[seat];
    if (!seatEl) return;

    seatEl.classList.toggle('folded', !!p.folded);
    seatEl.classList.toggle('all-in', !!p.allIn);
    seatEl.classList.toggle('out', !!p.out);
    seatEl.classList.toggle('sitting-out', !!p.sittingOut);
    seatEl.classList.toggle('is-you', seat === youSeat);
    var acting = (state.actionSeat === seat) && (state.phase === 'acting' || state.phase === 'drawing');
    seatEl.classList.toggle('acting', acting);
    seatEl.classList.toggle('winner', !!winnerSet[seat]);

    var av = seatEl.querySelector('.avatar-emoji');
    if (av) av.textContent = p.avatar || (p.isBot ? '🤖' : '🙂');
    var nm = seatEl.querySelector('.seat-name');
    if (nm) nm.textContent = p.name || '';
    var ch = seatEl.querySelector('.seat-chips');
    if (ch) ch.textContent = p.allIn ? 'ALL-IN' : UI.formatChips(p.chips);

    var db = seatEl.querySelector('.dealer-button');
    if (db) db.style.display = (state.dealerSeat === seat) ? '' : 'none';

    // bet stack
    var bet = parseInt(p.betThisStreet, 10) || 0;
    var was = (seat in prevBets) ? prevBets[seat] : -1;
    if (bet !== was) {
      var betEl = seatEl.querySelector('.seat-bet');
      if (betEl) {
        while (betEl.firstChild) betEl.removeChild(betEl.firstChild);
        if (bet > 0) betEl.appendChild(UI.chipStack(bet));
      }
      if (mode === 'diff' && bet > was && was >= 0) {
        snd('chip');
        anim('chipsToPot', seatEl);
      }
    }
    prevBets[seat] = bet;

    // Action tag. The key includes hand + street, so when a betting round ends
    // (the engine clears lastAction) the badge is cleared too instead of
    // lingering into the next round and reading as a fresh move.
    var tk = state.handNumber + '.' + state.street + '.' + (p.lastAction || '') +
      '.' + bet + '.' + (p.drawCount === null ? '' : p.drawCount);
    if (tagKeys[seat] !== tk) {
      tagKeys[seat] = tk;
      setActionTag(seat, actionTagText(p), mode === 'diff' ? p.lastAction : null);
    }

    renderSeatCards(seat, p, mode);
  }

  /* ---------------- Board & pot ---------------- */

  /*
   * Five fixed board slots. Appending cards straight into #board made the
   * row grow as each street landed, sliding the already-dealt cards sideways
   * (the board is centre-aligned). Dealing into permanent slots keeps every
   * community card anchored for the whole hand.
   */
  function ensureBoardSlots(container) {
    if (container.childElementCount === 5) {
      var allSlots = true;
      for (var c = 0; c < 5; c++) {
        if (!container.children[c].classList.contains('board-slot')) { allSlots = false; break; }
      }
      if (allSlots) return;
    }
    while (container.firstChild) container.removeChild(container.firstChild);
    for (var i = 0; i < 5; i++) {
      var slot = document.createElement('div');
      slot.className = 'board-slot';
      container.appendChild(slot);
    }
  }

  function renderBoard(state, mode) {
    var container = el('board');
    if (!container) return;
    var board = state.board || [];

    // Only hold'em has community cards; keep the element empty otherwise so
    // the #board:empty rule collapses it.
    if (state.variant !== 'holdem') {
      if (container.childElementCount) {
        while (container.firstChild) container.removeChild(container.firstChild);
      }
      boardKeys = [];
      return;
    }

    ensureBoardSlots(container);
    var slots = container.children;

    var resync = mode !== 'diff' || board.length < boardKeys.length;
    if (!resync) {
      for (var i = 0; i < boardKeys.length; i++) {
        if (boardKeys[i] !== board[i]) { resync = true; break; }
      }
    }
    if (resync) {
      for (var j = 0; j < 5; j++) {
        var slot = slots[j];
        while (slot.firstChild) slot.removeChild(slot.firstChild);
        if (board[j]) slot.appendChild(makeCard(board[j], {}));
      }
    } else if (board.length > boardKeys.length) {
      snd('deal');
      for (var a = boardKeys.length; a < board.length; a++) {
        dealCard(slots[a], board[a], false, (a - boardKeys.length) * 180);
      }
    }
    boardKeys = board.slice();
  }

  function renderPot(state, mode) {
    var total = parseInt(state.potTotal, 10) || 0;
    if (total === lastPotTotal && mode === 'diff') return;
    var label = el('pot-label');
    if (label) label.textContent = total > 0 ? ('Pot ' + UI.formatChips(total)) : '';
    var chips = el('pot-chips');
    if (chips) {
      while (chips.firstChild) chips.removeChild(chips.firstChild);
      if (total > 0) chips.appendChild(UI.chipStack(total));
      if (mode === 'diff' && total > lastPotTotal && lastPotTotal >= 0) anim('pulse', chips);
    }
    lastPotTotal = total;
  }

  /* ---------------- Banner / countdown ---------------- */

  function showBanner(text, ms) {
    var b = el('table-banner');
    if (!b) return;
    if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = 0; }
    b.textContent = text;
    b.classList.remove('hidden');
    b.classList.add('show');
    if (ms) {
      bannerTimer = setTimeout(hideBanner, ms);
    }
  }

  function hideBanner() {
    var b = el('table-banner');
    if (!b) return;
    if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = 0; }
    b.classList.remove('show');
    b.classList.add('hidden');
  }

  function countdownEl() {
    var e = el('next-hand-note');
    if (!e) {
      e = document.createElement('div');
      e.id = 'next-hand-note';
      e.style.cssText = 'position:absolute;left:50%;bottom:-2.2em;transform:translateX(-50%);' +
        'font-size:13px;opacity:.85;white-space:nowrap;pointer-events:none;color:#e8e2ce;text-shadow:0 1px 3px rgba(0,0,0,.7);';
      var center = el('table-center') || el('poker-table');
      if (center) center.appendChild(e);
    }
    return e;
  }

  function startCountdown(atMs) {
    stopCountdown();
    var e = countdownEl();
    var tick = function () {
      var left = Math.ceil((atMs - Date.now()) / 1000);
      if (left <= 0) {
        e.textContent = 'Dealing…';
      } else {
        e.textContent = 'Next hand in ' + left + '…';
      }
    };
    tick();
    countdownIv = setInterval(tick, 300);
  }

  function stopCountdown() {
    if (countdownIv) { clearInterval(countdownIv); countdownIv = 0; }
    var e = el('next-hand-note');
    if (e) e.textContent = '';
  }

  /* ---------------- HUD ---------------- */

  function variantOf(state) {
    if (cfg && cfg.variant) return cfg.variant;
    var s = state.streetName || '';
    if (s === 'predraw' || s === 'postdraw') return 'draw';
    if (s === 'second' || s === 'third' || s === 'fourth' || s === 'fifth') return 'stud';
    return 'holdem';
  }

  function updateHud(state) {
    var v = el('hud-variant');
    if (v) v.textContent = VARIANT_NAMES[variantOf(state)] || '';
    var h = el('hud-hand');
    if (h) h.textContent = 'Hand #' + (state.handNumber || 1);
    var b = el('hud-blinds');
    if (b) {
      if (cfg && variantOf(state) === 'stud') {
        b.textContent = 'Ante ' + UI.formatChips(cfg.ante || 0);
      } else if (cfg) {
        b.textContent = 'Blinds ' + UI.formatChips(cfg.smallBlind || 0) + '/' + UI.formatChips((cfg.smallBlind || 0) * 2);
      } else {
        b.textContent = '';
      }
    }
  }

  /* ---------------- Turn timer ring ---------------- */

  function clearTimerRings() {
    if (timerRAF) { cancelAnimationFrame(timerRAF); timerRAF = 0; }
    for (var s in seatEls) {
      if (!Object.prototype.hasOwnProperty.call(seatEls, s)) continue;
      var ring = seatEls[s].querySelector('.timer-ring');
      if (ring) {
        ring.classList.remove('active', 'low');
        ring.style.setProperty('--t', '1');
      }
    }
  }

  function updateTimer(state) {
    clearTimerRings();
    var deadline = state.actionDeadline || 0;
    var seat = state.actionSeat;
    if (!(deadline > 0) || seat === null || seat === undefined) return;
    if (state.phase !== 'acting' && state.phase !== 'drawing') return;
    var seatEl = seatEls[seat];
    if (!seatEl) return;
    var ring = seatEl.querySelector('.timer-ring');
    if (!ring) return;
    ring.classList.add('active');
    var limitMs = ((cfg && cfg.turnTimeLimit) ? cfg.turnTimeLimit : 45) * 1000;
    if (limitMs <= 0) limitMs = 45000;

    var frame = function () {
      if (!ring.classList.contains('active')) return;
      var t = (deadline - Date.now()) / limitMs;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      ring.style.setProperty('--t', t.toFixed(3));
      ring.classList.toggle('low', t < 0.25);
      if (t > 0) timerRAF = requestAnimationFrame(frame);
    };
    timerRAF = requestAnimationFrame(frame);
  }

  /* ---------------- Action bar ---------------- */

  function hideBar() {
    var bar = el('action-bar');
    if (bar) bar.classList.add('hidden');
    var sizer = bar ? bar.querySelector('.bet-sizer') : null;
    if (sizer) sizer.classList.add('hidden');
    if (bar) bar.classList.remove('sizing');
    var help = bar ? bar.querySelector('.draw-help') : null;
    if (help) help.classList.add('hidden');
    lastBarKey = '';
    barBtns = {};
    drawSelectable = false;
  }

  function clearYourSelection() {
    selected = {};
    var seatEl = seatEls[youSeat];
    if (seatEl) {
      var cards = seatEl.querySelectorAll('.seat-cards .card.selected');
      for (var i = 0; i < cards.length; i++) cards[i].classList.remove('selected');
    }
  }

  function mkBtn(cls, text, handler) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ab-btn ' + cls;
    b.textContent = text;
    b.addEventListener('click', handler);
    return b;
  }

  function submitAction(action, amount, discards) {
    if (submitting || !session) return;
    submitting = true;
    hideBar();
    drawSelectable = false;
    var body = { gameId: session.gameId, action: action };
    if (amount !== null && amount !== undefined) body.amount = amount;
    if (discards) body.discards = discards;

    if (action === 'fold') snd('fold');
    else if (action === 'check') snd('check');
    else if (action === 'call' || action === 'bet' || action === 'raise') snd('chip');
    else snd('click');

    Api.call('action.php', body).then(function (payload) {
      submitting = false;
      if (payload && typeof payload.v === 'number') Api.poll.setSince(payload.v);
      if (payload && payload.state) render(payload.state);
      Api.poll.kick();
    }).catch(function (err) {
      submitting = false;
      UI.toast(err.message || 'That action was not accepted', 'bad');
      // Re-show the bar from the last known state (poll will correct us if stale).
      if (prev) updateActionBar(prev, true);
      Api.poll.kick();
    });
  }

  function openSizer(state, kind) {
    var bar = el('action-bar');
    if (!bar) return;
    var legal = state.legal || {};
    var maxTo = parseInt(legal.maxTo, 10) || 0;
    var minTo = (kind === 'bet') ? (parseInt(legal.minBet, 10) || 1) : (parseInt(legal.minRaiseTo, 10) || 1);
    if (minTo > maxTo) minTo = maxTo;

    var sizer = bar.querySelector('.bet-sizer');
    if (!sizer) return;
    var slider = sizer.querySelector('.sizer-slider');
    var amountEl = sizer.querySelector('.sizer-amount');
    var quick = sizer.querySelector('.sizer-quick');
    var confirm = sizer.querySelector('.sizer-confirm');
    var cancel = sizer.querySelector('.sizer-cancel');

    var you = state.players[String(youSeat)] || {};
    var myBet = parseInt(you.betThisStreet, 10) || 0;
    var callAmt = parseInt(legal.callAmount, 10) || 0;
    var pot = parseInt(state.potTotal, 10) || 0;

    function clamp(n) {
      n = Math.round(n);
      if (n < minTo) n = minTo;
      if (n > maxTo) n = maxTo;
      return n;
    }
    function potFraction(frac) {
      // raise-to = my current bet + call + fraction of (pot after my call)
      return clamp(myBet + callAmt + (pot + callAmt) * frac);
    }
    function setVal(n) {
      n = clamp(n);
      slider.value = String(n);
      amountEl.textContent = UI.formatChips(n);
      confirm.textContent = (kind === 'bet' ? 'Bet ' : 'Raise to ') + UI.formatChips(n);
      confirm.disabled = false;
    }

    slider.min = String(minTo);
    slider.max = String(maxTo);
    slider.step = '1';
    slider.oninput = function () { setVal(parseInt(slider.value, 10) || minTo); };

    while (quick.firstChild) quick.removeChild(quick.firstChild);
    var unit = (cfg && cfg.smallBlind) ? cfg.smallBlind * 2 : Math.max(1, Math.round((maxTo - minTo) / 20));
    var quickDefs = [
      { label: '−', fn: function () { setVal((parseInt(slider.value, 10) || minTo) - unit); } },
      { label: 'Min', fn: function () { setVal(minTo); } },
      { label: '½ Pot', fn: function () { setVal(potFraction(0.5)); } },
      { label: '¾ Pot', fn: function () { setVal(potFraction(0.75)); } },
      { label: 'Pot', fn: function () { setVal(potFraction(1)); } },
      { label: 'All-In', fn: function () { setVal(maxTo); } },
      { label: '+', fn: function () { setVal((parseInt(slider.value, 10) || minTo) + unit); } }
    ];
    for (var i = 0; i < quickDefs.length; i++) {
      (function (def) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = def.label;
        b.addEventListener('click', function () { snd('click'); def.fn(); });
        quick.appendChild(b);
      })(quickDefs[i]);
    }

    confirm.onclick = function () {
      var v = clamp(parseInt(slider.value, 10) || minTo);
      submitAction(kind, v);
    };
    cancel.onclick = function () {
      sizer.classList.add('hidden');
      bar.classList.remove('sizing');
    };

    setVal(minTo);
    sizer.classList.remove('hidden');
    bar.classList.add('sizing');
  }

  function buildBetBar(state) {
    var bar = el('action-bar');
    if (!bar) return;
    var buttons = bar.querySelector('.ab-buttons');
    var legal = state.legal || {};
    var actions = legal.actions || [];
    var you = state.players[String(youSeat)] || {};
    var chips = parseInt(you.chips, 10) || 0;
    var callAmt = parseInt(legal.callAmount, 10) || 0;
    var maxTo = parseInt(legal.maxTo, 10) || 0;

    while (buttons.firstChild) buttons.removeChild(buttons.firstChild);
    barBtns = {};

    if (actions.indexOf('fold') >= 0) {
      barBtns.fold = mkBtn('ab-fold', 'Fold', function () { submitAction('fold'); });
      buttons.appendChild(barBtns.fold);
    }
    if (actions.indexOf('check') >= 0) {
      barBtns.check = mkBtn('ab-check', 'Check', function () { submitAction('check'); });
      buttons.appendChild(barBtns.check);
    }
    if (actions.indexOf('call') >= 0) {
      var callLabel = (callAmt >= chips) ? 'Call All-In' : ('Call ' + UI.formatChips(callAmt));
      barBtns.call = mkBtn('ab-call', callLabel, function () { submitAction('call'); });
      buttons.appendChild(barBtns.call);
    }
    if (actions.indexOf('bet') >= 0) {
      barBtns.bet = mkBtn('ab-bet', 'Bet', function () { snd('click'); openSizer(state, 'bet'); });
      buttons.appendChild(barBtns.bet);
    }
    if (actions.indexOf('raise') >= 0 && legal.canRaise !== false) {
      barBtns.raise = mkBtn('ab-raise', 'Raise', function () { snd('click'); openSizer(state, 'raise'); });
      buttons.appendChild(barBtns.raise);
    }
    // all-in shortcut
    if (maxTo > 0 && (actions.indexOf('bet') >= 0 || (actions.indexOf('raise') >= 0 && legal.canRaise !== false))) {
      var allinKind = actions.indexOf('bet') >= 0 ? 'bet' : 'raise';
      barBtns.allin = mkBtn('ab-allin', 'All-In ' + UI.formatChips(maxTo), function () {
        snd('allin');
        submitAction(allinKind, maxTo);
      });
      buttons.appendChild(barBtns.allin);
    }

    var sizer = bar.querySelector('.bet-sizer');
    if (sizer) sizer.classList.add('hidden');
    bar.classList.remove('sizing');
    var help = bar.querySelector('.draw-help');
    if (help) help.classList.add('hidden');
    bar.classList.remove('hidden');
  }

  function updateDrawButtons() {
    var n = 0;
    for (var k in selected) { if (selected[k]) n++; }
    if (barBtns.discard) {
      barBtns.discard.textContent = n > 0 ? ('Discard ' + n) : 'Discard';
      barBtns.discard.disabled = n === 0;
    }
  }

  function buildDrawBar(state) {
    var bar = el('action-bar');
    if (!bar) return;
    var buttons = bar.querySelector('.ab-buttons');
    while (buttons.firstChild) buttons.removeChild(buttons.firstChild);
    barBtns = {};
    selected = {};
    drawSelectable = true;

    barBtns.stand = mkBtn('ab-check', 'Stand Pat', function () {
      submitAction('draw', null, []);
    });
    buttons.appendChild(barBtns.stand);

    barBtns.discard = mkBtn('ab-bet', 'Discard', function () {
      var codes = [];
      for (var k in selected) { if (selected[k]) codes.push(k); }
      if (codes.length === 0) return;
      submitAction('draw', null, codes);
    });
    barBtns.discard.disabled = true;
    buttons.appendChild(barBtns.discard);

    var sizer = bar.querySelector('.bet-sizer');
    if (sizer) sizer.classList.add('hidden');
    bar.classList.remove('sizing');
    var help = bar.querySelector('.draw-help');
    if (help) help.classList.remove('hidden');
    bar.classList.remove('hidden');
  }

  function updateActionBar(state, force) {
    var yourTurn = youSeat !== null &&
      state.actionSeat === youSeat &&
      (state.phase === 'acting' || state.phase === 'drawing') &&
      !!state.legal && !submitting;

    if (!yourTurn) { hideBar(); return; }

    var isDraw = state.phase === 'drawing' ||
      (state.legal.actions && state.legal.actions.indexOf('draw') >= 0);
    var barKey = state.handNumber + '.' + state.street + '.' + state.phase + '.' + JSON.stringify(state.legal || {});
    if (!force && barKey === lastBarKey) return; // keep sizer/selection state across polls
    lastBarKey = barKey;

    if (isDraw) buildDrawBar(state);
    else buildBetBar(state);
  }

  /* ---------------- Results / showdown / hand over ---------------- */

  function winnerSetOf(state) {
    var set = {};
    if (state.results && state.results.pots) {
      for (var i = 0; i < state.results.pots.length; i++) {
        var ws = state.results.pots[i].winners || [];
        for (var j = 0; j < ws.length; j++) set[ws[j]] = 1;
      }
    }
    return set;
  }

  function resultText(state) {
    var r = state.results;
    if (!r || !r.pots || !r.pots.length) return '';
    var main = r.pots[0];
    var names = [];
    var winners = main.winners || [];
    for (var i = 0; i < winners.length; i++) {
      var p = state.players[String(winners[i])];
      names.push(p ? p.name : ('Seat ' + winners[i]));
    }
    var txt = names.join(' & ') + (winners.length > 1 ? ' split ' : ' wins ') + UI.formatChips(main.amount || 0);
    if (r.reason === 'showdown' && r.hands && winners.length) {
      var h = r.hands[String(winners[0])];
      if (h && h.rankName) txt += ' — ' + h.rankName;
    }
    return txt;
  }

  function markWinningCards(state) {
    var r = state.results;
    if (!r || r.reason !== 'showdown' || !r.hands) return;
    var winSet = winnerSetOf(state);
    var winningCodes = {};
    for (var seat in winSet) {
      if (!Object.prototype.hasOwnProperty.call(winSet, seat)) continue;
      var h = r.hands[String(seat)];
      if (h && h.best5) {
        for (var i = 0; i < h.best5.length; i++) winningCodes[h.best5[i]] = 1;
      }
    }
    var handNo = state.handNumber;
    setTimeout(function () {
      // bail if the hand already moved on
      if (!prev || prev.handNumber !== handNo || !prev.results) return;
      var cards = document.querySelectorAll('#board .card, #seats .seat-cards .card');
      for (var c = 0; c < cards.length; c++) {
        var code = cards[c].getAttribute('data-card');
        if (code && winningCodes[code]) cards[c].classList.add('winning');
        else cards[c].classList.add('dimmed');
      }
    }, 750);
  }

  function floatNet(seat, delta) {
    var seatEl = seatEls[seat];
    if (!seatEl || !delta) return;
    var f = document.createElement('div');
    f.className = delta > 0 ? 'net-float net-pos' : 'net-float net-neg';
    f.textContent = (delta > 0 ? '+' : '') + UI.formatChips(delta);
    f.style.cssText = 'position:absolute;left:50%;top:-8px;transform:translate(-50%,0);' +
      'font-weight:700;font-size:15px;pointer-events:none;z-index:40;opacity:1;' +
      'transition:transform 1.8s ease-out,opacity 1.8s ease-out;' +
      'text-shadow:0 1px 3px rgba(0,0,0,.8);color:' + (delta > 0 ? '#5ad46e' : '#e05555') + ';';
    seatEl.appendChild(f);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        f.style.transform = 'translate(-50%,-46px)';
        f.style.opacity = '0';
      });
    });
    setTimeout(function () {
      if (f.parentNode) f.parentNode.removeChild(f);
    }, 2200);
  }

  function handleResults(state) {
    if (!state.results) return;
    if (resultsShownFor === state.handNumber) return;
    resultsShownFor = state.handNumber;

    var r = state.results;
    showBanner(resultText(state), 0); // persistent until next hand

    if (r.reason === 'showdown') markWinningCards(state);

    // pot award animation + celebration
    var delayBase = (r.reason === 'showdown') ? 900 : 300;
    var pots = r.pots || [];
    for (var i = 0; i < pots.length; i++) {
      var winners = pots[i].winners || [];
      for (var j = 0; j < winners.length; j++) {
        (function (seat, share, delay) {
          setTimeout(function () {
            var seatEl = seatEls[seat];
            if (seatEl) anim('potToSeat', seatEl, share);
          }, delay);
        })(winners[j], pots[i].share || Math.floor((pots[i].amount || 0) / Math.max(1, winners.length)), delayBase + i * 350 + j * 150);
      }
    }
    setTimeout(function () {
      snd('win');
      var table = el('poker-table');
      if (table) anim('confetti', table);
    }, delayBase);

    // net chip floaters
    if (r.netChips) {
      setTimeout(function () {
        for (var seat in r.netChips) {
          if (!Object.prototype.hasOwnProperty.call(r.netChips, seat)) continue;
          var d = parseInt(r.netChips[seat], 10) || 0;
          if (d !== 0) floatNet(parseInt(seat, 10), d);
        }
      }, delayBase + 500);
    }
  }

  /* ---------------- Game over ---------------- */

  function showStandings(state) {
    var wrap = document.createElement('div');
    wrap.className = 'standings';

    var h = document.createElement('h2');
    h.textContent = 'Game over';
    wrap.appendChild(h);

    var seats = [];
    for (var k in state.players) {
      if (Object.prototype.hasOwnProperty.call(state.players, k)) {
        seats.push({ seat: parseInt(k, 10), p: state.players[k] });
      }
    }
    seats.sort(function (a, b) { return (b.p.chips || 0) - (a.p.chips || 0); });

    var list = document.createElement('ol');
    list.className = 'standings-list';
    for (var i = 0; i < seats.length; i++) {
      var li = document.createElement('li');
      var nm = document.createElement('span');
      nm.className = 'st-name';
      nm.textContent = (seats[i].p.avatar ? seats[i].p.avatar + ' ' : '') + (seats[i].p.name || '');
      li.appendChild(nm);
      var ch = document.createElement('span');
      ch.className = 'st-chips';
      ch.textContent = UI.formatChips(seats[i].p.chips || 0);
      li.appendChild(ch);
      if (i === 0) li.className = 'st-winner';
      list.appendChild(li);
    }
    wrap.appendChild(list);

    var row = document.createElement('div');
    row.className = 'standings-actions';

    if (!session || session.isHost !== false) {
      var again = document.createElement('button');
      again.type = 'button';
      again.className = 'btn btn-primary';
      again.textContent = 'Play Again';
      again.addEventListener('click', function () {
        again.disabled = true;
        Api.call('restart.php', { gameId: session.gameId }).then(function () {
          Api.poll.kick();
        }).catch(function (err) {
          again.disabled = false;
          UI.toast(err.message || 'Could not restart', 'bad');
        });
      });
      row.appendChild(again);
    } else {
      var waitNote = document.createElement('p');
      waitNote.className = 'standings-wait';
      waitNote.textContent = 'Waiting for the host to start a rematch…';
      wrap.appendChild(waitNote);
    }

    var leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'btn btn-ghost';
    leaveBtn.textContent = 'Leave table';
    leaveBtn.addEventListener('click', function () {
      Api.call('leave.php', { gameId: session.gameId }).catch(function () { /* leave anyway */ })
        .then(function () { exitToHome(); });
    });
    row.appendChild(leaveBtn);
    wrap.appendChild(row);

    UI.modal(wrap, { dismissible: false });
  }

  function updateGameOver(state) {
    if (state.phase === 'game_over') {
      if (!gameOverShown) {
        gameOverShown = true;
        setTimeout(function () {
          if (prev && prev.phase === 'game_over') showStandings(prev);
        }, 1200);
      }
    } else if (gameOverShown) {
      gameOverShown = false;
      UI.modal(null);
    }
  }

  /* ---------------- Log & chat ---------------- */

  function updateLogBadge() {
    var btn = el('btn-log');
    if (!btn) return;
    var badge = el('log-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'log-badge';
      badge.style.cssText = 'display:none;background:#d33;color:#fff;border-radius:9px;' +
        'font-size:10px;line-height:1;padding:2px 5px;margin-left:3px;vertical-align:top;font-weight:700;';
      btn.appendChild(badge);
    }
    if (unread > 0 && !drawerOpen) {
      badge.textContent = unread > 9 ? '9+' : String(unread);
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  function renderLog(state) {
    var log = state.log || [];
    var last = log.length ? log[log.length - 1] : null;
    var sig = log.length + '|' + (last ? (last.ms + ':' + last.msg) : '');
    if (sig === lastLogSig) return;
    var wasPrimed = lastLogSig !== '';
    lastLogSig = sig;

    // unread chat counting (by timestamp); don't count history on first render
    var maxMs = lastLogMs;
    for (var i = 0; i < log.length; i++) {
      var entry = log[i];
      var ms = entry.ms || 0;
      if (wasPrimed && ms > lastLogMs && entry.t === 'chat' && !drawerOpen) unread++;
      if (ms > maxMs) maxMs = ms;
    }
    lastLogMs = maxMs;
    updateLogBadge();

    var container = el('log-entries');
    if (!container) return;
    var nearBottom = (container.scrollHeight - container.scrollTop - container.clientHeight) < 60;
    while (container.firstChild) container.removeChild(container.firstChild);

    for (var j = 0; j < log.length; j++) {
      var e = log[j];
      var row = document.createElement('div');
      row.className = 'log-entry log-' + (e.t || 'info');
      if (e.t === 'chat') {
        var who = document.createElement('span');
        who.className = 'log-name';
        var p = (e.seat !== null && e.seat !== undefined) ? state.players[String(e.seat)] : null;
        who.textContent = (p ? p.name : 'Player') + ': ';
        row.appendChild(who);
        var txt = document.createElement('span');
        txt.className = 'log-msg';
        txt.textContent = e.msg || '';
        row.appendChild(txt);
      } else {
        row.textContent = e.msg || '';
      }
      container.appendChild(row);
    }
    if (nearBottom || drawerOpen) container.scrollTop = container.scrollHeight;
  }

  function setDrawer(open) {
    drawerOpen = open;
    var drawer = el('log-drawer');
    if (drawer) {
      drawer.classList.toggle('hidden', !open);
      drawer.classList.toggle('open', open);
    }
    if (open) {
      unread = 0;
      updateLogBadge();
      var container = el('log-entries');
      if (container) container.scrollTop = container.scrollHeight;
    }
  }

  /* ---------------- Sitting out note ---------------- */

  function updateSitout(state) {
    var me = (youSeat !== null) ? state.players[String(youSeat)] : null;
    var note = el('sitout-note');
    var show = !!(me && me.sittingOut && !me.out);
    if (show && !note) {
      note = document.createElement('div');
      note.id = 'sitout-note';
      note.textContent = 'Reconnected — back next hand';
      note.style.cssText = 'position:absolute;top:8px;left:50%;transform:translateX(-50%);' +
        'background:rgba(20,24,32,.9);color:#e8e2ce;padding:6px 14px;border-radius:16px;' +
        'font-size:13px;z-index:50;pointer-events:none;';
      var area = el('table-area') || el('screen-game');
      if (area) area.appendChild(note);
    } else if (!show && note && note.parentNode) {
      note.parentNode.removeChild(note);
    }
  }

  /* ---------------- Poll cadence ---------------- */

  function adjustPollBase(state) {
    var p = state.phase;
    if (p === 'acting' || p === 'drawing' || p === 'runout') Api.poll.setBase(800);
    else if (p === 'showdown' || p === 'hand_over') Api.poll.setBase(1200);
    else Api.poll.setBase(2000);
  }

  /* ---------------- New hand / street transitions ---------------- */

  function onNewHand() {
    hideBanner();
    stopCountdown();
    resultsShownFor = 0;
    lastBarKey = '';
    clearYourSelection();
    // clear result decorations
    var marked = document.querySelectorAll('#screen-game .card.winning, #screen-game .card.dimmed');
    for (var i = 0; i < marked.length; i++) marked[i].classList.remove('winning', 'dimmed');
    for (var s in seatEls) {
      if (Object.prototype.hasOwnProperty.call(seatEls, s)) seatEls[s].classList.remove('winner');
    }
    seatCardKeys = {};
    boardKeys = [];
    var board = el('board');
    if (board) { while (board.firstChild) board.removeChild(board.firstChild); }
  }

  function onStreetChange(state) {
    // chips slide from seats to the pot
    for (var s in prevBets) {
      if (Object.prototype.hasOwnProperty.call(prevBets, s) && prevBets[s] > 0 && seatEls[s]) {
        anim('chipsToPot', seatEls[s]);
      }
    }
    var label = STREET_BANNERS[state.streetName];
    if (label) showBanner(label, 1500);
  }

  /* ---------------- Master render ---------------- */

  function render(state) {
    if (!state || !state.players) return;
    if (state.config) cfg = state.config;

    youSeat = (state.you === null || state.you === undefined) ? null : state.you;

    var initial = !prev;
    var layoutChanged = ensureSeats(state);
    if (layoutChanged) initial = true;
    var newHand = !initial && prev && state.handNumber !== prev.handNumber;

    if (newHand) onNewHand();
    if (!initial && !newHand && prev) {
      if (prev.streetName !== state.streetName) onStreetChange(state);
      if (prev.phase !== 'drawing' && state.phase === 'drawing') showBanner('DRAW', 1600);
    }

    var mode = initial ? 'initial' : (newHand ? 'newhand' : 'diff');
    if (mode === 'initial' && animateFirstRender && state.handNumber === 1 &&
      (state.phase === 'acting' || state.phase === 'drawing')) {
      mode = 'newhand'; // fresh game start from the lobby: animate the first deal
    }
    animateFirstRender = false;
    var winnerSet = winnerSetOf(state);

    for (var k in state.players) {
      if (Object.prototype.hasOwnProperty.call(state.players, k)) {
        updateSeat(parseInt(k, 10), state.players[k], state, mode, winnerSet);
      }
    }

    renderBoard(state, mode);
    renderPot(state, mode);
    updateHud(state);

    // your-turn ding + highlight
    var turnKey = state.handNumber + '.' + state.street + '.' + state.phase + '.' + state.actionSeat;
    if (turnKey !== lastTurnKey) {
      lastTurnKey = turnKey;
      if (youSeat !== null && state.actionSeat === youSeat &&
        (state.phase === 'acting' || state.phase === 'drawing') && mode !== 'initial') {
        snd('turn');
        // Pulse just the name/chips pill; the .acting gold ring is the real
        // highlight and the cards must not move.
        if (seatEls[youSeat]) {
          anim('pulse', seatEls[youSeat].querySelector('.seat-info') || seatEls[youSeat]);
        }
      }
    }

    if (state.results) handleResults(state);
    if (!state.results && !newHand && mode === 'diff' && prev && prev.results) {
      // hand advanced without a handNumber-based clear (defensive)
      onNewHand();
    }

    if (state.phase === 'hand_over' && state.autoAdvanceAt > 0) startCountdown(state.autoAdvanceAt);
    else if (state.phase !== 'hand_over') stopCountdown();

    updateGameOver(state);
    updateActionBar(state, mode !== 'diff');
    updateTimer(state);
    renderLog(state);
    updateSitout(state);
    adjustPollBase(state);

    prev = state;
  }

  /* ---------------- Leaving ---------------- */

  function exitToHome(msg) {
    Api.poll.stop();
    stopCountdown();
    if (timerRAF) { cancelAnimationFrame(timerRAF); timerRAF = 0; }
    UI.modal(null);
    if (msg) UI.toast(msg, 'warn');
    if (window.App && typeof App.clearSession === 'function') {
      App.clearSession();
    } else {
      try { localStorage.removeItem('poker.session'); } catch (e) { /* ignore */ }
    }
    window.location.href = window.location.pathname;
  }

  /* ---------------- One-time event wiring ---------------- */

  function bind() {
    if (bound) return;
    bound = true;

    var btnSound = el('btn-sound');
    if (btnSound) {
      var syncIcon = function () {
        var muted = !!(window.Sound && Sound.muted);
        btnSound.textContent = muted ? '🔇' : '🔊';
      };
      syncIcon();
      btnSound.addEventListener('click', function () {
        if (window.Sound) {
          try { Sound.muted = !Sound.muted; } catch (e) { /* ignore */ }
        }
        syncIcon();
        snd('click');
        // re-append badge-less icon shouldn't nuke badge — badge lives on btn-log, safe
      });
    }

    var btnLog = el('btn-log');
    if (btnLog) btnLog.addEventListener('click', function () { setDrawer(!drawerOpen); });
    var btnLogClose = el('btn-log-close');
    if (btnLogClose) btnLogClose.addEventListener('click', function () { setDrawer(false); });

    var btnLeave = el('btn-leave-game');
    if (btnLeave) {
      btnLeave.addEventListener('click', function () {
        UI.confirm('Leave the game? You can rejoin with the same code while it lasts.').then(function (yes) {
          if (!yes) return;
          Api.call('leave.php', { gameId: session.gameId }).catch(function () { /* leave anyway */ })
            .then(function () { exitToHome(); });
        });
      });
    }

    var chatForm = el('chat-form');
    if (chatForm) {
      chatForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var input = el('chat-input');
        var msg = input ? input.value.trim() : '';
        if (!msg) return;
        if (msg.length > 200) msg = msg.slice(0, 200);
        if (input) input.value = '';
        Api.call('chat.php', { gameId: session.gameId, message: msg }).then(function () {
          Api.poll.kick();
        }).catch(function (err) {
          UI.toast(err.message || 'Message not sent', 'bad');
        });
      });
    }

    // draw-phase card selection (delegated)
    var seatsEl = el('seats');
    if (seatsEl) {
      seatsEl.addEventListener('click', function (ev) {
        if (!drawSelectable || youSeat === null) return;
        var mySeat = seatEls[youSeat];
        if (!mySeat) return;
        var node = ev.target;
        while (node && node !== seatsEl && !(node.classList && node.classList.contains('card'))) {
          node = node.parentNode;
        }
        if (!node || node === seatsEl) return;
        if (!mySeat.contains(node)) return;
        var code = node.getAttribute('data-card');
        if (!code) return;
        if (selected[code]) {
          delete selected[code];
          node.classList.remove('selected');
        } else {
          selected[code] = true;
          node.classList.add('selected');
        }
        snd('click');
        updateDrawButtons();
      });
    }

    // keyboard shortcuts
    document.addEventListener('keydown', function (ev) {
      var screen = el('screen-game');
      if (!screen || !screen.classList.contains('active')) return;
      if (UI.isModalOpen && UI.isModalOpen()) return;
      var t = ev.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      var key = (ev.key || '').toLowerCase();
      if (key === 'f' && barBtns.fold) { barBtns.fold.click(); }
      else if (key === 'c' && (barBtns.check || barBtns.call)) { (barBtns.check || barBtns.call).click(); }
      else if (key === 'r' && (barBtns.raise || barBtns.bet)) { (barBtns.raise || barBtns.bet).click(); }
      else if (key === 'a' && barBtns.allin) { barBtns.allin.click(); }
    });
  }

  /* ---------------- Reset + entry ---------------- */

  function resetAll() {
    prev = null;
    youSeat = null;
    seatEls = {};
    seatLayoutKey = '';
    seatCardKeys = {};
    prevBets = {};
    tagKeys = {};
    boardKeys = [];
    lastPotTotal = -1;
    submitting = false;
    lastBarKey = '';
    lastTurnKey = '';
    barBtns = {};
    selected = {};
    drawSelectable = false;
    resultsShownFor = 0;
    gameOverShown = false;
    animateFirstRender = false;
    unread = 0;
    lastLogSig = '';
    lastLogMs = 0;
    hideBanner();
    stopCountdown();
    hideBar();
    setDrawer(false);
    if (timerRAF) { cancelAnimationFrame(timerRAF); timerRAF = 0; }

    var seatsEl = el('seats');
    if (seatsEl) { while (seatsEl.firstChild) seatsEl.removeChild(seatsEl.firstChild); }
    var board = el('board');
    if (board) { while (board.firstChild) board.removeChild(board.firstChild); }
    var potChips = el('pot-chips');
    if (potChips) { while (potChips.firstChild) potChips.removeChild(potChips.firstChild); }
    var potLabel = el('pot-label');
    if (potLabel) potLabel.textContent = '';
    var logC = el('log-entries');
    if (logC) { while (logC.firstChild) logC.removeChild(logC.firstChild); }
  }

  /**
   * Enter the game screen.
   * @param sess {gameId, token, code, isHost?}
   * @param initialPayload optional {v, state, status} from state.php (reconnect fast path)
   * @param config optional game config (from lobby) for blinds/timer display
   */
  function enter(sess, initialPayload, config) {
    session = sess;
    Api.setToken(session.token);
    if (config) cfg = config;
    bind();
    resetAll();
    UI.show('screen-game');

    var sinceV = 0;
    if (initialPayload && initialPayload.state) {
      if (typeof initialPayload.v === 'number') sinceV = initialPayload.v;
      render(initialPayload.state);
    } else {
      animateFirstRender = true;
    }

    Api.poll.setBase(1000);
    Api.poll.onFatal = function (err) {
      exitToHome(err && err.message ? err.message : 'Disconnected from the game');
    };
    Api.poll.start('state.php', { gameId: session.gameId, since: sinceV }, function (payload) {
      if (payload && payload.state) render(payload.state);
    });
  }

  window.Game = {
    enter: enter,
    render: render
  };
})();
