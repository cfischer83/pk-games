/* api.js — window.Api: fetch wrapper + adaptive poller. No dependencies. */
(function () {
  'use strict';

  var BASE = 'api/';
  var token = null;

  function setToken(t) {
    token = (typeof t === 'string' && t) ? t : null;
  }

  function buildQuery(params) {
    if (!params) return '';
    var parts = [];
    for (var k in params) {
      if (!Object.prototype.hasOwnProperty.call(params, k)) continue;
      var v = params[k];
      if (v === undefined || v === null) continue;
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
    }
    return parts.length ? ('?' + parts.join('&')) : '';
  }

  function handleResponse(res) {
    return res.text().then(function (txt) {
      var data = null;
      try { data = JSON.parse(txt); } catch (e) { data = null; }
      if (!res.ok || !data || data.ok === false) {
        var msg = (data && data.error) ? data.error : ('Request failed (' + res.status + ')');
        var err = new Error(msg);
        err.status = res.status;
        err.payload = data;
        throw err;
      }
      return data;
    });
  }

  function call(endpoint, data) {
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-Player-Token'] = token;
    return fetch(BASE + endpoint, {
      method: 'POST',
      headers: headers,
      credentials: 'same-origin',
      body: JSON.stringify(data || {})
    }).then(handleResponse);
  }

  function get(endpoint, params) {
    var headers = {};
    if (token) headers['X-Player-Token'] = token;
    return fetch(BASE + endpoint + buildQuery(params), {
      method: 'GET',
      headers: headers,
      credentials: 'same-origin'
    }).then(handleResponse);
  }

  /* ---------------- Adaptive poller ---------------- */

  var poll = (function () {
    var endpoint = null;
    var params = null;
    var onUpdate = null;
    var since = 0;
    var timer = null;
    var inFlight = false;
    var kickQueued = false;
    var active = false;
    var gen = 0;                  // bumped on start/stop; stale request continuations bail out
    var baseInterval = 2000;      // set by consumers: 800 live, 1200 showdown, 2000 lobby
    var errCount = 0;
    var lastChangeAt = 0;
    var reconnectToastShown = false;
    var api = {};

    api.onFatal = null; // optional callback(err) when server says 4xx (kicked / game gone)

    function clearTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function currentDelay() {
      if (errCount > 0) {
        // exponential backoff: 1s, 2s, 4s, 8s, capped 10s
        return Math.min(10000, 1000 * Math.pow(2, Math.min(errCount - 1, 4)));
      }
      var d = baseInterval;
      if (document.hidden && (Date.now() - lastChangeAt) > 120000) {
        d = Math.max(d, 4000);
      }
      return d;
    }

    function schedule() {
      if (!active) return;
      clearTimer();
      timer = setTimeout(run, currentDelay());
    }

    function run() {
      if (!active) return;
      if (inFlight) { kickQueued = true; return; }
      clearTimer();
      inFlight = true;
      var myGen = gen;
      var q = {};
      for (var k in params) {
        if (Object.prototype.hasOwnProperty.call(params, k)) q[k] = params[k];
      }
      q.since = since;
      get(endpoint, q).then(function (payload) {
        if (myGen !== gen) return; // poller was stopped/restarted while in flight
        inFlight = false;
        if (!active) return;
        if (errCount > 0) {
          errCount = 0;
          if (reconnectToastShown) {
            reconnectToastShown = false;
            if (window.UI && typeof UI.toast === 'function') UI.toast('Connected', 'good');
          }
        }
        if (payload && typeof payload.v === 'number' && payload.v > since) since = payload.v;
        if (payload && payload.changed) {
          lastChangeAt = Date.now();
          try { if (onUpdate) onUpdate(payload); } catch (e) {
            if (window.console && console.error) console.error('poll onUpdate error', e);
          }
        }
        if (myGen !== gen || !active) return; // onUpdate may have stopped/restarted the poller
        if (kickQueued) { kickQueued = false; run(); } else { schedule(); }
      }).catch(function (err) {
        if (myGen !== gen) return;
        inFlight = false;
        if (!active) return;
        var status = err && err.status;
        if (status && status >= 400 && status < 500) {
          // Auth/game-gone: stop polling, let the app decide.
          api.stop();
          if (typeof api.onFatal === 'function') {
            try { api.onFatal(err); } catch (e2) { /* ignore */ }
          } else if (window.UI && typeof UI.toast === 'function') {
            UI.toast(err.message || 'Connection lost', 'bad');
          }
          return;
        }
        errCount++;
        if (!reconnectToastShown && errCount >= 1) {
          reconnectToastShown = true;
          if (window.UI && typeof UI.toast === 'function') UI.toast('Reconnecting…', 'warn');
        }
        kickQueued = false;
        schedule();
      });
    }

    api.start = function (ep, p, cb) {
      api.stop();
      gen++;
      endpoint = ep;
      params = p || {};
      onUpdate = cb;
      since = (typeof params.since === 'number') ? params.since : 0;
      active = true;
      inFlight = false;
      errCount = 0;
      kickQueued = false;
      reconnectToastShown = false;
      lastChangeAt = Date.now();
      run();
    };

    api.stop = function () {
      active = false;
      gen++;
      inFlight = false;
      kickQueued = false;
      clearTimer();
    };

    api.kick = function () {
      if (!active) return;
      if (inFlight) { kickQueued = true; return; }
      run();
    };

    api.setBase = function (ms) {
      var n = parseInt(ms, 10);
      if (isFinite(n) && n >= 200) baseInterval = n;
    };

    api.setSince = function (v) {
      if (typeof v === 'number' && v > since) since = v;
    };

    api.isActive = function () { return active; };

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && active) api.kick();
    });

    return api;
  })();

  window.Api = {
    setToken: setToken,
    call: call,
    get: get,
    poll: poll
  };
})();
