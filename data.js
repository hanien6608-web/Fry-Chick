/* =========================================================================
   FRY CHICK — data module
   -------------------------------------------------------------------------
   Every read and write the UI does goes through FCStore below. The UI never
   touches localStorage or fetch directly.

   Two modes, chosen by FC_CONFIG.API_BASE in config.js:

     ''  (فاضي)  → الوضع المحلي: كل حاجة في localStorage (زي الأول).
     رابط        → وضع السيرفر: الطلبات والمنيو في قاعدة بيانات على Neon
                   عن طريق /api، واللوحة بتسجل دخول بجلسة على السيرفر.

   العقد واحد في الوضعين (كله async):

     menu.load()                     -> {brand, extras, sections[]}
     menu.saveItem(itemId, patch)    -> item     patch: {price, sizes, available, name}
     menu.resetOverrides()           -> void

     cart.items() / add / setQty / remove / clear / count() / total()

     orders.create(payload)          -> order    {id, number, code, token, ...}
     orders.get(ref, token)          -> order | null
     orders.live(ref, token)         -> {status, history, driver}
     orders.list({status, q})        -> order[]
     orders.update(ref, patch)       -> order
     orders.last()                   -> {number, token} | null
     orders.seedDemo() / clearDemo()

     drivers.list() / create(body) / update(id, patch)

     session.check() / login(password) / logout()

   Line shape: {key, id, name, size, spice, choice, extras:[{id,name,price}], qty, unit, img, note}
   Order shape: {id, number, code, createdAt, status, mode, customer:{name,phone,address,notes},
                 lines:[...], subtotal, total, history:[{status,at}], driver}
   ========================================================================= */
(function (global) {
  'use strict';

  var CFG = global.FC_CONFIG || {};
  var API_BASE = String(CFG.API_BASE || '').replace(/\/+$/, '');
  var REMOTE = !!API_BASE;

  var K = {
    cart: 'fc.cart.v1',
    orders: 'fc.orders.v1',
    seq: 'fc.seq.v1',
    menuOverrides: 'fc.menu.v1',
    menuRemote: 'fc.menu.remote.v1',
    lastOrder: 'fc.lastorder.v1',
    session: 'fc.admin.session'
  };

  var STATUS = ['جديد', 'في المطبخ', 'مع الدليفري', 'تم التوصيل', 'ملغي'];
  var SEQ_START = 1040;

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  /* ---------------- HTTP ---------------- */
  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || 'GET', credentials: 'include', headers: {} };
    if (opts.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    var ctrl = null;
    var timer = null;
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      init.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, opts.timeout || 15000);
    }
    return fetch(API_BASE + path, init).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var err = new Error((data && data.message) || ('حصل خطأ (' + res.status + ')'));
          err.status = res.status;
          err.code = data && data.error;
          throw err;
        }
        return data;
      });
    }, function () {
      if (timer) clearTimeout(timer);
      var err = new Error('مفيش اتصال بالسيرفر. اتأكد من النت وجرب تاني.');
      err.offline = true;
      throw err;
    });
  }

  /* ---------------- events ---------------- */
  var listeners = [];
  function emit(type, detail) {
    listeners.slice().forEach(function (fn) { try { fn(type, detail); } catch (e) {} });
    try { global.dispatchEvent(new CustomEvent('fc:' + type, { detail: detail })); } catch (e) {}
  }

  /* ---------------- menu ---------------- */
  var menuCache = null;

  function applyLocalOverrides(data) {
    var ov = read(K.menuOverrides, {});
    data.sections.forEach(function (s) {
      s.items.forEach(function (it) {
        var o = ov[it.id];
        if (!o) return;
        if (typeof o.price === 'number') it.price = o.price;
        if (o.sizes) it.sizes = o.sizes;
        if (typeof o.available === 'boolean') it.available = o.available;
        if (o.name) it.name = o.name;
      });
    });
  }

  /* بيطبّق نسخة السيرفر (الأسعار والتوفر) على data/menu.json */
  function applyRemotePayload(data, payload) {
    if (!payload) return;
    var byId = {};
    (payload.items || []).forEach(function (i) { byId[i.id] = i; });
    var exById = {};
    (payload.extras || []).forEach(function (e) { exById[e.id] = e; });

    data.sections.forEach(function (s) {
      s.items.forEach(function (it) {
        var o = byId[it.id];
        if (!o) return;
        if (typeof o.price === 'number') it.price = o.price;
        if (o.sizes && typeof o.sizes === 'object') it.sizes = o.sizes;
        if (typeof o.available === 'boolean') it.available = o.available;
        if (o.name) it.name = o.name;
      });
    });
    (data.extras || []).forEach(function (e) {
      var o = exById[e.id];
      if (!o) return;
      if (typeof o.price === 'number') e.price = o.price;
      if (typeof o.available === 'boolean') e.available = o.available;
    });
  }

  var menu = {
    load: function () {
      if (menuCache) return Promise.resolve(menuCache);
      return fetch('data/menu.json', { cache: 'force-cache' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (!REMOTE) {
            applyLocalOverrides(data);
            menuCache = data;
            return data;
          }
          applyRemotePayload(data, read(K.menuRemote, null));
          return api('/api/menu', { timeout: 2500 }).then(function (payload) {
            write(K.menuRemote, payload);
            applyRemotePayload(data, payload);
            menuCache = data;
            return data;
          }).catch(function () {
            menuCache = data;
            return data;
          });
        });
    },

    find: function (id) {
      var hit = null;
      (menuCache ? menuCache.sections : []).forEach(function (s) {
        s.items.forEach(function (it) { if (it.id === id) hit = it; });
      });
      return hit;
    },

    saveItem: function (id, patch) {
      if (REMOTE) {
        return api('/api/admin/menu/' + encodeURIComponent(id), { method: 'PATCH', body: patch })
          .then(function (row) {
            var cached = read(K.menuRemote, { items: [], extras: [] });
            var found = false;
            (cached.items || []).forEach(function (i) {
              if (i.id !== id) return;
              found = true;
              if (typeof row.price === 'number') i.price = row.price;
              if (row.sizes) i.sizes = row.sizes;
              if (typeof row.available === 'boolean') i.available = row.available;
              if (row.name) i.name = row.name;
            });
            if (!found) {
              cached.items = (cached.items || []).concat([{
                id: id, name: row.name, price: row.price, sizes: row.sizes, available: row.available
              }]);
            }
            write(K.menuRemote, cached);
            if (menuCache) {
              menuCache.sections.forEach(function (s) {
                s.items.forEach(function (it) {
                  if (it.id !== id) return;
                  if (typeof patch.price === 'number') it.price = patch.price;
                  if (patch.sizes) it.sizes = patch.sizes;
                  if (typeof patch.available === 'boolean') it.available = patch.available;
                  if (patch.name) it.name = patch.name;
                });
              });
            }
            emit('menu', { id: id, patch: patch });
            return menu.find(id) || row;
          });
      }
      var ov = read(K.menuOverrides, {});
      ov[id] = Object.assign({}, ov[id] || {}, patch);
      write(K.menuOverrides, ov);
      if (menuCache) {
        menuCache.sections.forEach(function (s) {
          s.items.forEach(function (it) {
            if (it.id !== id) return;
            if (typeof patch.price === 'number') it.price = patch.price;
            if (patch.sizes) it.sizes = patch.sizes;
            if (typeof patch.available === 'boolean') it.available = patch.available;
            if (patch.name) it.name = patch.name;
          });
        });
      }
      emit('menu', { id: id, patch: patch });
      return Promise.resolve(menu.find(id));
    },

    resetOverrides: function () {
      if (REMOTE) {
        return api('/api/admin/menu/reset', { method: 'POST', body: {} }).then(function () {
          write(K.menuRemote, null);
          menuCache = null;
          return api('/api/menu').then(function (payload) { write(K.menuRemote, payload); }).catch(function () {});
        });
      }
      write(K.menuOverrides, {});
      menuCache = null;
      return Promise.resolve();
    }
  };

  /* ---------------- cart ---------------- */
  function lineKey(l) {
    var ex = (l.extras || []).map(function (e) { return e.id; }).sort().join(',');
    return [l.id, l.size || '', l.spice || '', l.choice || '', ex, l.note || ''].join('|');
  }
  function unitOf(l) {
    var base = 0;
    if (l.size && l.sizes && typeof l.sizes[l.size] === 'number') base = l.sizes[l.size];
    else base = l.price || 0;
    var ex = (l.extras || []).reduce(function (n, e) { return n + (e.price || 0); }, 0);
    return base + ex;
  }

  var cart = {
    items: function () { return read(K.cart, []); },
    add: function (line) {
      var items = cart.items();
      var key = lineKey(line);
      var found = null;
      items.forEach(function (i) { if (i.key === key) found = i; });
      if (found) found.qty += line.qty || 1;
      else items.push(Object.assign({}, line, { key: key, qty: line.qty || 1, unit: unitOf(line) }));
      write(K.cart, items);
      emit('cart', { count: cart.count() });
      return items;
    },
    setQty: function (key, qty) {
      var items = cart.items().map(function (i) {
        if (i.key === key) i.qty = Math.max(0, qty);
        return i;
      }).filter(function (i) { return i.qty > 0; });
      write(K.cart, items);
      emit('cart', { count: cart.count() });
    },
    remove: function (key) {
      write(K.cart, cart.items().filter(function (i) { return i.key !== key; }));
      emit('cart', { count: cart.count() });
    },
    clear: function () { write(K.cart, []); emit('cart', { count: 0 }); },
    count: function () {
      return cart.items().reduce(function (n, i) { return n + i.qty; }, 0);
    },
    total: function () {
      return cart.items().reduce(function (n, i) { return n + i.unit * i.qty; }, 0);
    }
  };

  /* ---------------- orders ---------------- */
  function nextId() {
    var seq = read(K.seq, SEQ_START);
    seq += 1;
    write(K.seq, seq);
    return seq;
  }

  function rememberOrder(order) {
    write(K.lastOrder, { number: order.number, token: order.token, at: Date.now() });
  }

  function tokenFor(ref) {
    var last = read(K.lastOrder, null);
    if (!last) return null;
    if (!ref || String(last.number) === String(ref)) return last.token;
    return null;
  }

  var orders = {
    create: function (payload) {
      var lines = cart.items().map(function (l) {
        return {
          id: l.id,
          size: l.size || null,
          spice: l.spice || null,
          choice: l.choice || null,
          extras: (l.extras || []).map(function (e) { return e.id; }),
          qty: l.qty,
          note: l.note || null
        };
      });

      if (REMOTE) {
        return api('/api/orders', {
          method: 'POST',
          body: { mode: payload.mode || 'delivery', customer: payload.customer || {}, lines: lines }
        }).then(function (res) {
          var o = res.order;
          o.code = o.number;
          rememberOrder(o);
          cart.clear();
          emit('orders', { type: 'create', order: o });
          return o;
        });
      }

      var id = nextId();
      var subtotal = cart.items().reduce(function (n, l) { return n + l.unit * l.qty; }, 0);
      var order = {
        id: id,
        number: 'FC-' + id,
        code: 'FC-' + id,
        createdAt: new Date().toISOString(),
        status: 'جديد',
        mode: payload.mode || 'delivery',
        customer: payload.customer || {},
        lines: cart.items(),
        subtotal: subtotal,
        total: subtotal,
        history: [{ status: 'جديد', at: new Date().toISOString() }]
      };
      var all = read(K.orders, []);
      all.unshift(order);
      write(K.orders, all);
      cart.clear();
      emit('orders', { type: 'create', order: order });
      return Promise.resolve(order);
    },

    get: function (ref, token) {
      if (REMOTE) {
        var t = token || tokenFor(ref);
        if (!t) return Promise.resolve(null);
        return api('/api/orders/' + encodeURIComponent(ref) + '?t=' + encodeURIComponent(t))
          .catch(function (err) {
            if (err.status === 404) return null;
            throw err;
          });
      }
      var all = read(K.orders, []);
      var hit = null;
      all.forEach(function (o) {
        if (String(o.id) === String(ref) || String(o.code) === String(ref)) hit = o;
      });
      return Promise.resolve(hit);
    },

    /* نسخة الأدمن: بتقرأ الطلب من غير توكن، لأن الجلسة هي اللي بتحميها */
    getAdmin: function (ref) {
      if (!REMOTE) return orders.get(ref);
      return api('/api/admin/orders/' + encodeURIComponent(ref));
    },

    live: function (ref, token) {
      if (REMOTE) {
        var t = token || tokenFor(ref);
        if (!t) return Promise.resolve(null);
        return api('/api/orders/' + encodeURIComponent(ref) + '/live?t=' + encodeURIComponent(t))
          .catch(function (err) {
            if (err.status === 404) return null;
            throw err;
          });
      }
      return orders.get(ref, token).then(function (o) {
        if (!o) return null;
        return { status: o.status, history: o.history || [], driver: null };
      });
    },

    last: function () { return read(K.lastOrder, null); },

    list: function (opts) {
      opts = opts || {};
      if (REMOTE) {
        var qs = [];
        if (opts.status && opts.status !== 'الكل') qs.push('status=' + encodeURIComponent(opts.status));
        if (opts.q) qs.push('q=' + encodeURIComponent(opts.q));
        return api('/api/admin/orders' + (qs.length ? '?' + qs.join('&') : ''))
          .then(function (res) { return res.orders || []; });
      }
      var all = read(K.orders, []);
      if (opts.status && opts.status !== 'الكل') {
        all = all.filter(function (o) { return o.status === opts.status; });
      }
      if (opts.q) {
        var q = String(opts.q).replace(/[#\s-]/g, '').toLowerCase();
        all = all.filter(function (o) {
          return String(o.id).indexOf(q) > -1 ||
            String(o.customer.phone || '').replace(/\s/g, '').indexOf(q) > -1 ||
            (o.customer.name || '').toLowerCase().indexOf(q) > -1;
        });
      }
      return Promise.resolve(all);
    },

    update: function (ref, patch) {
      if (REMOTE) {
        return api('/api/admin/orders/' + encodeURIComponent(ref), { method: 'PATCH', body: patch });
      }
      var all = read(K.orders, []);
      var updated = null;
      all.forEach(function (o) {
        if (String(o.id) !== String(ref)) return;
        if (patch.status) {
          o.status = patch.status;
          o.history = o.history || [];
          o.history.push({ status: patch.status, at: new Date().toISOString() });
        }
        updated = o;
      });
      write(K.orders, all);
      emit('orders', { type: 'status', order: updated });
      return Promise.resolve(updated);
    },

    updateStatus: function (ref, status) {
      return orders.update(ref, { status: status });
    },

    seedDemo: function () {
      if (REMOTE) {
        return api('/api/admin/demo-orders', { method: 'POST', body: {} });
      }
      var all = read(K.orders, []);
      if (all.length) return Promise.resolve(all);
      var now = Date.now();
      var demo = [
        { n: 'مصطفى الشريف', p: '01012345678', a: 'المقطم – أول شارع ٩، برج ٣، الدور ٤', st: 'جديد', min: 6, items: [['وجبة عائلي', 495, 1], ['بطاطس شيدر', 75, 1]] },
        { n: 'نورهان عبد الله', p: '01112874431', a: 'المقطم – شارع ٩، عمارة ٤، شقة ٢', st: 'جديد', min: 19, items: [['الصاروخ نص متر', 335, 1], ['موتزريلا فراى XL', 225, 1], ['كولا', 25, 2]] },
        { n: 'أحمد فتحي', p: '01283109921', a: 'جولدن جيتس – بلوك B، فيلا ٩', st: 'في المطبخ', min: 31, items: [['بوكس الديناميت', 290, 1], ['صوص رانش', 45, 1]] },
        { n: 'كريم مصطفى', p: '01557712003', a: 'الأباجية – شارع ٧، برج النور', st: 'مع الدليفري', min: 48, items: [['الصاروخ نص متر', 335, 1], ['بطاطس شيدر', 75, 1]] },
        { n: 'سارة إبراهيم', p: '01096641880', a: 'المقطم – برج أ، أمام كمبوند جولدن جيتس', st: 'في المطبخ', min: 61, items: [['موتزريلا فراى XL', 225, 1], ['ريزو شيدر', 145, 1], ['وجبة فراي تشيك', 265, 1]] },
        { n: 'محمود عبد الرحمن', p: '01112207768', a: 'شارع ٩ – أمام بنزينة شل', st: 'مع الدليفري', min: 74, items: [['وجبة فراي تشيك', 265, 1]] },
        { n: 'هبة سمير', p: '01274456612', a: 'جولدن جيتس – فيلا ٣، الدور الأول', st: 'تم التوصيل', min: 96, items: [['وجبة استربس عائلي', 395, 1], ['بطاطس فراى تشيك', 125, 1]] },
        { n: 'يوسف عادل', p: '01069983341', a: 'المقطم – شارع ٩ عمارة ١٢', st: 'ملغي', min: 118, items: [['الماجنم', 325, 1], ['أصابع موزاريلا', 85, 1]] }
      ];
      demo.forEach(function (d, i) {
        var id = nextId();
        var lines = d.items.map(function (t) {
          return { key: t[0], id: t[0], name: t[0], qty: t[2], unit: t[1], extras: [] };
        });
        var subtotal = lines.reduce(function (n, l) { return n + l.unit * l.qty; }, 0);
        all.push({
          id: id, number: 'FC-' + id, code: 'FC-' + id,
          createdAt: new Date(now - d.min * 60000).toISOString(),
          status: d.st, mode: i % 3 === 0 ? 'pickup' : 'delivery',
          customer: { name: d.n, phone: d.p, address: d.a, notes: '' },
          lines: lines, subtotal: subtotal, total: subtotal,
          history: [{ status: 'جديد', at: new Date(now - d.min * 60000).toISOString() }],
          demo: true
        });
      });
      all.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
      write(K.orders, all);
      emit('orders', { type: 'seed' });
      return Promise.resolve(all);
    },

    clearDemo: function () {
      if (REMOTE) return api('/api/admin/demo-orders', { method: 'DELETE' });
      var all = read(K.orders, []).filter(function (o) { return !o.demo; });
      write(K.orders, all);
      return Promise.resolve({ deleted: 1 });
    }
  };

  /* ---------------- drivers ---------------- */
  var drivers = {
    list: function () {
      if (!REMOTE) return Promise.resolve([]);
      return api('/api/admin/drivers').then(function (r) { return r.drivers || []; });
    },
    create: function (body) {
      if (!REMOTE) return Promise.reject(new Error('الدليفري بيشتغل في وضع السيرفر بس'));
      return api('/api/admin/drivers', { method: 'POST', body: body });
    },
    update: function (id, patch) {
      if (!REMOTE) return Promise.reject(new Error('الدليفري بيشتغل في وضع السيرفر بس'));
      return api('/api/admin/drivers/' + encodeURIComponent(id), { method: 'PATCH', body: patch });
    },
    link: function (token) {
      var base = location.origin + location.pathname.replace(/[^/]*$/, '');
      return base + 'driver.html?t=' + encodeURIComponent(token);
    }
  };

  /* ---------------- admin session ---------------- */
  function sha256hex(str) {
    var buf = new TextEncoder().encode(str);
    return crypto.subtle.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  var session = {
    remote: REMOTE,
    get: function () { try { return sessionStorage.getItem(K.session) === '1'; } catch (e) { return false; } },
    set: function (on) { try { sessionStorage.setItem(K.session, on ? '1' : '0'); } catch (e) {} },
    clear: function () { try { sessionStorage.removeItem(K.session); } catch (e) {} },

    check: function () {
      if (!REMOTE) return Promise.resolve(session.get());
      return api('/api/admin/session', { timeout: 8000 })
        .then(function (r) { return !!r.authed; })
        .catch(function () { return false; });
    },

    login: function (password) {
      if (!REMOTE) {
        return sha256hex(password).then(function (hex) {
          if (hex === (CFG.ADMIN_PASS_SHA256 || '')) { session.set(true); return { ok: true }; }
          throw new Error('كلمة السر غلط، جرب تاني');
        });
      }
      return api('/api/admin/login', { method: 'POST', body: { password: password } })
        .then(function (r) {
          return session.check().then(function (authed) {
            if (!authed) throw new Error('المتصفح رفض يحفظ الجلسة. جرب من كروم أو من غير مانع الكوكيز.');
            return r;
          });
        });
    },

    logout: function () {
      session.clear();
      if (!REMOTE) return Promise.resolve();
      return api('/api/admin/logout', { method: 'POST', body: {} }).catch(function () {});
    }
  };

  global.FCStore = {
    remote: REMOTE,
    apiBase: API_BASE,
    STATUS: STATUS,
    menu: menu,
    cart: cart,
    orders: orders,
    drivers: drivers,
    session: session,
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    money: function (n) { return new Intl.NumberFormat('en-US').format(Math.round(n)); },
    lineKey: lineKey,
    unitOf: unitOf
  };
})(window);
