/* FRY CHICK — صفحة الدليفري
   الدليفري بيفتح اللينك، بيدوس "ابدأ"، والصفحة تبعت موقعه كل ٥ ثواني.
   مفيش تتبع في الخلفية: لو قفل الصفحة أو الشاشة، التتبع بيقف — والعميل
   بيشوف إن الموقع قديم بدل ما يفتكر إنه لايف. */
(function () {
  'use strict';

  var CFG = window.FC_CONFIG || {};
  var API = String(CFG.API_BASE || '').replace(/\/+$/, '');
  var token = new URLSearchParams(location.search).get('t') || '';
  var SEND_EVERY = 5000;

  var main = document.getElementById('dmain');
  var badge = document.getElementById('liveBadge');

  var state = {
    order: null,
    watchId: null,
    sendTimer: null,
    lastPos: null,
    lastSentAt: 0,
    sending: false,
    wakeLock: null,
    started: false
  };

  function setBadge(text, cls) {
    badge.textContent = text;
    badge.className = 'dbadge' + (cls ? ' ' + cls : '');
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || 'GET', headers: {} };
    if (opts.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    return fetch(API + path, init).then(function (res) {
      return res.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) {}
        if (!res.ok) {
          var err = new Error((data && data.message) || ('خطأ ' + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function status(text, cls) {
    var el = document.getElementById('sendStatus');
    if (!el) return;
    el.textContent = text;
    el.className = 'dstatus' + (cls ? ' ' + cls : '');
  }

  /* ---------- واجهة ---------- */
  function render() {
    if (!state.order) {
      main.innerHTML =
        '<div class="dcard"><div class="dempty"><b>مفيش طلب معاك دلوقتي</b>' +
        'لما المطعم يحوّلك طلب، هيظهر هنا على طول. سيب الصفحة مفتوحة أو افتحها تاني بعد شوية.' +
        '</div></div>' +
        '<button id="startBtn" type="button" disabled>مفيش طلب نشغّل عليه التتبع</button>' +
        '<p class="dstatus" id="sendStatus">—</p>';
      wire();
      return;
    }

    var o = state.order;
    var items = (o.items || []).map(function (i) {
      return '<div><span>' + esc(i.name) + '</span><span>× ' + i.qty + '</span></div>';
    }).join('');

    main.innerHTML =
      '<div class="dcard">' +
        '<h2><span class="dnum">طلب #' + esc(o.number) + '</span><span>' + esc(o.status) + '</span></h2>' +
        '<div class="drow"><span>العميل</span><b>' + esc(o.customer.name) + '</b></div>' +
        '<div class="drow"><span>العنوان</span><b style="max-width:65%">' + esc(o.customer.address || 'استلام من الفرع') + '</b></div>' +
        (o.customer.notes ? '<div class="drow"><span>ملاحظات</span><b style="max-width:65%">' + esc(o.customer.notes) + '</b></div>' : '') +
        '<div class="drow"><span>الإجمالي</span><b style="color:#FD6B16">' + o.total + ' جنيه</b></div>' +
        '<div class="ditems">' + items + '</div>' +
        '<div class="dacts">' +
          '<a class="primary" href="tel:' + esc(o.customer.phone) + '">اتصل بالعميل</a>' +
          '<a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(o.customer.address || 'شارع 9 المقطم القاهرة') + '" target="_blank" rel="noopener">افتح العنوان</a>' +
        '</div>' +
      '</div>' +
      '<button id="startBtn" type="button">ابدأ إرسال الموقع</button>' +
      '<p class="dstatus" id="sendStatus">التتبع مش شغال دلوقتي</p>' +
      '<div class="dwarn"><b>سيب الصفحة مفتوحة.</b> التتبع بيشتغل طول ما الصفحة قدامك على الشاشة. ' +
        'لو قفلتها أو قفلت الشاشة، العميل مش هيشوف موقعك وهيكتب له إن التتبع واقف. متقفلش النت كمان.</div>';

    wire();
  }

  function wire() {
    var btn = document.getElementById('startBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (state.started) stop(); else start();
    });
  }

  /* ---------- الإرسال ---------- */
  function start() {
    if (!state.order) return;
    if (!navigator.geolocation) {
      status('الموبايل ده مش بيدعم تحديد الموقع', 'err');
      return;
    }
    state.started = true;
    var btn = document.getElementById('startBtn');
    btn.textContent = 'وقّف الإرسال';
    btn.classList.add('stop');
    setBadge('بنحدد موقعك…', 'warn');
    status('بنطلب إذن الموقع من المتصفح…');
    keepAwake();

    state.watchId = navigator.geolocation.watchPosition(function (pos) {
      state.lastPos = pos;
      setBadge('شغال', 'on');
      sendNow();
    }, function (err) {
      var msg = 'مش عارفين نجيب موقعك';
      if (err.code === 1) msg = 'لازم تسمح للمتصفح بالوصول للموقع (من إعدادات كروم)';
      else if (err.code === 2) msg = 'الـ GPS مقفول — شغّل الموقع من إعدادات الموبايل';
      else if (err.code === 3) msg = 'بنحاول نجيب الموقع… خليك في مكان مفتوح شوية';
      setBadge(err.code === 3 ? 'بنحاول' : 'مشكلة', err.code === 3 ? 'warn' : 'err');
      status(msg, err.code === 3 ? '' : 'err');
    }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 25000 });

    if (state.sendTimer) clearInterval(state.sendTimer);
    state.sendTimer = setInterval(sendNow, SEND_EVERY);
  }

  function stop() {
    state.started = false;
    if (state.watchId !== null) {
      navigator.geolocation.clearWatch(state.watchId);
      state.watchId = null;
    }
    if (state.sendTimer) { clearInterval(state.sendTimer); state.sendTimer = null; }
    releaseWake();
    var btn = document.getElementById('startBtn');
    if (btn) { btn.textContent = 'ابدأ إرسال الموقع'; btn.classList.remove('stop'); }
    setBadge('متوقف');
    status('وقفت الإرسال. العميل مش هيشوف موقعك دلوقتي.');
  }

  function sendNow() {
    if (!state.lastPos || state.sending) return;
    if (Date.now() - state.lastSentAt < 3500) return;
    state.sending = true;
    state.lastSentAt = Date.now();
    var c = state.lastPos.coords;
    api('/api/driver/' + encodeURIComponent(token) + '/location', {
      method: 'POST',
      body: {
        lat: c.latitude,
        lng: c.longitude,
        accuracy: c.accuracy,
        heading: c.heading,
        speed: c.speed,
        at: state.lastPos.timestamp
      }
    }).then(function (res) {
      state.sending = false;
      if (res && res.order === null) {
        state.order = null;
        stop();
        setBadge('خلصت', 'on');
        status('خلصت الطلب — مفيش طلب شغال عليك دلوقتي.', 'ok');
        render();
        return;
      }
      if (res && res.order && res.order.status && state.order) state.order.status = res.order.status;
      setBadge('شغال', 'on');
      var secs = Math.max(0, Math.round((Date.now() - state.lastSentAt) / 1000));
      status('بيبعت… آخر إرسال قبل ' + secs + ' ثانية · ' + (state.order ? state.order.status : ''), 'ok');
    }).catch(function (err) {
      state.sending = false;
      setBadge('النت واقع', 'err');
      status((err && err.message) || 'النت واقع — بنحاول تاني', 'err');
    });
  }

  /* ---------- الشاشة تسيب تقفل ---------- */
  function keepAwake() {
    try {
      if ('wakeLock' in navigator && !state.wakeLock) {
        navigator.wakeLock.request('screen').then(function (lock) {
          state.wakeLock = lock;
          lock.addEventListener('release', function () { state.wakeLock = null; });
        }).catch(function () {});
      }
    } catch (e) {}
  }
  function releaseWake() {
    try { if (state.wakeLock) { state.wakeLock.release(); state.wakeLock = null; } } catch (e) {}
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (state.started) {
        setBadge('الصفحة في الخلفية', 'warn');
        status('رجعت للخلفية — التتبع بيقف. ارجع للصفحة.', 'err');
      }
      return;
    }
    if (state.started) {
      keepAwake();
      setBadge('شغال', 'on');
      sendNow();
    }
  });

  /* ---------- تحميل ---------- */
  function clearLoading() {
    var el = document.getElementById('dloading');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function load() {
    if (!API) {
      clearLoading();
      main.innerHTML = '<div class="dcard"><div class="dempty"><b>السيرفر مش متظبط</b>الموقع لسه في الوضع المحلي، والتتبع المباشر محتاج رابط السيرفر في config.js.</div></div>';
      setBadge('متوقف', 'err');
      return;
    }
    if (!token) {
      clearLoading();
      main.innerHTML = '<div class="dcard"><div class="dempty"><b>اللينك ناقص</b>اطلب من المطعم يبعتلك لينك الدليفري تاني.</div></div>';
      setBadge('لينك غلط', 'err');
      return;
    }
    api('/api/driver/' + encodeURIComponent(token)).then(function (res) {
      clearLoading();
      if (res.inactive) {
        main.innerHTML = '<div class="dcard"><div class="dempty"><b>الحساب موقوف</b>كلم المطعم.</div></div>';
        setBadge('موقوف', 'err');
        return;
      }
      state.order = res.order;
      render();
      refreshLoop();
    }).catch(function (err) {
      clearLoading();
      main.innerHTML = '<div class="dcard"><div class="dempty"><b>' +
        (err && err.status === 404 ? 'اللينك مش صحيح' : 'مش عارفين نوصل للسيرفر') +
        '</b>' + esc((err && err.message) || 'اتأكد من النت وجرب تاني') + '</div></div>';
      setBadge('خطأ', 'err');
    });
  }

  /* كل دقيقة بنسأل لو في طلب جديد اتحوّل للدليفري */
  var refreshTimer = null;
  function refreshLoop() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(function () {
      if (document.hidden) return;
      api('/api/driver/' + encodeURIComponent(token)).then(function (res) {
        if (!res || res.inactive) return;
        var had = state.order ? state.order.number : null;
        var now = res.order ? res.order.number : null;
        if (had === now) {
          if (res.order && state.order) state.order.status = res.order.status;
          return;
        }
        if (state.started) stop();
        state.order = res.order;
        render();
      }).catch(function () {});
    }, 60000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
})();
