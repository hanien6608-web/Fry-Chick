/* FRY CHICK — storefront behaviour */
(function () {
  'use strict';
  var S = window.FCStore;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = S.money;

  var SIZES = { L: 'صغير', XL: 'وسط', XXL: 'كبير' };
  var SPICE = { 'كلاسيك': 'الطعم الأصلي', 'حار': 'صوص فاير' };

  /* ---------- shared chrome ---------------------------------------------- */
  function updateBadge() {
    var n = S.cart.count();
    $$('[data-cart-count]').forEach(function (b) {
      b.textContent = n;
      b.hidden = n === 0;
    });
    $$('[data-cart-total]').forEach(function (b) { b.textContent = money(S.cart.total()); });
  }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status');
      t.innerHTML = '<span class="ic">✓</span><span class="msg"></span>';
      document.body.appendChild(t);
    }
    $('.msg', t).textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function updateOpenState() {
    var el = $('#openState');
    if (!el) return;
    var now = new Date();
    var h = now.getHours() + now.getMinutes() / 60;
    var lateMorning = now.getDay() === 5 || now.getDay() === 6;
    var open = h >= 14.5 || h < (lateMorning ? 3.5 : 2.5);
    el.textContent = open ? 'مفتوح دلوقتي' : 'مقفول دلوقتي — بنفتح ٢:٣٠ م';
    el.parentNode.style.color = open ? '' : '#C9A227';
  }

  function initChrome() {
    updateBadge();
    updateOpenState();
    S.subscribe(function (type) { if (type === 'cart') updateBadge(); });

    var burger = $('[data-burger]');
    if (burger) burger.addEventListener('click', function () { location.href = 'menu.html'; });

    /* install prompt (PWA) */
    var deferred = null, bar = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); deferred = e;
      if (localStorage.getItem('fc.install.dismissed') === '1') return;
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'install';
        bar.innerHTML =
          '<img src="img/logo.webp" alt="" width="40" height="40">' +
          '<div><b>ثبّت فراي تشيك على الموبايل</b><small>تفتح بسرعة وتشتغل من غير نت</small></div>' +
          '<button class="btn btn-red" type="button">تثبيت</button>' +
          '<button class="x" type="button" aria-label="إغلاق">✕</button>';
        document.body.appendChild(bar);
        $('.btn', bar).addEventListener('click', function () {
          bar.classList.remove('show');
          if (deferred) { deferred.prompt(); deferred = null; }
        });
        $('.x', bar).addEventListener('click', function () {
          bar.classList.remove('show');
          localStorage.setItem('fc.install.dismissed', '1');
        });
      }
      setTimeout(function () { bar.classList.add('show'); }, 2500);
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  /* ---------- item sheet ------------------------------------------------- */
  var sheetState = null;

  function buildSheet() {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="backdrop" id="bd"></div>' +
      '<div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" hidden>' +
        '<div class="sheet-grip"></div>' +
        '<div class="sheet-inner">' +
          '<div class="sheet-head">' +
            '<div style="flex:1">' +
              '<h2 id="sheetTitle"></h2>' +
              '<p class="desc" id="sheetDesc" style="color:var(--muted);font-size:.8rem;margin-top:4px"></p>' +
            '</div>' +
            '<img id="sheetImg" src="" alt="" width="88" height="88" loading="lazy">' +
            '<button class="sheet-close" type="button" aria-label="إغلاق">✕</button>' +
          '</div>' +
          '<div id="sheetOpts"></div>' +
          '<div class="opt-group">' +
            '<div class="opt-title"><b>ملاحظات للمطبخ</b><span>اختياري</span></div>' +
            '<textarea id="sheetNote" rows="2" placeholder="مثال: من غير مخلل، صوص زيادة"></textarea>' +
          '</div>' +
          '<div class="sheet-foot">' +
            '<div class="tot"><small>الإجمالي</small><b><span id="sheetTotal">0</span> <span style="color:var(--orange);font-size:.7rem">جنيه</span></b></div>' +
            '<div class="qty"><button type="button" data-q="-1" aria-label="تقليل">−</button><span id="sheetQty">1</span><button type="button" data-q="1" aria-label="زيادة">+</button></div>' +
            '<button class="btn btn-red" type="button" id="sheetAdd"><span>أضف للسلة</span></button>' +
          '</div>' +
        '</div>' +
      '</div>';
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

    $('#bd').addEventListener('click', closeSheet);
    $('.sheet-close').addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

    $$('#sheet .qty button').forEach(function (b) {
      b.addEventListener('click', function () {
        sheetState.qty = Math.max(1, sheetState.qty + Number(b.dataset.q));
        $('#sheetQty').textContent = sheetState.qty;
        paintTotal();
      });
    });
    $('#sheetAdd').addEventListener('click', addFromSheet);
  }

  function paintTotal() {
    if (!sheetState) return;
    var it = sheetState.item;
    var base = sheetState.size && it.sizes ? it.sizes[sheetState.size] : (it.price || 0);
    var ex = sheetState.extras.reduce(function (n, id) {
      var e = sheetState.allExtras.filter(function (x) { return x.id === id; })[0];
      return n + (e ? e.price : 0);
    }, 0);
    $('#sheetTotal').textContent = money((base + ex) * sheetState.qty);
  }

  function openSheet(item, allExtras, presetSpice) {
    if (!item) return;
    if (!$('#sheet')) buildSheet();
    var sizes = item.sizes ? Object.keys(item.sizes) : [];
    sheetState = {
      item: item,
      qty: 1,
      size: sizes.indexOf('XL') > -1 ? 'XL' : (sizes[0] || null),
      spice: item.spice ? 'كلاسيك' : null,
      choice: item.choice ? item.choice.options[0] : null,
      extras: [],
      allExtras: allExtras || []
    };
    if (presetSpice) sheetState.spice = presetSpice;

    $('#sheetTitle').textContent = item.name;
    $('#sheetDesc').textContent = item.desc || '';
    var img = $('#sheetImg');
    if (item.img) { img.src = item.img; img.style.display = ''; } else { img.style.display = 'none'; }

    var html = '';
    if (item.spice) {
      html += '<div class="opt-group"><div class="opt-title"><b>الطعم</b><span>مطلوب</span></div><div class="radio-row">' +
        ['حار', 'كلاسيك'].map(function (k) {
          return '<button class="radio-opt" type="button" role="radio" data-spice="' + k + '" aria-checked="' + (k === sheetState.spice) + '">' +
            '<span class="mark"></span><span><b>' + k + '</b><small>' + SPICE[k] + '</small></span></button>';
        }).join('') + '</div></div>';
    }
    if (sizes.length) {
      html += '<div class="opt-group"><div class="opt-title"><b>الحجم</b><span>السعر بيتغير مع الحجم</span></div><div class="size-3">' +
        sizes.map(function (k) {
          return '<button class="size-opt" type="button" data-size="' + k + '" aria-pressed="' + (k === sheetState.size) + '">' +
            '<b>' + k + '</b><small>' + SIZES[k] + '</small><span style="color:var(--orange);font-size:.8rem;font-weight:900;margin-top:2px">' + money(item.sizes[k]) + ' <span style="font-size:.62rem">جنيه</span></span></button>';
        }).join('') + '</div></div>';
    }
    if (item.choice) {
      html += '<div class="opt-group"><div class="opt-title"><b>' + item.choice.label + '</b><span>اختار واحد</span></div><div class="radio-row">' +
        item.choice.options.map(function (o) {
          return '<button class="radio-opt" type="button" role="radio" data-choice="' + o + '" aria-checked="' + (o === sheetState.choice) + '">' +
            '<span class="mark"></span><span><b>' + o + '</b></span></button>';
        }).join('') + '</div></div>';
    }
    if (sheetState.allExtras.length) {
      html += '<div class="opt-group"><div class="opt-title"><b>إضافات</b><span>اختياري</span></div>' +
        sheetState.allExtras.map(function (e) {
          return '<div class="check-row" role="checkbox" aria-checked="false" data-extra="' + e.id + '">' +
            '<span class="check"></span><span class="nm">' + e.name + '</span><span class="pr">+' + money(e.price) + '</span></div>';
        }).join('') + '</div>';
    }
    $('#sheetOpts').innerHTML = html;
    $('#sheetNote').value = '';
    $('#sheetQty').textContent = '1';
    paintTotal();

    $$('[data-spice]', $('#sheetOpts')).forEach(function (b) {
      b.addEventListener('click', function () {
        sheetState.spice = b.dataset.spice;
        $$('[data-spice]', $('#sheetOpts')).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      });
    });
    $$('[data-size]', $('#sheetOpts')).forEach(function (b) {
      b.addEventListener('click', function () {
        sheetState.size = b.dataset.size;
        $$('[data-size]', $('#sheetOpts')).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        paintTotal();
      });
    });
    $$('[data-choice]', $('#sheetOpts')).forEach(function (b) {
      b.addEventListener('click', function () {
        sheetState.choice = b.dataset.choice;
        $$('[data-choice]', $('#sheetOpts')).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      });
    });
    $$('[data-extra]', $('#sheetOpts')).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.extra;
        var i = sheetState.extras.indexOf(id);
        if (i > -1) sheetState.extras.splice(i, 1); else sheetState.extras.push(id);
        b.setAttribute('aria-checked', String(i === -1));
        paintTotal();
      });
    });

    $('#sheet').hidden = false;
    requestAnimationFrame(function () {
      $('#sheet').classList.add('show');
      $('#bd').classList.add('show');
      document.body.style.overflow = 'hidden';
    });
  }

  function closeSheet() {
    var s = $('#sheet');
    if (!s) return;
    s.classList.remove('show');
    $('#bd').classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(function () { s.hidden = true; }, 260);
  }

  function addFromSheet() {
    var st = sheetState; if (!st) return;
    var it = st.item;
    var extras = st.extras.map(function (id) {
      return st.allExtras.filter(function (x) { return x.id === id; })[0];
    }).filter(Boolean);
    var line = {
      id: it.id, name: it.name, img: it.img || '',
      size: st.size, sizes: it.sizes || null, price: it.price || 0,
      spice: st.spice, choice: st.choice, extras: extras, qty: st.qty,
      note: ($('#sheetNote').value || '').trim()
    };
    S.cart.add(line);
    closeSheet();
    toast('اتضاف للسلة: ' + it.name);
  }

  /* ---------- menu rendering --------------------------------------------- */
  var menuData = null;

  function itemCard(it, opts) {
    opts = opts || {};
    var out = it.available === false;
    var sizes = it.sizes ? Object.keys(it.sizes) : [];
    var minPrice = sizes.length ? Math.min.apply(null, sizes.map(function (k) { return it.sizes[k]; })) : it.price;
    var h = document.createElement('article');
    h.className = 'item' + (it.img ? ' has-img' : '');
    h.dataset.id = it.id;

    var media = it.img ? '<div class="item-media"><img src="' + it.img + '" alt="' + it.name + '" width="120" height="120" loading="lazy" decoding="async"></div>' : '';
    var sizeRow = sizes.length ? '<div class="size-row">' + sizes.map(function (k, i) {
      return '<button class="size-opt" type="button" data-size="' + k + '" aria-pressed="' + (i === (sizes.indexOf('XL') > -1 ? sizes.indexOf('XL') : 0)) + '"><b>' + k + '</b><span data-price>' + money(it.sizes[k]) + '</span></button>';
    }).join('') + '</div>' : '';
    var spiceRow = it.spice ? '<div class="spice-sm" data-spice><button type="button" aria-pressed="true" data-v="كلاسيك">كلاسيك</button><button type="button" aria-pressed="false" data-v="حار">حار</button></div>' : '';

    h.innerHTML = media +
      '<div>' +
        '<h3>' + it.name + (it.badge ? ' <span class="card-tag" style="position:static">' + it.badge + '</span>' : '') + '</h3>' +
        (it.desc ? '<p class="desc">' + it.desc + '</p>' : '') +
        sizeRow +
        (spiceRow ? '<div style="margin-top:8px">' + spiceRow + '</div>' : '') +
        '<div class="foot">' +
          '<div class="price">' + (sizes.length ? '<small style="color:var(--muted);font-weight:400">من</small> ' : '') + '<span data-price-main>' + money(minPrice) + '</span> <small>جنيه</small></div>' +
          '<button class="add" type="button" aria-label="أضف ' + it.name + '"' + (out ? ' disabled' : '') + '>' + (out ? '✕' : '+') + '</button>' +
        '</div>' +
        (out ? '<div style="color:#FF6B6B;font-size:.74rem;margin-top:6px">غير متاح دلوقتي</div>' : '') +
      '</div>';

    /* size buttons on the card update the shown price */
    if (sizes.length) {
      var main = $('[data-price-main]', h);
      $$('[data-size]', h).forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          $$('[data-size]', h).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          main.textContent = money(it.sizes[b.dataset.size]);
        });
      });
    }
    $$('[data-v]', h).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        $$('[data-v]', h).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      });
    });
    var addBtn = $('.add', h);
    if (addBtn && !out) {
      addBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var hasOptions = sizes.length || it.spice || it.choice || opts.forceSheet;
        if (hasOptions) { openSheet(it, menuData.extras); return; }
        S.cart.add({ id: it.id, name: it.name, img: it.img || '', price: it.price, qty: 1, extras: [] });
        toast('اتضاف للسلة: ' + it.name);
      });
    }
    h.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      openSheet(it, menuData.extras);
    });
    return h;
  }

  function cardNode(it) {
    var a = document.createElement('article');
    a.className = 'card';
    a.innerHTML =
      '<div class="card-media' + (it.fit === 'wide' ? ' wide' : '') + '"><img src="' + (it.img || 'img/logo.webp') + '" alt="' + it.name + '" width="300" height="300" loading="lazy" decoding="async">' +
      (it.badge ? '<span class="card-tag">' + it.badge + '</span>' : '') + '</div>' +
      '<div class="card-body"><h3>' + it.name + '</h3>' +
      (it.desc ? '<p>' + it.desc + '</p>' : '') +
      '<div class="card-foot"><div class="price">' + money(it.price || Math.min.apply(null, Object.keys(it.sizes || {}).map(function (k) { return it.sizes[k]; }))) + ' <small>جنيه</small></div>' +
      '<button class="add" type="button" aria-label="أضف ' + it.name + '">+</button></div></div>';
    $('.add', a).addEventListener('click', function () { openSheet(it, menuData.extras); });
    $('.card-media', a).addEventListener('click', function () { openSheet(it, menuData.extras); });
    return a;
  }

  /* ---------- pages ------------------------------------------------------ */
  function pageHome() {
    S.menu.load().then(function (data) {
      menuData = data;
      var all = [];
      data.sections.forEach(function (s) { s.items.forEach(function (it) { all.push(it); }); });
      var best = all.filter(function (it) { return it.badge || ['rocket', 'magnum', 'bomb', 'dynamite-box', 'meal-family', 'mozzarella-fry'].indexOf(it.id) > -1; }).slice(0, 4);
      var grid = $('#bestGrid');
      if (grid) best.forEach(function (it) { grid.appendChild(cardNode(it)); });

      var chips = $('#catChips');
      if (chips) {
        data.sections.forEach(function (s) {
          var a = document.createElement('a');
          a.className = 'chip';
          a.href = 'menu.html#' + s.id;
          a.innerHTML = '<span class="ico">' + (SECT_ICON[s.id] || SECT_ICON.default) + '</span><b>' + s.name + '</b>';
          chips.appendChild(a);
        });
        var off = document.createElement('a');
        off.className = 'chip chip--offers';
        off.href = 'offers.html';
        off.innerHTML = '<span class="ico">' + SECT_ICON.offers + '</span><b>عروض</b>';
        chips.appendChild(off);
      }

      var tot = $('#totalCount');
      if (tot) tot.textContent = all.length;

      /* hero: spice toggle + add button */
      var rocket = S.menu.find('rocket');
      var heroSpice = 'كلاسيك';
      $$('[data-hero-spice]').forEach(function (b) {
        b.addEventListener('click', function () {
          heroSpice = b.dataset.heroSpice;
          $$('[data-hero-spice]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        });
      });
      var heroAdd = $('#heroAdd');
      if (heroAdd && rocket) {
        heroAdd.addEventListener('click', function () { openSheet(rocket, data.extras, heroSpice); });
      }
    });
  }

  var SECT_ICON = {
    sandwiches: '<svg viewBox="0 0 24 24"><path d="M3 13h18M5 13V9a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v4M4 13v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    wraps: '<svg viewBox="0 0 24 24"><path d="M6 4h12a2 2 0 0 1 2 2v9a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V6a2 2 0 0 1 2-2z"/><path d="M6 9h12M6 14h12"/></svg>',
    monsters: '<svg viewBox="0 0 24 24"><path d="M12 2 4 20h16L12 2z"/><path d="M8.5 13h7"/></svg>',
    meals: '<svg viewBox="0 0 24 24"><path d="M3 11a9 9 0 0 1 18 0z"/><path d="M2 15h20M4 19h16"/></svg>',
    sides: '<svg viewBox="0 0 24 24"><path d="M7 3v8M10 3v8M7 11v10M10 11v10M17 3c-1.5 2-1.5 6 0 8v10"/></svg>',
    rizzo: '<svg viewBox="0 0 24 24"><path d="M4 10h16l-2 9H6l-2-9z"/><path d="M8 6c0-2 1-3 2-3M13 6c0-2 1-3 2-3"/></svg>',
    sauces: '<svg viewBox="0 0 24 24"><path d="M12 3s5 6 5 10a5 5 0 0 1-10 0c0-4 5-10 5-10z"/></svg>',
    drinks: '<svg viewBox="0 0 24 24"><path d="M6 4h12l-1 16H7L6 4z"/><path d="M6 9h12"/></svg>',
    offers: '<svg viewBox="0 0 24 24"><path d="m4 12 8-8 8 8-8 8-8-8z"/><circle cx="12" cy="12" r="2.2"/></svg>',
    default: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>'
  };

  function pageMenu() {
    S.menu.load().then(function (data) {
      menuData = data;
      var host = $('#sections');
      var chips = $('#chips');
      var empty = $('#noResults');
      var searchInput = $('#q');

      data.sections.forEach(function (sec) {
        var block = document.createElement('section');
        block.className = 'sect-block';
        block.id = sec.id;
        block.dataset.section = sec.id;
        block.innerHTML = '<div class="sect-bar"><span class="sect-ribbon">' + sec.name + '</span><small>' + sec.note + '</small></div>';
        if (sec.compact) {
          var list = document.createElement('div');
          list.className = 'compact-list';
          sec.items.forEach(function (it) {
            var row = document.createElement('div');
            row.className = 'row';
            row.dataset.id = it.id;
            row.innerHTML = '<b>' + it.name + '</b><span class="price">' + money(it.price) + ' <small style="color:var(--orange);font-size:.62rem">جنيه</small></span>' +
              '<button class="add" type="button" aria-label="أضف ' + it.name + '">+</button>';
            $('.add', row).addEventListener('click', function () {
              S.cart.add({ id: it.id, name: it.name, price: it.price, qty: 1, extras: [] });
              toast('اتضاف للسلة: ' + it.name);
            });
            list.appendChild(row);
          });
          block.appendChild(list);
        } else {
          sec.items.forEach(function (it) {
            if (it.feature) {
              var f = document.createElement('article');
              f.className = 'feature';
              f.dataset.id = it.id;
              f.innerHTML = '<img src="' + it.img + '" alt="' + it.name + '" width="640" height="360" loading="lazy" decoding="async">' +
                '<span class="feature-tag">الأكثر طلبًا</span>' +
                '<div class="feature-body"><h3>' + it.name + '</h3><p class="desc">' + it.desc + '</p>' +
                '<div class="foot"><div class="price" style="font-size:1.8rem">' + money(it.price) + ' <small>جنيه</small></div>' +
                '<button class="btn btn-red" type="button" data-add>' + '<span>+ أضف للسلة</span></button></div></div>';
              $('[data-add]', f).addEventListener('click', function () { openSheet(it, data.extras); });
              block.appendChild(f);
              return;
            }
            block.appendChild(itemCard(it));
          });
        }
        host.appendChild(block);
      });

      /* chips */
      var allChip = document.createElement('button');
      allChip.className = 'chip'; allChip.type = 'button'; allChip.textContent = 'الكل';
      allChip.setAttribute('aria-pressed', 'true'); allChip.dataset.filter = 'all';
      chips.appendChild(allChip);
      data.sections.forEach(function (sec) {
        var c = document.createElement('button');
        c.className = 'chip'; c.type = 'button'; c.textContent = sec.name;
        c.setAttribute('aria-pressed', 'false'); c.dataset.filter = sec.id;
        chips.appendChild(c);
      });
      var offChip = document.createElement('button');
      offChip.className = 'chip chip--offers'; offChip.type = 'button'; offChip.textContent = 'عروض';
      offChip.setAttribute('aria-pressed', 'false'); offChip.dataset.filter = 'offers';
      chips.appendChild(offChip);

      function applyFilter(f) {
        $$('.sect-block').forEach(function (b) {
          b.hidden = !(f === 'all' || b.dataset.section === f);
        });
        if (f === 'offers') { location.href = 'offers.html'; }
      }
      chips.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        $$('.chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        applyFilter(b.dataset.filter);
        if (b.dataset.filter !== 'offers') history.replaceState(null, '', '#' + (b.dataset.filter === 'all' ? '' : b.dataset.filter));
      });

      /* search */
      var t;
      searchInput.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () {
          var q = searchInput.value.trim();
          if (!q) {
            $$('.sect-block').forEach(function (b) { b.hidden = false; });
            $$('.item, .row, .feature').forEach(function (i) { i.hidden = false; });
            empty.hidden = true;
            return;
          }
          var hits = 0;
          $$('.sect-block').forEach(function (b) {
            var secHits = 0;
            $$('.item, .row, .feature', b).forEach(function (i) {
              var it = S.menu.find(i.dataset.id);
              var hay = (it ? it.name + ' ' + (it.desc || '') : i.textContent);
              var ok = hay.indexOf(q) > -1;
              i.hidden = !ok;
              if (ok) secHits++;
            });
            b.hidden = secHits === 0;
            hits += secHits;
          });
          empty.hidden = hits > 0;
        }, 120);
      });

      if (location.hash) {
        var id = location.hash.slice(1);
        var target = $('#' + id);
        if (target) {
          $$('.chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.filter === id)); });
        }
      }

      /* sticky cart bar */
      var bar = $('#cartbar');
      function syncBar() {
        var n = S.cart.count();
        if (!bar) return;
        bar.classList.toggle('show', n > 0);
        $('#barCount').textContent = n;
        $('#barTotal').textContent = money(S.cart.total());
      }
      syncBar();
      S.subscribe(function (t) { if (t === 'cart') syncBar(); });
    });
  }

  function pageCart() {
    var list = $('#cartList');
    var summary = $('#cartSummary');
    var formWrap = $('#checkout');
    var emptyBox = $('#cartEmpty');
    var confirm = $('#confirm');

    function render() {
      var items = S.cart.items();
      if (!items.length) {
        list.innerHTML = '';
        emptyBox.hidden = false;
        formWrap.hidden = true;
        return;
      }
      emptyBox.hidden = true;
      formWrap.hidden = false;
      list.innerHTML = '';
      items.forEach(function (l) {
        var meta = [];
        if (l.size) meta.push('حجم ' + l.size);
        if (l.spice) meta.push(l.spice);
        if (l.choice) meta.push(l.choice);
        (l.extras || []).forEach(function (e) { meta.push('+ ' + e.name); });
        if (l.note) meta.push('ملاحظة: ' + l.note);
        var row = document.createElement('div');
        row.className = 'ci';
        row.innerHTML =
          '<img src="' + (l.img || 'img/logo.webp') + '" alt="" width="64" height="64" loading="lazy">' +
          '<div><h3>' + l.name + '</h3><div class="meta">' + meta.join(' · ') + '</div>' +
          '<div class="ctl"><div class="qty"><button type="button" data-d="-1" aria-label="تقليل">−</button><span>' + l.qty + '</span><button type="button" data-d="1" aria-label="زيادة">+</button></div>' +
          '<button class="rm" type="button">حذف</button>' +
          '<span class="price">' + money(l.unit * l.qty) + ' <small>جنيه</small></span></div></div>';
        $$('[data-d]', row).forEach(function (b) {
          b.addEventListener('click', function () {
            S.cart.setQty(l.key, l.qty + Number(b.dataset.d));
            render();
          });
        });
        $('.rm', row).addEventListener('click', function () { S.cart.remove(l.key); render(); });
        list.appendChild(row);
      });

      var total = S.cart.total();
      $('#sumCount').textContent = S.cart.count();
      $('#sumTotal').textContent = money(total);
      $('#grandTotal').textContent = money(total);
      $('#payTotal').textContent = money(total);
    }

    render();

    var mode = 'delivery';
    $$('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.dataset.mode;
        $$('[data-mode]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $('#addrField').hidden = mode !== 'delivery';
      });
    });

    formWrap.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#fName').value.trim();
      var phone = $('#fPhone').value.replace(/\s/g, '');
      var address = $('#fAddr').value.trim();
      var notes = $('#fNotes').value.trim();
      if (name.length < 3) { toast('اكتب اسمك بالكامل'); $('#fName').focus(); return; }
      if (!/^01[0-9]{9}$/.test(phone)) { toast('رقم الموبايل لازم ١١ رقم ويبدأ بـ 01'); $('#fPhone').focus(); return; }
      if (mode === 'delivery' && address.length < 8) { toast('اكتب العنوان بالتفصيل'); $('#fAddr').focus(); return; }

      var btn = $('button[type=submit]', formWrap);
      if (btn) { btn.disabled = true; }
      S.orders.create({
        mode: mode,
        customer: { name: name, phone: phone, address: mode === 'delivery' ? address : '', notes: notes }
      }).then(function (order) {
        var url = 'track.html?order=' + encodeURIComponent(order.number || order.code || order.id) + '&new=1';
        if (order.token) url += '&t=' + encodeURIComponent(order.token);
        location.href = url;
      }).catch(function (err) {
        if (btn) { btn.disabled = false; }
        toast(err && err.message ? err.message : 'مش عارفين نبعت الطلب. جرب تاني أو كلمنا.');
      });
    });
  }

  /* ---------- خريطة التتبع المباشر ---------------------------------------
     مفيش مكتبة خرائط: صور مربعات OpenStreetMap بتتحط بإحداثيات Web Mercator،
     والدليفري نقطة بتتحرك. لو الصور مش جات (نت ضعيف) الخريطة تفضل غامقة
     والنقطة تبان — مش بنكسر الصفحة. */
  var TILE = 256, ZOOM = 16;
  var OSM = 'https://tile.openstreetmap.org/';

  function project(lat, lng, z) {
    var scale = TILE * Math.pow(2, z);
    var clamped = Math.max(-85, Math.min(85, lat));
    var sin = Math.sin(clamped * Math.PI / 180);
    return {
      x: (lng + 180) / 360 * scale,
      y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale
    };
  }

  function LiveMap(host) {
    if (!host) return null;

    var tiles = document.createElement('div');
    tiles.className = 'map-tiles';
    var msg = document.createElement('div');
    msg.className = 'map-msg';
    var credit = document.createElement('span');
    credit.className = 'map-credit';
    credit.textContent = '© OpenStreetMap';
    var driverPin = document.createElement('span');
    driverPin.className = 'map-pin map-pin--driver';
    driverPin.hidden = true;
    var branchPin = document.createElement('span');
    branchPin.className = 'map-pin map-pin--branch';
    branchPin.hidden = true;

    host.appendChild(tiles);
    host.appendChild(driverPin);
    host.appendChild(branchPin);
    host.appendChild(credit);
    host.appendChild(msg);

    var center = null, have = {}, branch = null, last = null;

    function size() { return { w: host.clientWidth || 0, h: host.clientHeight || 0 }; }

    function place() {
      var s = size();
      if (!center || !s.w) return;
      var c = project(center.lat, center.lng, ZOOM);
      var ox = c.x - s.w / 2, oy = c.y - s.h / 2;
      if (last) {
        var d = project(last.lat, last.lng, ZOOM);
        driverPin.hidden = false;
        driverPin.style.left = (d.x - ox) + 'px';
        driverPin.style.top = (d.y - oy) + 'px';
      }
      if (branch) {
        var b = project(branch.lat, branch.lng, ZOOM);
        branchPin.hidden = false;
        branchPin.style.left = (b.x - ox) + 'px';
        branchPin.style.top = (b.y - oy) + 'px';
      }
    }

    function render() {
      var s = size();
      if (!s.w || !s.h || !center) return;
      var c = project(center.lat, center.lng, ZOOM);
      var ox = c.x - s.w / 2, oy = c.y - s.h / 2;
      var x0 = Math.floor(ox / TILE), x1 = Math.floor((ox + s.w) / TILE);
      var y0 = Math.floor(oy / TILE), y1 = Math.floor((oy + s.h) / TILE);
      var want = {};

      for (var tx = x0; tx <= x1; tx++) {
        for (var ty = y0; ty <= y1; ty++) {
          var key = tx + '/' + ty;
          want[key] = 1;
          var img = have[key];
          if (!img) {
            img = document.createElement('img');
            img.alt = '';
            img.width = TILE;
            img.height = TILE;
            img.decoding = 'async';
            img.src = OSM + ZOOM + '/' + tx + '/' + ty + '.png';
            tiles.appendChild(img);
            have[key] = img;
          }
          img.style.left = Math.round(tx * TILE - ox) + 'px';
          img.style.top = Math.round(ty * TILE - oy) + 'px';
        }
      }
      Object.keys(have).forEach(function (k) {
        if (want[k]) return;
        if (have[k].parentNode) have[k].parentNode.removeChild(have[k]);
        delete have[k];
      });
      place();
    }

    function recenter(lat, lng) { center = { lat: lat, lng: lng }; render(); }

    return {
      setBranch: function (b) { branch = b || null; place(); },
      setDriver: function (fix) {
        if (!fix) { driverPin.hidden = true; last = null; return; }
        last = fix;
        if (!center) { recenter(fix.lat, fix.lng); return; }
        var s = size();
        if (!s.w) return;
        var c = project(center.lat, center.lng, ZOOM);
        var p = project(fix.lat, fix.lng, ZOOM);
        var x = p.x - (c.x - s.w / 2), y = p.y - (c.y - s.h / 2);
        if (x < s.w * 0.22 || x > s.w * 0.78 || y < s.h * 0.22 || y > s.h * 0.78) {
          recenter(fix.lat, fix.lng);
        } else {
          place();
        }
      },
      dim: function (on) { driverPin.classList.toggle('is-stale', !!on); },
      message: function (text) {
        if (!text) { msg.hidden = true; msg.textContent = ''; return; }
        msg.hidden = false;
        msg.textContent = text;
      },
      refresh: function () { render(); }
    };
  }

  /* ---------- صفحة تتبع الطلب -------------------------------------------- */
  function pageTrack() {
    var params = new URLSearchParams(location.search);
    var ref = params.get('order');
    var token = params.get('t');
    var host = $('#trackBody');
    var map = LiveMap($('#liveMap'));
    var branch = (window.FC_CONFIG || {}).BRANCH;
    if (map && branch) map.setBranch(branch);

    var current = null;
    var timer = null;
    var tickTimer = null;

    var STEPS = [
      { k: 'جديد', t: 'الطلب اتسجل', d: 'مستني تأكيد المطعم على التليفون' },
      { k: 'في المطبخ', t: 'في المطبخ', d: 'بيتحضّر دلوقتي' },
      { k: 'مع الدليفري', t: 'مع الدليفري', d: 'الطلب في الطريق' },
      { k: 'تم التوصيل', t: 'تم التوصيل', d: 'بالهنا والشفا' }
    ];
    var PILL = { 'جديد': 'st-new', 'في المطبخ': 'st-kitchen', 'مع الدليفري': 'st-delivery', 'تم التوصيل': 'st-done', 'ملغي': 'st-cancel' };

    function timeOf(iso) {
      return new Date(iso).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
    }

    function paintStatus(status, history) {
      var idx = STEPS.map(function (s) { return s.k; }).indexOf(status);
      var cancelled = status === 'ملغي';
      var tl = $('#timeline');
      if (!tl) return;

      if (cancelled) {
        tl.innerHTML = '<div class="tl now"><h4>الطلب اتلغى</h4><p>لو ده مش متوقع، كلمنا على 01093913378</p></div>';
      } else {
        tl.innerHTML = STEPS.map(function (s, i) {
          var cls = i < idx ? 'done' : (i === idx ? 'now' : '');
          var stamp = '';
          (history || []).forEach(function (h) {
            if (h.status === s.k) stamp = timeOf(h.at);
          });
          return '<div class="tl ' + cls + '"><h4>' + s.t + '</h4><p>' + (stamp ? stamp + ' · ' : '') + s.d + '</p></div>';
        }).join('');
      }

      var pill = $('#statusPill');
      if (pill) {
        pill.className = 'status-pill ' + (PILL[status] || 'st-new');
        pill.textContent = status;
      }
    }

    function paintElapsed() {
      if (!current) return;
      var mins = Math.max(0, Math.round((Date.now() - new Date(current.createdAt).getTime()) / 60000));
      var e = $('#elapsed'), u = $('#elapsedUnit');
      if (!e) return;
      e.textContent = mins < 60 ? mins : Math.floor(mins / 60) + ':' + ('0' + (mins % 60)).slice(-2);
      if (u) u.textContent = mins < 60 ? 'دقيقة من الطلب' : 'ساعة من الطلب';
    }

    function paintDriver(live) {
      if (!map) return;
      var note = $('#mapNote');
      var statusEl = $('#mapStatus');
      var status = live ? live.status : (current && current.status);
      var driver = live ? live.driver : null;

      if (status === 'تم التوصيل') {
        if (note) { note.hidden = true; }
        map.setDriver(null);
        map.message('الطلب وصل · بالهنا والشفا');
        if (statusEl) statusEl.textContent = 'خلص';
        return;
      }
      if (status === 'ملغي') {
        if (note) { note.hidden = true; }
        map.setDriver(null);
        map.message('الطلب ملغي');
        if (statusEl) statusEl.textContent = '—';
        return;
      }

      if (!driver) {
        map.setDriver(null);
        if (note) note.hidden = true;
        if (status === 'مع الدليفري') {
          map.message('الدليفري في الطريق — التتبع يبدأ لما يفتح اللينك');
          if (statusEl) statusEl.textContent = 'مستنيين موقع الدليفري';
        } else {
          map.message('التتبع المباشر يشتغل لما طلبك يخرج مع الدليفري');
          if (statusEl) statusEl.textContent = 'لسه في المطبخ';
        }
        return;
      }

      map.message('');
      map.setDriver(driver);
      map.dim(driver.stale);

      if (statusEl) {
        statusEl.textContent = driver.name ? ('الدليفري: ' + driver.name) : 'موقع الدليفري';
      }
      if (note) {
        note.hidden = false;
        var secs = Math.max(0, Math.round(driver.ageSeconds || 0));
        if (driver.stale) {
          note.className = 'map-note is-stale';
          note.textContent = secs < 120
            ? ('آخر تحديث قبل ' + secs + ' ثانية')
            : ('آخر تحديث قبل ' + Math.round(secs / 60) + ' دقيقة');
        } else {
          note.className = 'map-note is-live';
          note.textContent = 'مباشر';
        }
      }
    }

    function poll() {
      if (!current) return;
      if (current.status === 'تم التوصيل' || current.status === 'ملغي') return;
      S.orders.live(current.number || current.code, token || undefined).then(function (live) {
        if (!live) return;
        var changed = live.status !== current.status;
        current.status = live.status;
        if (changed) paintStatus(live.status, live.history);
        paintDriver(live);
        if (live.status === 'تم التوصيل' || live.status === 'ملغي') stopPolling();
      }).catch(function () {
        if (map) map.message('النت واقع — بنحاول تاني');
      });
    }

    function stopPolling() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function startPolling() {
      stopPolling();
      if (document.hidden) return;
      poll();
      timer = setInterval(poll, 5000);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stopPolling(); return; }
      if (current) startPolling();
    });

    window.addEventListener('resize', function () { if (map) map.refresh(); });

    function find() {
      if (ref) return S.orders.get(ref, token);
      var last = S.orders.last();
      if (last) return S.orders.get(last.number, last.token);
      if (S.remote) return Promise.resolve(null);
      return S.orders.list().then(function (list) { return list[0] || null; });
    }

    find().then(function (order) {
      if (!order) {
        if (map) map.message('مفيش طلب نتابعه');
        host.innerHTML = '<div class="empty"><h2>مفيش طلب نتابعه</h2><p>لو لسه طلبت، اطلب من المنيو وهنعرضلك حالة الطلب هنا.</p><a class="btn btn-red" href="menu.html"><span>روح للمنيو</span></a></div>';
        return;
      }
      current = order;
      document.title = 'طلب ' + order.code + ' — فراي تشيك';
      $('#orderCode').textContent = order.code;
      $('#orderDate').textContent = new Date(order.createdAt).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

      if (params.get('new') === '1') {
        var fresh = $('#fresh');
        if (fresh) {
          fresh.hidden = false;
          if (S.remote) {
            fresh.innerHTML = '<b style="color:#4ADE80">طلبك وصل للمطعم</b> — هنتصل بيك على ' +
              '<a href="tel:' + (order.customer.phone || '01093913378') + '" style="color:#4ADE80;text-decoration:underline">' +
              (order.customer.phone || '01093913378') + '</a> نأكد الطلب. رقم طلبك <b>' + order.code + '</b>.';
          }
        }
      }
      if (S.remote) {
        var localNote = $('#localNote');
        if (localNote) localNote.hidden = true;
      }

      paintStatus(order.status, order.history);
      paintElapsed();
      tickTimer = setInterval(paintElapsed, 30000);

      var lines = $('#orderLines');
      lines.innerHTML = (order.lines || []).map(function (l) {
        return '<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><span>' + l.name + (l.size ? ' · ' + l.size : '') + (l.spice ? ' · ' + l.spice : '') + ' × ' + l.qty + '</span><b style="white-space:nowrap">' + money(l.unit * l.qty) + '</b></div>';
      }).join('');
      $('#orderTotal').textContent = money(order.total);
      $('#orderMode').textContent = order.mode === 'pickup' ? 'استلام من الفرع' : 'توصيل';
      $('#custName').textContent = order.customer.name || '';
      $('#custPhone').textContent = order.customer.phone || '';
      $('#custAddr').textContent = order.customer.address || 'استلام من الفرع — المقطم، أول شارع ٩';
      var call = $('#callBtn');
      if (call) call.href = 'tel:' + (order.customer.phone || '01093913378');

      paintDriver(null);
      startPolling();
    }).catch(function (err) {
      host.innerHTML = '<div class="empty"><h2>مش عارفين نجيب الطلب</h2><p>' +
        (err && err.message ? err.message : 'اتأكد من النت وجرب تاني') +
        '</p><a class="btn btn-red" href="index.html"><span>الرئيسية</span></a></div>';
    });
  }

  /* في وضع السيرفر الطلب بيوصل المطعم على طول، فالجملة اللي بتقول
     "اتسجل على الجهاز" بتبقى غلط — بنستبدلها بحاجة صحيحة. */
  function applyModeCopy() {
    if (!S.remote) return;
    var hint = $('#localHint');
    if (hint) {
      hint.innerHTML = 'طلبك بيروح للمطعم على طول، والمطعم بيكلمك على <a href="tel:01093913378" style="color:var(--orange);text-decoration:underline">01093913378</a> يأكد الطلب.';
    }
  }

  /* ---------- boot ------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    initChrome();
    applyModeCopy();
    var page = document.body.dataset.page;
    if (page === 'home') pageHome();
    if (page === 'menu') pageMenu();
    if (page === 'cart') pageCart();
    if (page === 'track') pageTrack();
  });

  window.FCUI = { toast: toast, openSheet: openSheet };
})();
