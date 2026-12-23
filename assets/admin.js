/* FRY CHICK — admin dashboard behaviour */
(function () {
  'use strict';
  var S = window.FCStore;
  var CFG = window.FC_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = S.money;

  var state = { view: 'orders', status: 'الكل', q: '', menu: null, open: null, lastSeenId: null };

  var PILL = { 'جديد': 'st-new', 'في المطبخ': 'st-kitchen', 'مع الدليفري': 'st-delivery', 'تم التوصيل': 'st-done', 'ملغي': 'st-cancel' };

  function pill(status) {
    return '<span class="pill ' + (PILL[status] || 'st-new') + '"><i></i>' + status + '</span>';
  }
  function timeOf(iso) {
    return new Date(iso).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
  }
  function isToday(iso) {
    var d = new Date(iso), n = new Date();
    return d.getDate() === n.getDate() && d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
  }
  function flash(msg) {
    var f = $('#flash');
    f.textContent = msg;
    f.classList.add('show');
    setTimeout(function () { f.classList.remove('show'); }, 1600);
  }

  /* ---------- auth ------------------------------------------------------- */
  function sha256hex(str) {
    var buf = new TextEncoder().encode(str);
    return crypto.subtle.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  function boot() {
    $('#todayDate').textContent = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (S.session.get()) { showApp(); return; }
    $('#gate').hidden = false;
    $('#app').hidden = true;
    setTimeout(function () { $('#pass').focus(); }, 80);
  }

  $('#gateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var val = $('#pass').value;
    sha256hex(val).then(function (hex) {
      if (hex === (CFG.ADMIN_PASS_SHA256 || '')) {
        S.session.set(true);
        $('#gateErr').textContent = '';
        showApp();
      } else {
        $('#gateErr').textContent = 'كلمة السر غلط، جرب تاني';
        $('#pass').value = '';
        $('#pass').focus();
      }
    });
  });

  function showApp() {
    $('#gate').hidden = true;
    $('#app').hidden = false;
    S.menu.load().then(function (data) {
      state.menu = data;
      renderMenuMgmt();
      render();
      startWatching();
    });
  }

  /* ---------- navigation ------------------------------------------------- */
  function setView(v) {
    state.view = v;
    $$('.snav a, .mobile-bar a').forEach(function (a) {
      a.classList.toggle('on', a.dataset.view === v);
    });
    ['orders', 'menu', 'delivery', 'reports', 'customers', 'settings'].forEach(function (k) {
      var el = $('#view-' + k);
      if (el) el.hidden = k !== v;
    });
    var titles = { orders: 'الطلبات', menu: 'المنيو والأسعار', delivery: 'مع الدليفري', reports: 'التقارير', customers: 'العملاء', settings: 'الإعدادات' };
    $('#pageTitle').textContent = titles[v] || 'الطلبات';
    if (v === 'orders' && state.status === 'مع الدليفري') state.status = 'الكل';
    if (v === 'delivery') renderDelivery();
    if (v === 'reports') renderReports();
    if (v === 'customers') renderCustomers();
    if (v === 'orders') render();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-view]');
    if (a) { e.preventDefault(); setView(a.dataset.view); }
  });

  /* ---------- orders ----------------------------------------------------- */
  function render() {
    S.orders.list().then(function (all) {
      /* stats */
      var today = all.filter(function (o) { return isToday(o.createdAt); });
      var live = today.filter(function (o) { return o.status !== 'ملغي'; });
      var revenue = live.reduce(function (n, o) { return n + o.total; }, 0);
      var active = all.filter(function (o) { return o.status === 'جديد' || o.status === 'في المطبخ' || o.status === 'مع الدليفري'; });
      $('#stToday').textContent = today.length;
      $('#stRevenue').innerHTML = money(revenue) + ' <small>جنيه</small>';
      $('#stAvg').innerHTML = money(live.length ? revenue / live.length : 0) + ' <small>جنيه</small>';
      $('#stActive').textContent = active.length;

      var fresh = all.filter(function (o) { return o.status === 'جديد'; }).length;
      var nb = $('#navNew'), bc = $('#bellCount');
      nb.textContent = fresh; nb.hidden = fresh === 0;
      bc.textContent = fresh; bc.hidden = fresh === 0;

      /* filters */
      var counts = { 'الكل': all.length };
      S.STATUS.forEach(function (s) { counts[s] = all.filter(function (o) { return o.status === s; }).length; });
      var fhtml = ['الكل'].concat(S.STATUS).map(function (s) {
        return '<button class="f' + (state.status === s ? ' on' : '') + '" type="button" data-status="' + s + '">' + s + '<b>' + (counts[s] || 0) + '</b></button>';
      }).join('');
      var box = $('#filters');
      box.innerHTML = fhtml;
      $$('.f[data-status]', box).forEach(function (b) {
        b.addEventListener('click', function () { state.status = b.dataset.status; render(); });
      });

      /* rows */
      S.orders.list({ status: state.status, q: state.q }).then(function (list) {
        var rows = $('#rows');
        rows.innerHTML = list.map(function (o) {
          var items = (o.lines || []).map(function (l) { return l.qty + '× ' + l.name; }).join('، ');
          return '<tr data-id="' + o.id + '">' +
            '<td class="oid">#' + o.id + '</td>' +
            '<td class="cust"><b>' + (o.customer.name || '—') + '</b><small>' + (o.customer.phone || '') + '</small></td>' +
            '<td class="addr">' + (o.mode === 'pickup' ? 'استلام من الفرع' : (o.customer.address || '—')) + '</td>' +
            '<td class="items">' + items + '</td>' +
            '<td class="total">' + money(o.total) + '</td>' +
            '<td>' + pill(o.status) + '</td>' +
            '<td style="color:#9A928E;white-space:nowrap">' + timeOf(o.createdAt) + '</td>' +
            '</tr>';
        }).join('');
        $$('#rows tr').forEach(function (tr) {
          tr.addEventListener('click', function () { openOrder(tr.dataset.id); });
        });
        $('#ordersEmpty').hidden = all.length > 0;
        $('#tblInfo').textContent = 'بيان الصفحة: ' + list.length + ' طلب من ' + all.length;
      });
    });
  }

  $('#q').addEventListener('input', function (e) {
    state.q = e.target.value.trim();
    render();
  });
  $('#refreshBtn').addEventListener('click', function () { render(); flash('اتحدّث'); });
  $('#bellBtn').addEventListener('click', function () { state.status = 'جديد'; setView('orders'); });

  /* ---------- drawer ----------------------------------------------------- */
  function openOrder(id) {
    S.orders.get(id).then(function (o) {
      if (!o) return;
      state.open = o;
      $('#drawerTitle').textContent = 'طلب #' + o.id;
      var lines = (o.lines || []).map(function (l) {
        var meta = [l.size, l.spice, l.choice].filter(Boolean).join(' · ');
        var ex = (l.extras || []).map(function (e) { return e.name; }).join(' + ');
        return '<div class="line-row"><div>' + l.name + ' × ' + l.qty + (meta ? '<small>' + meta + '</small>' : '') + (ex ? '<small>+ ' + ex + '</small>' : '') + '</div><b>' + money(l.unit * l.qty) + '</b></div>';
      }).join('');

      $('#drawerBody').innerHTML =
        '<div class="dsec"><h4>الحالة</h4>' + pill(o.status) + ' <span style="color:#9A928E;font-size:.75rem;margin-inline-start:6px">' + timeOf(o.createdAt) + '</span></div>' +
        '<div class="dsec"><h4>العميل</h4>' +
          '<div class="kv"><span>الاسم</span><b>' + (o.customer.name || '—') + '</b></div>' +
          '<div class="kv"><span>الموبايل</span><b dir="ltr"><a href="tel:' + o.customer.phone + '">' + (o.customer.phone || '—') + '</a></b></div>' +
          '<div class="kv"><span>طريقة الاستلام</span><b>' + (o.mode === 'pickup' ? 'استلام من الفرع' : 'توصيل') + '</b></div>' +
          '<div class="kv"><span>العنوان</span><b style="max-width:60%;text-align:end">' + (o.customer.address || '—') + '</b></div>' +
          (o.customer.notes ? '<div class="kv"><span>ملاحظات</span><b style="max-width:60%;text-align:end">' + o.customer.notes + '</b></div>' : '') +
        '</div>' +
        '<div class="dsec"><h4>الأصناف</h4>' + lines +
          '<div class="line-row" style="border:0;margin-top:6px"><b>الإجمالي</b><b style="color:#FD6B16">' + money(o.total) + ' جنيه</b></div>' +
        '</div>' +
        '<div class="dsec"><h4>سجل الحالة</h4>' +
          (o.history || []).map(function (h) {
            return '<div class="kv"><span>' + timeOf(h.at) + '</span><b>' + h.status + '</b></div>';
          }).join('') +
        '</div>';

      $('#drawerFoot').innerHTML = '<div class="status-btns">' +
        S.STATUS.map(function (s) {
          var cls = s === 'ملغي' ? 'sbtn cancel' : 'sbtn';
          return '<button class="' + cls + (o.status === s ? ' on' : '') + '" type="button" data-set="' + s + '">' + s + '</button>';
        }).join('') + '</div>';

      $$('[data-set]').forEach(function (b) {
        b.addEventListener('click', function () {
          S.orders.updateStatus(o.id, b.dataset.set).then(function () {
            flash('الطلب #' + o.id + ' بقى ' + b.dataset.set);
            openOrder(o.id);
            render();
            renderDelivery();
          });
        });
      });

      $('#drawer').hidden = false;
      requestAnimationFrame(function () {
        $('#drawer').classList.add('show');
        $('#dbd').classList.add('show');
      });
    });
  }
  function closeDrawer() {
    $('#drawer').classList.remove('show');
    $('#dbd').classList.remove('show');
    setTimeout(function () { $('#drawer').hidden = true; }, 250);
  }
  $('#drawerClose').addEventListener('click', closeDrawer);
  $('#dbd').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- delivery view --------------------------------------------- */
  function renderDelivery() {
    S.orders.list({ status: 'مع الدليفري' }).then(function (list) {
      $('#deliveryRows').innerHTML = list.map(function (o) {
        return '<tr data-id="' + o.id + '"><td class="oid">#' + o.id + '</td>' +
          '<td class="cust"><b>' + (o.customer.name || '') + '</b><small>' + (o.customer.phone || '') + '</small></td>' +
          '<td class="addr">' + (o.customer.address || '—') + '</td>' +
          '<td class="total">' + money(o.total) + '</td><td>' + pill(o.status) + '</td></tr>';
      }).join('');
      $$('#deliveryRows tr').forEach(function (tr) {
        tr.addEventListener('click', function () { openOrder(tr.dataset.id); });
      });
      $('#deliveryEmpty').hidden = list.length > 0;
    });
  }

  /* ---------- reports ---------------------------------------------------- */
  function bar(label, value, max, suffix) {
    var pct = max ? Math.round((value / max) * 100) : 0;
    return '<div class="bar-row"><span>' + label + '</span><span>' + money(value) + (suffix || '') + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div>';
  }
  function renderReports() {
    S.orders.list().then(function (all) {
      var live = all.filter(function (o) { return o.status !== 'ملغي'; });
      var byStatus = S.STATUS.map(function (s) {
        return { s: s, n: all.filter(function (o) { return o.status === s; }).length };
      });
      var maxS = Math.max.apply(null, byStatus.map(function (x) { return x.n; }).concat([1]));
      $('#repStatus').innerHTML = byStatus.map(function (x) { return bar(x.s, x.n, maxS, ' طلب'); }).join('');

      var tally = {};
      live.forEach(function (o) {
        (o.lines || []).forEach(function (l) { tally[l.name] = (tally[l.name] || 0) + l.qty; });
      });
      var top = Object.keys(tally).map(function (k) { return { k: k, n: tally[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
      var maxT = Math.max.apply(null, top.map(function (x) { return x.n; }).concat([1]));
      $('#repItems').innerHTML = top.length ? top.map(function (x) { return bar(x.k, x.n, maxT, ' ×'); }).join('') : '<p style="color:#9A928E;font-size:.8rem">لسه مفيش بيانات.</p>';

      var rev = live.reduce(function (n, o) { return n + o.total; }, 0);
      $('#repRevenue').innerHTML =
        '<div class="kv" style="display:flex;justify-content:space-between;padding:6px 0;font-size:.83rem"><span style="color:#9A928E">إجمالي الإيراد</span><b>' + money(rev) + ' جنيه</b></div>' +
        '<div class="kv" style="display:flex;justify-content:space-between;padding:6px 0;font-size:.83rem"><span style="color:#9A928E">عدد الطلبات المحسوبة</span><b>' + live.length + '</b></div>' +
        '<div class="kv" style="display:flex;justify-content:space-between;padding:6px 0;font-size:.83rem"><span style="color:#9A928E">متوسط الطلب</span><b>' + money(live.length ? rev / live.length : 0) + ' جنيه</b></div>' +
        '<p style="color:#6b6260;font-size:.72rem;margin-top:8px">الطلبات الملغية مش محسوبة في الإيراد.</p>';

      var del = live.filter(function (o) { return o.mode !== 'pickup'; }).length;
      var pick = live.length - del;
      $('#repMode').innerHTML = bar('توصيل', del, live.length || 1, ' طلب') + bar('استلام من الفرع', pick, live.length || 1, ' طلب');
    });
  }

  /* ---------- customers -------------------------------------------------- */
  function renderCustomers() {
    S.orders.list().then(function (all) {
      var map = {};
      all.forEach(function (o) {
        var key = o.customer.phone || o.customer.name;
        if (!key) return;
        if (!map[key]) map[key] = { name: o.customer.name, phone: o.customer.phone, n: 0, total: 0, last: o.createdAt };
        map[key].n++;
        if (o.status !== 'ملغي') map[key].total += o.total;
        if (new Date(o.createdAt) > new Date(map[key].last)) map[key].last = o.createdAt;
      });
      var list = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.n - a.n; });
      $('#custRows').innerHTML = list.map(function (c) {
        return '<tr><td class="cust"><b>' + c.name + '</b></td><td dir="ltr" style="color:#9A928E">' + c.phone + '</td>' +
          '<td>' + c.n + '</td><td class="total">' + money(c.total) + '</td>' +
          '<td style="color:#9A928E">' + new Date(c.last).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + '</td></tr>';
      }).join('');
      $('#custEmpty').hidden = list.length > 0;
    });
  }

  /* ---------- menu management ------------------------------------------- */
  function renderMenuMgmt() {
    var host = $('#mgList');
    if (!host || !state.menu) return;
    host.innerHTML = state.menu.sections.map(function (sec) {
      return '<div class="mg-sec"><h3>' + sec.name + '</h3>' + sec.items.map(function (it) {
        var price = it.sizes ? Math.min.apply(null, Object.keys(it.sizes).map(function (k) { return it.sizes[k]; })) : it.price;
        return '<div class="mg-row" data-id="' + it.id + '">' +
          '<div class="nm">' + it.name + (it.sizes ? '<small>يبدأ من — الأسعار بتتغير من ملف المنيو</small>' : '<small>' + (it.desc ? it.desc.slice(0, 46) : '') + '</small>') + '</div>' +
          '<input type="number" min="0" step="5" value="' + price + '" aria-label="سعر ' + it.name + '"' + (it.sizes ? ' disabled title="الصنف ده ليه أكتر من حجم"' : '') + '>' +
          '<button class="toggle" type="button" role="switch" aria-pressed="' + (it.available === false ? 'false' : 'true') + '" aria-label="متاح ' + it.name + '"></button>' +
          '</div>';
      }).join('') + '</div>';
    }).join('');

    $$('.mg-row').forEach(function (row) {
      var id = row.dataset.id;
      var input = $('input', row);
      if (input && !input.disabled) {
        input.addEventListener('change', function () {
          var v = Math.max(0, Number(input.value) || 0);
          S.menu.saveItem(id, { price: v }).then(function () { flash('اتحفظ سعر ' + (S.menu.find(id) || {}).name); });
        });
      }
      var tg = $('.toggle', row);
      tg.addEventListener('click', function () {
        var on = tg.getAttribute('aria-pressed') === 'true';
        tg.setAttribute('aria-pressed', String(!on));
        S.menu.saveItem(id, { available: !on }).then(function () { flash((!on ? 'متاح: ' : 'مقفول: ') + (S.menu.find(id) || {}).name); });
      });
    });
  }

  $('#resetMenuBtn').addEventListener('click', function () {
    S.menu.resetOverrides().then(function () {
      S.menu.load().then(function (d) { state.menu = d; renderMenuMgmt(); flash('رجعت أسعار المنيو الأصلية'); });
    });
  });
  $('#logoutBtn').addEventListener('click', function () {
    S.session.clear();
    location.reload();
  });

  /* ---------- new order alert ------------------------------------------- */
  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var now = ctx.currentTime;
      [880, 1320].forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now + i * 0.18);
        g.gain.exponentialRampToValueAtTime(0.22, now + i * 0.18 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.16);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + i * 0.18); o.stop(now + i * 0.18 + 0.2);
      });
      setTimeout(function () { ctx.close(); }, 800);
    } catch (e) {}
  }

  function showAlert(order) {
    $('#alertTitle').textContent = 'طلب جديد #' + order.id;
    $('#alertText').textContent = (order.customer.name || '') + ' · ' + money(order.total) + ' جنيه · ' + (order.lines || []).length + ' أصناف';
    var a = $('#alert');
    a.classList.add('show');
    beep();
    setTimeout(function () { a.classList.remove('show'); }, 9000);
  }
  $('#alertClose').addEventListener('click', function () { $('#alert').classList.remove('show'); });
  $('#alert').addEventListener('click', function (e) {
    if (e.target.id === 'alertClose') return;
    $('#alert').classList.remove('show');
    setView('orders');
  });

  function startWatching() {
    S.orders.list().then(function (all) {
      state.lastSeenId = all.length ? Math.max.apply(null, all.map(function (o) { return o.id; })) : 0;
    });
    setInterval(function () {
      S.orders.list().then(function (all) {
        var max = all.length ? Math.max.apply(null, all.map(function (o) { return o.id; })) : 0;
        if (state.lastSeenId !== null && max > state.lastSeenId) {
          var fresh = all.filter(function (o) { return o.id > state.lastSeenId; })[0];
          if (fresh) showAlert(fresh);
          state.lastSeenId = max;
          render();
        }
      });
    }, 5000);
    /* same-tab events (e.g. an order placed in another tab fires storage only,
       but this covers anything created inside this document) */
    S.subscribe(function (type, detail) {
      if (type === 'orders' && detail && detail.type === 'create') render();
    });
  }

  $('#seedBtn').addEventListener('click', function () {
    S.orders.seedDemo().then(function () { render(); flash('تحميل طلبات تجريبية'); });
  });

  document.addEventListener('DOMContentLoaded', boot);
})();
