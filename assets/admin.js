/* FRY CHICK — admin dashboard behaviour */
(function () {
  'use strict';
  var S = window.FCStore;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = S.money;

  var state = { view: 'orders', status: 'الكل', q: '', menu: null, open: null, lastSeenId: null, all: [], drivers: [] };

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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function flash(msg) {
    var f = $('#flash');
    f.textContent = msg;
    f.classList.add('show');
    setTimeout(function () { f.classList.remove('show'); }, 1800);
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {}
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash('اللينك اتنسخ'); },
        function () { legacyCopy(text); flash('اللينك اتنسخ'); });
    } else { legacyCopy(text); flash('اللينك اتنسخ'); }
  }

  /* ---------- auth ------------------------------------------------------- */
  function boot() {
    $('#todayDate').textContent = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('#gate').hidden = false;
    $('#app').hidden = true;
    S.session.check().then(function (authed) {
      if (authed) { showApp(); return; }
      setTimeout(function () { $('#pass').focus(); }, 80);
    });
  }

  $('#gateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var val = $('#pass').value;
    var btn = $('#gateForm button[type=submit]');
    if (btn) btn.disabled = true;
    $('#gateErr').textContent = '';
    S.session.login(val).then(function () {
      $('#pass').value = '';
      showApp();
    }).catch(function (err) {
      $('#gateErr').textContent = (err && err.message) || 'كلمة السر غلط، جرب تاني';
      $('#pass').value = '';
      $('#pass').focus();
    }).then(function () { if (btn) btn.disabled = false; });
  });

  function showApp() {
    $('#gate').hidden = true;
    $('#app').hidden = false;
    S.menu.load().then(function (data) {
      state.menu = data;
      renderMenuMgmt();
      renderSettings();
      loadDrivers();
      render().then(startWatching);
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
    if (v === 'settings') { renderSettings(); loadDrivers(); }
    if (v === 'orders') render();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-view]');
    if (a) { e.preventDefault(); setView(a.dataset.view); }
  });

  /* ---------- orders ----------------------------------------------------- */
  function matches(o) {
    if (state.status && state.status !== 'الكل' && o.status !== state.status) return false;
    var q = String(state.q || '').replace(/[#\s-]/g, '').toLowerCase();
    if (!q) return true;
    return String(o.number || o.code || '').toLowerCase().indexOf(q) > -1 ||
      String(o.customer.phone || '').replace(/\s/g, '').indexOf(q) > -1 ||
      String(o.customer.name || '').toLowerCase().indexOf(q) > -1;
  }

  function render() {
    return S.orders.list().then(function (all) {
      state.all = all;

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

      var counts = { 'الكل': all.length };
      S.STATUS.forEach(function (s) { counts[s] = all.filter(function (o) { return o.status === s; }).length; });
      var box = $('#filters');
      box.innerHTML = ['الكل'].concat(S.STATUS).map(function (s) {
        return '<button class="f' + (state.status === s ? ' on' : '') + '" type="button" data-status="' + s + '">' + s + '<b>' + (counts[s] || 0) + '</b></button>';
      }).join('');
      $$('.f[data-status]', box).forEach(function (b) {
        b.addEventListener('click', function () { state.status = b.dataset.status; render(); });
      });

      var list = all.filter(matches);
      var rows = $('#rows');
      rows.innerHTML = list.map(function (o) {
        var items = (o.lines || []).map(function (l) { return l.qty + '× ' + l.name; }).join('، ');
        return '<tr data-id="' + esc(o.number || o.id) + '">' +
          '<td class="oid">#' + esc(o.number || o.id) + '</td>' +
          '<td class="cust"><b>' + esc(o.customer.name || '—') + '</b><small>' + esc(o.customer.phone || '') + '</small></td>' +
          '<td class="addr">' + esc(o.mode === 'pickup' ? 'استلام من الفرع' : (o.customer.address || '—')) + '</td>' +
          '<td class="items">' + esc(items) + '</td>' +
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
    }).catch(function (err) {
      $('#tblInfo').textContent = (err && err.message) || 'مش عارفين نجيب الطلبات';
    });
  }

  $('#q').addEventListener('input', function (e) {
    state.q = e.target.value.trim();
    render();
  });
  $('#refreshBtn').addEventListener('click', function () { render(); flash('اتحدّث'); });
  $('#bellBtn').addEventListener('click', function () { state.status = 'جديد'; setView('orders'); });

  /* ---------- drawer ----------------------------------------------------- */
  function openOrder(ref) {
    S.orders.getAdmin(ref).then(function (o) {
      if (!o) return;
      state.open = o;
      var id = o.number || o.id;
      $('#drawerTitle').textContent = 'طلب #' + id;
      var lines = (o.lines || []).map(function (l) {
        var meta = [l.size, l.spice, l.choice].filter(Boolean).join(' · ');
        var ex = (l.extras || []).map(function (e) { return e.name; }).join(' + ');
        return '<div class="line-row"><div>' + esc(l.name) + ' × ' + l.qty + (meta ? '<small>' + esc(meta) + '</small>' : '') + (ex ? '<small>+ ' + esc(ex) + '</small>' : '') + '</div><b>' + money(l.unit * l.qty) + '</b></div>';
      }).join('');

      $('#drawerBody').innerHTML =
        '<div class="dsec"><h4>الحالة</h4>' + pill(o.status) + ' <span style="color:#9A928E;font-size:.75rem;margin-inline-start:6px">' + timeOf(o.createdAt) + '</span></div>' +
        '<div class="dsec"><h4>العميل</h4>' +
          '<div class="kv"><span>الاسم</span><b>' + esc(o.customer.name || '—') + '</b></div>' +
          '<div class="kv"><span>الموبايل</span><b dir="ltr"><a href="tel:' + esc(o.customer.phone) + '">' + esc(o.customer.phone || '—') + '</a></b></div>' +
          '<div class="kv"><span>طريقة الاستلام</span><b>' + (o.mode === 'pickup' ? 'استلام من الفرع' : 'توصيل') + '</b></div>' +
          '<div class="kv"><span>العنوان</span><b style="max-width:60%;text-align:end">' + esc(o.customer.address || '—') + '</b></div>' +
          (o.customer.notes ? '<div class="kv"><span>ملاحظات</span><b style="max-width:60%;text-align:end">' + esc(o.customer.notes) + '</b></div>' : '') +
        '</div>' +
        driverBlock(o) +
        '<div class="dsec"><h4>الأصناف</h4>' + lines +
          '<div class="line-row" style="border:0;margin-top:6px"><b>الإجمالي</b><b style="color:#FD6B16">' + money(o.total) + ' جنيه</b></div>' +
        '</div>' +
        '<div class="dsec"><h4>سجل الحالة</h4>' +
          (o.history || []).map(function (h) {
            return '<div class="kv"><span>' + timeOf(h.at) + '</span><b>' + esc(h.status) + '</b></div>';
          }).join('') +
        '</div>';

      $('#drawerFoot').innerHTML = '<div class="status-btns">' +
        S.STATUS.map(function (s) {
          var cls = s === 'ملغي' ? 'sbtn cancel' : 'sbtn';
          return '<button class="' + cls + (o.status === s ? ' on' : '') + '" type="button" data-set="' + s + '">' + s + '</button>';
        }).join('') + '</div>';

      $$('[data-set]').forEach(function (b) {
        b.addEventListener('click', function () {
          b.disabled = true;
          S.orders.updateStatus(id, b.dataset.set).then(function () {
            flash('الطلب #' + id + ' بقى ' + b.dataset.set);
            openOrder(id);
            render();
            if (state.view === 'delivery') renderDelivery();
          }).catch(function (err) {
            b.disabled = false;
            flash((err && err.message) || 'مش عارفين نحفظ');
          });
        });
      });

      var copyBtn = $('#drawerBody [data-copy]');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () { copy(S.drivers.link(copyBtn.dataset.copy)); });
      }
      var sel = $('#drvSel');
      if (sel) {
        sel.addEventListener('change', function () {
          S.orders.update(id, { driver_id: sel.value || null }).then(function () {
            flash(sel.value ? 'اتعيّن الدليفري' : 'اتشال الدليفري');
            openOrder(id);
            render();
          }).catch(function (err) {
            flash((err && err.message) || 'مش عارفين نعيّن');
          });
        });
      }

      $('#drawer').hidden = false;
      requestAnimationFrame(function () {
        $('#drawer').classList.add('show');
        $('#dbd').classList.add('show');
      });
    }).catch(function (err) {
      flash((err && err.message) || 'مش عارفين نفتح الطلب');
    });
  }

  function driverBlock(o) {
    if (!S.remote) return '';
    var opts = ['<option value="">— مفيش دليفري —</option>'].concat(
      state.drivers.map(function (d) {
        var sel = o.driver && o.driver.id === d.id ? ' selected' : '';
        return '<option value="' + esc(d.id) + '"' + sel + '>' + esc(d.name) + (d.active ? '' : ' (موقوف)') + '</option>';
      })
    ).join('');
    return '<div class="dsec"><h4>الدليفري والتتبع</h4>' +
      (o.driver && o.driver.token
        ? '<div class="kv"><span>لينك التتبع</span><b><button class="sbtn mini" type="button" data-copy="' + esc(o.driver.token) + '">انسخ اللينك</button></b></div>'
        : '<div class="kv"><span>لينك التتبع</span><b style="color:#9A928E">عيّن دليفري الأول</b></div>') +
      '<select class="drv-sel" id="drvSel" aria-label="تعيين دليفري">' + opts + '</select>' +
      '<p style="color:#9A928E;font-size:.7rem;margin-top:8px;line-height:1.6">الدليفري بيفتح اللينك على موبايله ويسيبه مفتوح، والموقع بيتبعت للعميل كل ٥ ثواني.</p>' +
      '</div>';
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
    var list = state.all.filter(function (o) { return o.status === 'مع الدليفري'; });
    $('#deliveryRows').innerHTML = list.map(function (o) {
      return '<tr data-id="' + esc(o.number || o.id) + '"><td class="oid">#' + esc(o.number || o.id) + '</td>' +
        '<td class="cust"><b>' + esc(o.customer.name || '') + '</b><small>' + esc(o.customer.phone || '') + '</small></td>' +
        '<td class="addr">' + esc(o.customer.address || '—') + '</td>' +
        '<td class="total">' + money(o.total) + '</td><td>' + pill(o.status) + '</td></tr>';
    }).join('');
    $$('#deliveryRows tr').forEach(function (tr) {
      tr.addEventListener('click', function () { openOrder(tr.dataset.id); });
    });
    $('#deliveryEmpty').hidden = list.length > 0;
  }

  /* ---------- reports ---------------------------------------------------- */
  function bar(label, value, max, suffix) {
    var pct = max ? Math.round((value / max) * 100) : 0;
    return '<div class="bar-row"><span>' + esc(label) + '</span><span>' + money(value) + (suffix || '') + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div>';
  }
  function renderReports() {
    var all = state.all;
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
  }

  /* ---------- customers -------------------------------------------------- */
  function renderCustomers() {
    var map = {};
    state.all.forEach(function (o) {
      var key = o.customer.phone || o.customer.name;
      if (!key) return;
      if (!map[key]) map[key] = { name: o.customer.name, phone: o.customer.phone, n: 0, total: 0, last: o.createdAt };
      map[key].n++;
      if (o.status !== 'ملغي') map[key].total += o.total;
      if (new Date(o.createdAt) > new Date(map[key].last)) map[key].last = o.createdAt;
    });
    var list = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.n - a.n; });
    $('#custRows').innerHTML = list.map(function (c) {
      return '<tr><td class="cust"><b>' + esc(c.name) + '</b></td><td dir="ltr" style="color:#9A928E">' + esc(c.phone) + '</td>' +
        '<td>' + c.n + '</td><td class="total">' + money(c.total) + '</td>' +
        '<td style="color:#9A928E">' + new Date(c.last).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + '</td></tr>';
    }).join('');
    $('#custEmpty').hidden = list.length > 0;
  }

  /* ---------- menu management ------------------------------------------- */
  function renderMenuMgmt() {
    var host = $('#mgList');
    if (!host || !state.menu) return;
    host.innerHTML = state.menu.sections.map(function (sec) {
      return '<div class="mg-sec"><h3>' + esc(sec.name) + '</h3>' + sec.items.map(function (it) {
        var price = it.sizes ? Math.min.apply(null, Object.keys(it.sizes).map(function (k) { return it.sizes[k]; })) : it.price;
        return '<div class="mg-row" data-id="' + esc(it.id) + '">' +
          '<div class="nm">' + esc(it.name) + (it.sizes ? '<small>يبدأ من — الأسعار بتتغير من ملف المنيو</small>' : '<small>' + esc((it.desc || '').slice(0, 46)) + '</small>') + '</div>' +
          '<input type="number" min="0" step="5" value="' + price + '" aria-label="سعر ' + esc(it.name) + '"' + (it.sizes ? ' disabled title="الصنف ده ليه أكتر من حجم"' : '') + '>' +
          '<button class="toggle" type="button" role="switch" aria-pressed="' + (it.available === false ? 'false' : 'true') + '" aria-label="متاح ' + esc(it.name) + '"></button>' +
          '</div>';
      }).join('') + '</div>';
    }).join('');

    $$('.mg-row').forEach(function (row) {
      var id = row.dataset.id;
      var input = $('input', row);
      if (input && !input.disabled) {
        input.addEventListener('change', function () {
          var v = Math.max(0, Number(input.value) || 0);
          S.menu.saveItem(id, { price: v }).then(function () {
            flash('اتحفظ سعر ' + ((S.menu.find(id) || {}).name || ''));
          }).catch(function (err) {
            flash((err && err.message) || 'مش عارفين نحفظ السعر');
          });
        });
      }
      var tg = $('.toggle', row);
      tg.addEventListener('click', function () {
        var on = tg.getAttribute('aria-pressed') === 'true';
        tg.setAttribute('aria-pressed', String(!on));
        S.menu.saveItem(id, { available: !on }).then(function () {
          flash((!on ? 'متاح: ' : 'مقفول: ') + ((S.menu.find(id) || {}).name || ''));
        }).catch(function (err) {
          tg.setAttribute('aria-pressed', String(on));
          flash((err && err.message) || 'مش عارفين نحفظ');
        });
      });
    });
  }

  $('#resetMenuBtn').addEventListener('click', function () {
    S.menu.resetOverrides().then(function () {
      S.menu.load().then(function (d) { state.menu = d; renderMenuMgmt(); flash('رجعت أسعار المنيو الأصلية'); });
    }).catch(function (err) {
      flash((err && err.message) || 'مش عارفين نرجّع الأسعار');
    });
  });
  $('#logoutBtn').addEventListener('click', function () {
    S.session.logout().then(function () { location.reload(); });
  });

  /* ---------- settings + drivers ---------------------------------------- */
  function renderSettings() {
    var mode = $('#setMode');
    if (mode) mode.textContent = S.remote ? 'قاعدة بيانات على السيرفر' : 'localStorage (المتصفح)';
    var api = $('#setApi');
    if (api) {
      api.textContent = S.remote ? S.apiBase : 'مش متظبط';
      api.style.direction = 'ltr';
      api.style.fontSize = '.72rem';
      api.style.wordBreak = 'break-all';
    }
    var pass = $('#setPass');
    if (pass) pass.textContent = S.remote ? 'متحفوظة على السيرفر' : 'بصمة SHA-256 في config.js';
    var note = $('#setNote');
    if (note) {
      note.textContent = S.remote
        ? 'الطلبات في قاعدة بيانات Neon، وتتشاف من أي جهاز. التتبع المباشر شغال.'
        : 'لسه في الوضع المحلي: الطلبات على الجهاز ده بس، والتتبع المباشر مش شغال.';
    }
    var card = $('#driversCard');
    if (card) card.hidden = !S.remote;
  }

  function loadDrivers() {
    if (!S.remote) return Promise.resolve();
    return S.drivers.list().then(function (list) {
      state.drivers = list;
      var host = $('#driversList');
      if (!host) return;
      host.innerHTML = list.length ? list.map(function (d) {
        return '<div class="drv-row">' +
          '<div><b>' + esc(d.name) + '</b><small>' + esc(d.phone || '') + (d.liveOrders ? ' · ' + d.liveOrders + ' في الطريق' : '') + '</small></div>' +
          '<button class="sbtn mini" type="button" data-copy="' + esc(d.token) + '">لينك</button>' +
          '<button class="sbtn mini" type="button" data-toggle="' + esc(d.id) + '" data-active="' + (d.active ? '1' : '0') + '">' + (d.active ? 'إيقاف' : 'تشغيل') + '</button>' +
          '</div>';
      }).join('') : '<p style="color:#9A928E;font-size:.8rem">لسه مفيش دليفري. ضيف واحد تحت.</p>';

      $$('#driversList [data-copy]').forEach(function (b) {
        b.addEventListener('click', function () { copy(S.drivers.link(b.dataset.copy)); });
      });
      $$('#driversList [data-toggle]').forEach(function (b) {
        b.addEventListener('click', function () {
          S.drivers.update(b.dataset.toggle, { active: b.dataset.active !== '1' }).then(function () {
            loadDrivers();
            flash('اتظبط');
          }).catch(function (err) { flash((err && err.message) || 'مش عارفين'); });
        });
      });
    }).catch(function () {});
  }

  var addForm = $('#addDriverForm');
  if (addForm) {
    addForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#drvName').value.trim();
      var phone = $('#drvPhone').value.replace(/\s/g, '');
      if (name.length < 2) { flash('اكتب اسم الدليفري'); return; }
      S.drivers.create({ name: name, phone: phone || null }).then(function (d) {
        $('#drvName').value = '';
        $('#drvPhone').value = '';
        copy(S.drivers.link(d.token));
        loadDrivers();
        flash('اتضاف ' + d.name + ' — اللينك اتنسخ');
      }).catch(function (err) {
        flash((err && err.message) || 'مش عارفين نضيف');
      });
    });
  }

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
    $('#alertTitle').textContent = 'طلب جديد #' + (order.number || order.id);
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

  function maxId(list) {
    return list.reduce(function (m, o) { return Math.max(m, Number(o.id) || 0); }, 0);
  }

  var watchTimer = null;
  function startWatching() {
    state.lastSeenId = maxId(state.all);
    if (watchTimer) clearInterval(watchTimer);
    watchTimer = setInterval(function () {
      if (document.hidden) return;
      if (state.view !== 'orders' && state.view !== 'delivery') return;
      S.orders.list().then(function (all) {
        var max = maxId(all);
        if (state.lastSeenId !== null && max > state.lastSeenId) {
          var fresh = all.filter(function (o) { return Number(o.id) > state.lastSeenId; });
          if (fresh.length) showAlert(fresh[0]);
          state.lastSeenId = max;
          render().then(function () {
            if (state.view === 'delivery') renderDelivery();
          });
        }
      }).catch(function () {});
    }, 8000);
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { render(); loadDrivers(); }
  });

  $('#seedBtn').addEventListener('click', function () {
    S.orders.seedDemo().then(function () {
      render();
      flash('تحميل طلبات تجريبية');
    }).catch(function (err) {
      flash((err && err.message) || 'مش عارفين');
    });
  });
  var clearBtn = $('#clearDemoBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      S.orders.clearDemo().then(function (r) {
        render();
        flash('اتمسح ' + ((r && r.deleted) || 0) + ' طلب تجريبي');
      }).catch(function (err) {
        flash((err && err.message) || 'مش عارفين');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
