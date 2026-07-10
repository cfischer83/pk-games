/* ui.js — window.UI: toast queue, modal, confirm, chip stacks, formatting, screen switch. */
(function () {
  'use strict';

  /* ---------------- Toast queue ---------------- */

  var toastQueue = [];
  var toastShowing = false;

  function nextToast() {
    var el = document.getElementById('toast');
    if (!el) { toastQueue = []; toastShowing = false; return; }
    if (toastQueue.length === 0) { toastShowing = false; return; }
    toastShowing = true;
    var item = toastQueue.shift();
    el.textContent = item.msg;
    el.className = 'show' + (item.kind ? (' ' + item.kind) : '');
    setTimeout(function () {
      el.className = el.className.replace(/\bshow\b/, '').trim();
      setTimeout(nextToast, 250);
    }, item.ms);
  }

  function toast(msg, kind) {
    if (msg === undefined || msg === null) return;
    // collapse duplicates already queued
    var text = String(msg);
    for (var i = 0; i < toastQueue.length; i++) {
      if (toastQueue[i].msg === text) return;
    }
    toastQueue.push({ msg: text, kind: kind || '', ms: 2600 });
    if (toastQueue.length > 4) toastQueue = toastQueue.slice(-4);
    if (!toastShowing) nextToast();
  }

  /* ---------------- Modal ---------------- */

  var modalDismissible = true;

  function modal(contentEl, opts) {
    var wrap = document.getElementById('modal');
    if (!wrap) return;
    var box = wrap.querySelector('.modal-box');
    if (!box) return;
    if (contentEl === null || contentEl === undefined) {
      wrap.classList.remove('open');
      while (box.firstChild) box.removeChild(box.firstChild);
      return;
    }
    modalDismissible = !(opts && opts.dismissible === false);
    while (box.firstChild) box.removeChild(box.firstChild);
    box.appendChild(contentEl);
    wrap.classList.add('open');
  }

  function isModalOpen() {
    var wrap = document.getElementById('modal');
    return !!(wrap && wrap.classList.contains('open'));
  }

  // backdrop click closes (when dismissible)
  document.addEventListener('click', function (ev) {
    var wrap = document.getElementById('modal');
    if (!wrap || !wrap.classList.contains('open')) return;
    if (ev.target === wrap && modalDismissible) modal(null);
  });

  /* ---------------- Confirm ---------------- */

  function confirmDialog(msg) {
    return new Promise(function (resolve) {
      var content = document.createElement('div');
      content.className = 'confirm-body';

      var p = document.createElement('p');
      p.className = 'confirm-msg';
      p.textContent = String(msg);
      content.appendChild(p);

      var row = document.createElement('div');
      row.className = 'confirm-actions';

      var btnNo = document.createElement('button');
      btnNo.type = 'button';
      btnNo.className = 'btn btn-ghost';
      btnNo.textContent = 'Cancel';

      var btnYes = document.createElement('button');
      btnYes.type = 'button';
      btnYes.className = 'btn btn-primary';
      btnYes.textContent = 'OK';

      var done = false;
      function finish(val) {
        if (done) return;
        done = true;
        modal(null);
        resolve(val);
      }
      btnNo.addEventListener('click', function () { finish(false); });
      btnYes.addEventListener('click', function () { finish(true); });

      row.appendChild(btnNo);
      row.appendChild(btnYes);
      content.appendChild(row);
      modal(content, { dismissible: false });
      try { btnYes.focus(); } catch (e) { /* ignore */ }
    });
  }

  /* ---------------- Chips ---------------- */

  function formatChips(n) {
    var num = Math.round(Number(n) || 0);
    var neg = num < 0;
    var s = String(Math.abs(num));
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    out = s + out;
    return (neg ? '-' : '') + out;
  }

  var DENOMS = [
    { v: 5000, cls: 'chip-d5000' },
    { v: 1000, cls: 'chip-d1000' },
    { v: 500, cls: 'chip-d500' },
    { v: 100, cls: 'chip-d100' },
    { v: 25, cls: 'chip-d25' },
    { v: 5, cls: 'chip-d5' },
    { v: 1, cls: 'chip-d1' }
  ];

  /** Build a stack of chip divs + amount label for a chip amount. */
  function chipStack(amount) {
    var amt = Math.max(0, Math.round(Number(amount) || 0));
    var wrap = document.createElement('div');
    wrap.className = 'chip-stack';
    wrap.setAttribute('data-amount', String(amt));

    var rem = amt;
    var chips = [];
    for (var i = 0; i < DENOMS.length && chips.length < 8; i++) {
      var d = DENOMS[i];
      var count = Math.floor(rem / d.v);
      if (count <= 0) continue;
      // cap per-denom visual chips
      var show = Math.min(count, 4);
      for (var j = 0; j < show && chips.length < 8; j++) chips.push(d);
      rem -= count * d.v;
    }
    if (chips.length === 0 && amt > 0) chips.push(DENOMS[DENOMS.length - 1]);

    var pile = document.createElement('div');
    pile.className = 'chip-pile';
    for (var k = 0; k < chips.length; k++) {
      var c = document.createElement('div');
      c.className = 'chip ' + chips[k].cls;
      c.setAttribute('data-denom', String(chips[k].v));
      pile.appendChild(c);
    }
    wrap.appendChild(pile);

    var label = document.createElement('div');
    label.className = 'chip-stack-label';
    label.textContent = formatChips(amt);
    wrap.appendChild(label);
    return wrap;
  }

  /* ---------------- Screens ---------------- */

  function show(screenId) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) {
      screens[i].classList.toggle('active', screens[i].id === screenId);
    }
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  window.UI = {
    toast: toast,
    modal: modal,
    isModalOpen: isModalOpen,
    confirm: confirmDialog,
    chipStack: chipStack,
    formatChips: formatChips,
    show: show
  };
})();
