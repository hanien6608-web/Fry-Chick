/* =========================================================================
   FRY CHICK — data module (phase 1: localStorage)
   -------------------------------------------------------------------------
   Every read and write the UI does goes through FCStore below. The UI never
   touches localStorage directly. To move to Supabase in phase 2, re-implement
   the same functions in this file only — the pages, the cart and the admin
   keep calling the same names and nothing else changes.

   Contract (all async so a network backend can slot in without UI edits):

     menu.load()                     -> {brand, extras, sections[]}
     menu.saveItem(itemId, patch)    -> item     patch: {price, sizes, available, name, desc}
     menu.resetOverrides()           -> void

     cart.items()                    -> cart line[]
     cart.add(line)                  -> void
     cart.setQty(key, qty)           -> void
     cart.remove(key)                -> void
     cart.clear()                    -> void
     cart.count() / cart.total()     -> number

     orders.create(payload)          -> order    {id, code, ...}
     orders.list({status, q})        -> order[]
     orders.get(id)                  -> order | null
     orders.updateStatus(id, status) -> order
     orders.subscribe(fn)            -> unsubscribe  (fires on create/update)

   Line shape: {key, id, name, size, spice, choice, extras:[{id,name,price}], qty, unit, img}
   Order shape: {id, code, createdAt, status, mode, customer:{name,phone,address,notes},
                 lines:[...], subtotal, total, history:[{status,at}]}
   ========================================================================= */
(function (global) {
  'use strict';

  var K = {
    cart: 'fc.cart.v1',
    orders: 'fc.orders.v1',
    seq: 'fc.seq.v1',
    menuOverrides: 'fc.menu.v1',
    session: 'fc.admin.session'
  };

  var STATUS = ['جديد', 'في المطبخ', 'مع الدليفري', 'تم التوصيل', 'ملغي'];
  var SEQ_START = 1040; // first order of a fresh install gets 1041, like a running shop

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  /* ---------------- events (cheap pub/sub so the admin live-updates) ------- */
  var listeners = [];
  function emit(type, detail) {
    listeners.slice().forEach(function (fn) { try { fn(type, detail); } catch (e) {} });
    try {
      global.dispatchEvent(new CustomEvent('fc:' + type, { detail: detail }));
    } catch (e) {}
  }

  /* ---------------- menu -------------------------------------------------- */
  var menuCache = null;

  var menu = {
    load: function () {
      if (menuCache) return Promise.resolve(menuCache);
      return fetch('data/menu.json', { cache: 'force-cache' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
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
          menuCache = data;
          return data;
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
      write(K.menuOverrides, {});
      menuCache = null;
      return Promise.resolve();
    }
  };

  /* ---------------- cart -------------------------------------------------- */
  function lineKey(l) {
    var ex = (l.extras || []).map(function (e) { return e.id; }).sort().join(',');
    return [l.id, l.size || '', l.spice || '', l.choice || '', ex].join('|');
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

  /* ---------------- orders ------------------------------------------------ */
  function nextId() {
    var seq = read(K.seq, SEQ_START);
    seq += 1;
    write(K.seq, seq);
    return seq;
  }

  var orders = {
    create: function (payload) {
      var id = nextId();
      var lines = cart.items();
      var subtotal = lines.reduce(function (n, l) { return n + l.unit * l.qty; }, 0);
      var order = {
        id: id,
        code: 'FC-' + id,
        createdAt: new Date().toISOString(),
        status: 'جديد',
        mode: payload.mode || 'delivery',
        customer: payload.customer || {},
        lines: lines,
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

    list: function (opts) {
      opts = opts || {};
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

    get: function (id) {
      var all = read(K.orders, []);
      var hit = null;
      all.forEach(function (o) { if (String(o.id) === String(id)) hit = o; });
      return Promise.resolve(hit);
    },

    updateStatus: function (id, status) {
      var all = read(K.orders, []);
      var updated = null;
      all.forEach(function (o) {
        if (String(o.id) !== String(id)) return;
        o.status = status;
        o.history = o.history || [];
        o.history.push({ status: status, at: new Date().toISOString() });
        updated = o;
      });
      write(K.orders, all);
      emit('orders', { type: 'status', order: updated });
      return Promise.resolve(updated);
    },

    /* Demo helper: fills the admin with believable sample orders for a
       presentation. Explicitly labelled in the UI, never runs on its own. */
    seedDemo: function () {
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
          id: id, code: 'FC-' + id,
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
    }
  };

  /* ---------------- admin session ---------------------------------------- */
  var session = {
    get: function () { try { return sessionStorage.getItem(K.session) === '1'; } catch (e) { return false; } },
    set: function (on) { try { sessionStorage.setItem(K.session, on ? '1' : '0'); } catch (e) {} },
    clear: function () { try { sessionStorage.removeItem(K.session); } catch (e) {} }
  };

  global.FCStore = {
    STATUS: STATUS,
    menu: menu,
    cart: cart,
    orders: orders,
    session: session,
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    money: function (n) { return new Intl.NumberFormat('en-US').format(Math.round(n)); },
    lineKey: lineKey,
    unitOf: unitOf
  };
})(window);
