/* =====================================================================
   ZARA Redesign — core runtime shared by every page
   · Store (localStorage)         · Shared chrome (header / tab bar / footer)
   · Sheet controller (<dialog>)  · Toasts + live announcements
   · Product card + long-press    · NLP search parser
   · AI fit predictor + stylist   · QA / accessibility-map overlays
   ===================================================================== */
(function () {
  'use strict';

  const { PRODUCTS, DEPARTMENTS, SIZES } = window.ZDATA;
  const Z = (window.Z = {});
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  Z.$ = $; Z.$$ = $$;

  /* ------------------------------------------------------------------
     Utilities
     ------------------------------------------------------------------ */
  Z.money = (n) => '$' + n.toFixed(2);
  Z.esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  Z.product = (id) => PRODUCTS.find((p) => p.id === Number(id));
  Z.params = new URLSearchParams(location.search);
  Z.page = document.body.dataset.page;
  Z.isMobile = () => window.matchMedia('(max-width: 767.98px)').matches;
  Z.reducedMotion = () =>
    document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Z.haptic = (ms = 10) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* unsupported */ } };

  /* ------------------------------------------------------------------
     Store
     ------------------------------------------------------------------ */
  const KEY = 'zara-redesign-v1';
  const DEFAULTS = {
    v: 1,
    bag: [
      { id: 0, size: 'M', color: 'Tobacco', qty: 1 },
      { id: 1, size: 'S', color: 'Ivory', qty: 1 }
    ],
    wishlist: [3, 5],
    recent: [],
    searches: [],
    orders: [
      { no: 'ZR-260418', date: '2026-11-20', items: [{ id: 5, size: 'M', color: 'Grey marl', qty: 1 }], total: 214.92, step: 2, method: 'Standard delivery' }
    ],
    profile: { name: 'Alex Rivera', email: 'alex.rivera@example.com', height: 168, weight: 60, fit: 'regular', size: 'M', saved: true },
    settings: { theme: 'system', motion: 'system', text: 'default', aiPersonal: true, voice: true, saveChat: false },
    chat: []
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.v === 1) {
        return Object.assign(clone(DEFAULTS), raw, {
          settings: Object.assign({}, DEFAULTS.settings, raw.settings),
          profile: Object.assign({}, DEFAULTS.profile, raw.profile)
        });
      }
    } catch (e) { /* corrupted or blocked storage */ }
    return clone(DEFAULTS);
  }
  Z.state = loadState();
  const listeners = [];
  Z.on = (fn) => listeners.push(fn);
  Z.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(Z.state)); } catch (e) { /* private mode */ }
    listeners.forEach((fn) => fn(Z.state));
  };
  Z.resetDemo = () => { Z.state = clone(DEFAULTS); Z.save(); applyPrefs(); };

  /* Bag */
  Z.bagCount = () => Z.state.bag.reduce((n, l) => n + l.qty, 0);
  Z.addToBag = (id, size, color, qty = 1) => {
    const p = Z.product(id);
    color = color || p.colors[0].name;
    const line = Z.state.bag.find((l) => l.id === p.id && l.size === size && l.color === color);
    if (line) line.qty = Math.min(9, line.qty + qty);
    else Z.state.bag.push({ id: p.id, size, color, qty });
    Z.save();
    bumpBadges();
    Z.toast(`${p.name} · ${size} added to bag`, { icon: '✓', action: { label: 'View bag', href: 'bag.html' } });
  };
  Z.totals = (deliveryCost) => {
    const subtotal = Z.state.bag.reduce((s, l) => s + Z.product(l.id).price * l.qty, 0);
    const shipping = deliveryCost !== undefined ? deliveryCost : (subtotal === 0 || subtotal >= Z.FREE_SHIP ? 0 : 4.95);
    const tax = Math.round(subtotal * 0.08 * 100) / 100;
    return { subtotal, shipping, tax, total: subtotal + shipping + tax };
  };
  Z.FREE_SHIP = 50;

  /* Wish list */
  Z.isWished = (id) => Z.state.wishlist.includes(Number(id));
  Z.toggleWish = (id) => {
    id = Number(id);
    const p = Z.product(id);
    const on = !Z.isWished(id);
    Z.state.wishlist = on ? [...Z.state.wishlist, id] : Z.state.wishlist.filter((x) => x !== id);
    Z.save();
    $$(`[data-wish="${id}"]`).forEach(syncWishBtn);
    Z.toast(on ? `Saved ${p.name} to your wish list` : `Removed ${p.name} from your wish list`, {
      icon: on ? '♥' : '♡',
      action: on ? { label: 'View', href: 'account.html#wishlist' } : { label: 'Undo', onClick: () => Z.toggleWish(id) }
    });
    return on;
  };
  function syncWishBtn(btn) {
    const id = Number(btn.dataset.wish);
    const p = Z.product(id);
    const on = Z.isWished(id);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', `${on ? 'Remove' : 'Save'} ${p.name} ${on ? 'from' : 'to'} wish list`);
  }
  Z.pushRecent = (id) => {
    Z.state.recent = [Number(id), ...Z.state.recent.filter((x) => x !== Number(id))].slice(0, 8);
    Z.save();
  };

  /* ------------------------------------------------------------------
     Preferences → document attributes (theme / motion / text size)
     ------------------------------------------------------------------ */
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  function applyPrefs() {
    const s = Z.state.settings;
    const theme = s.theme === 'system' ? (darkMQ.matches ? 'dark' : 'light') : s.theme;
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (s.motion === 'reduce') root.dataset.motion = 'reduce'; else delete root.dataset.motion;
    if (s.text === 'large') root.dataset.text = 'large'; else delete root.dataset.text;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#0e0e0e' : '#ffffff';
    $$('[data-theme-toggle]').forEach((b) => {
      b.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      b.innerHTML = theme === 'dark' ? ICON.sun : ICON.moon;
    });
  }
  Z.applyPrefs = applyPrefs;
  darkMQ.addEventListener && darkMQ.addEventListener('change', applyPrefs);
  Z.setSetting = (key, value) => { Z.state.settings[key] = value; Z.save(); applyPrefs(); };
  Z.toggleTheme = () => {
    const now = document.documentElement.dataset.theme;
    Z.setSetting('theme', now === 'dark' ? 'light' : 'dark');
    Z.announce(`${now === 'dark' ? 'Light' : 'Dark'} theme on`);
  };

  /* ------------------------------------------------------------------
     Icons (inline SVG, decorative → aria-hidden)
     ------------------------------------------------------------------ */
  const svg = (d, extra = '') =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ${extra}>${d}</svg>`;
  const ICON = (Z.ICON = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    bag: svg('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    home: svg('<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
    grid: svg('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>'),
    spark: svg('<path d="M12 3l2 5.5L19.5 10.5 14 12.5 12 18l-2-5.5L4.5 10.5 10 8.5z"/><path d="M19 3v3M17.5 4.5h3"/>'),
    heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    send: svg('<path d="M4 12l16-8-6 16-2-7z"/>'),
    filter: svg('<path d="M4 6h16M7 12h10M10 18h4"/>'),
    thumbUp: svg('<path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 16.8 20H7"/>'),
    thumbDown: svg('<path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-2-2v-4H6a2 2 0 0 1-2-2.3l1.2-7A2 2 0 0 1 7.2 4H17"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>')
  });

  /* ------------------------------------------------------------------
     Shared chrome
     ------------------------------------------------------------------ */
  const NAV_DEPTS = ['Women', 'Men', 'Kids', 'Accessories', 'Beauty', 'Sale'];

  function renderChrome() {
    const currentDept = Z.page === 'shop' ? (Z.params.get('dept') || '') : '';
    const header = document.createElement('div');
    header.innerHTML = `
      <a class="skip-link" href="#main">Skip to main content</a>
      <header class="site-header">
        <div class="container header-bar">
          <a class="logo" href="index.html" aria-label="ZARA home">ZARA</a>
          <nav class="primary-nav" aria-label="Departments">
            <ul>
              ${NAV_DEPTS.map((d) => `<li><a href="shop.html?dept=${d}" class="${d === 'Sale' ? 'nav-sale' : ''}" ${currentDept === d ? 'aria-current="page"' : ''}>${d}</a></li>`).join('')}
            </ul>
          </nav>
          <div class="header-actions">
            <a class="header-stylist" href="stylist.html" ${Z.page === 'stylist' ? 'aria-current="page"' : ''}>✦ AI Stylist</a>
            <button class="icon-btn" type="button" data-open-search aria-label="Search products" aria-haspopup="dialog">${ICON.search}</button>
            <button class="icon-btn md-up" type="button" data-theme-toggle aria-label="Switch theme">${ICON.moon}</button>
            <a class="icon-btn md-up" href="account.html" aria-label="Account" ${Z.page === 'account' ? 'aria-current="page"' : ''}>${ICON.user}</a>
            <a class="icon-btn md-up" href="bag.html" data-bag-link ${Z.page === 'bag' ? 'aria-current="page"' : ''}>${ICON.bag}<span class="count-badge" data-bag-count></span></a>
          </div>
        </div>
      </header>`;
    document.body.prepend(...header.children);

    const tabs = [
      { id: 'home', href: 'index.html', label: 'Home', icon: ICON.home },
      { id: 'shop', href: 'shop.html', label: 'Shop', icon: ICON.grid },
      { id: 'stylist', href: 'stylist.html', label: 'Stylist', icon: ICON.spark, cls: 'tab-ai' },
      { id: 'bag', href: 'bag.html', label: 'Bag', icon: ICON.bag, badge: true },
      { id: 'account', href: 'account.html', label: 'Account', icon: ICON.user }
    ];
    const activeTab = Z.page === 'product' ? 'shop' : Z.page;
    const tabbar = document.createElement('nav');
    tabbar.className = 'tabbar';
    tabbar.setAttribute('aria-label', 'Primary');
    tabbar.innerHTML = tabs.map((t) => `
      <a href="${t.href}" class="${t.cls || ''}" ${activeTab === t.id ? 'aria-current="page"' : ''} ${t.badge ? 'data-bag-link' : ''}>
        ${t.icon}<span>${t.label}</span>${t.badge ? '<span class="count-badge" data-bag-count></span>' : ''}
      </a>`).join('');
    document.body.append(tabbar);

    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-col">
            <a class="logo" href="index.html" aria-label="ZARA home">ZARA</a>
            <p class="concept-note">Student UX/UI redesign concept for IT 114 Human–Computer Interaction 2. Not affiliated with or endorsed by ZARA or Inditex. No real orders or payments are processed.</p>
          </div>
          <nav class="footer-col" aria-labelledby="f-help"><h2 id="f-help">Help</h2>
            <a href="account.html#orders">Track an order</a>
            <a href="bag.html">Shipping &amp; returns</a>
            <button type="button" data-open-fit>Size guide</button>
          </nav>
          <nav class="footer-col" aria-labelledby="f-shop"><h2 id="f-shop">Shop</h2>
            ${NAV_DEPTS.slice(0, 4).map((d) => `<a href="shop.html?dept=${d}">${d}</a>`).join('')}
          </nav>
          <div class="footer-col"><h2>Project tools</h2>
            <button type="button" data-open-qa>Design QA &amp; accessibility map</button>
            <a href="spec.html">Design spec · tokens · flows</a>
            <button type="button" data-open-explain>How our AI works</button>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© 2026 Redesign concept · IT 114 Final Project</span>
          <nav aria-label="Legal"><ul>
            <li><a href="spec.html#privacy">Privacy</a></li>
            <li><a href="spec.html#accessibility">Accessibility statement</a></li>
          </ul></nav>
        </div>
      </div>`;
    const main = $('main');
    main.after(footer);

    const live = document.createElement('div');
    live.innerHTML = `
      <div class="toast-region" role="status" aria-live="polite" aria-atomic="false"></div>
      <div class="sr-only" aria-live="assertive" id="assertive"></div>`;
    document.body.append(...live.children);
  }

  function bumpBadges() {
    updateBadges();
    $$('[data-bag-count]').forEach((b) => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  }
  function updateBadges() {
    const n = Z.bagCount();
    $$('[data-bag-count]').forEach((b) => { b.textContent = n; b.hidden = n === 0; });
    $$('[data-bag-link]').forEach((a) => a.setAttribute('aria-label', `Shopping bag, ${n} item${n === 1 ? '' : 's'}`));
  }
  Z.on(updateBadges);

  /* ------------------------------------------------------------------
     Toasts & announcements
     ------------------------------------------------------------------ */
  Z.toast = (msg, opts = {}) => {
    const region = $('.toast-region');
    if (!region) return;
    while (region.children.length >= 2) region.firstElementChild.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `${opts.icon ? `<span class="toast__icon" aria-hidden="true">${opts.icon}</span>` : ''}<span class="toast__msg">${Z.esc(msg)}</span>`;
    if (opts.action) {
      const a = document.createElement(opts.action.href ? 'a' : 'button');
      a.className = 'toast__action';
      a.textContent = opts.action.label;
      if (opts.action.href) a.href = opts.action.href;
      else { a.type = 'button'; a.addEventListener('click', () => { opts.action.onClick(); dismiss(); }); }
      t.append(a);
    }
    region.append(t);
    let timer = setTimeout(dismiss, opts.duration || 4500);
    t.addEventListener('mouseenter', () => clearTimeout(timer));
    t.addEventListener('mouseleave', () => { timer = setTimeout(dismiss, 2000); });
    t.addEventListener('focusin', () => clearTimeout(timer));
    function dismiss() {
      t.classList.add('is-leaving');
      setTimeout(() => t.remove(), Z.reducedMotion() ? 0 : 200);
    }
  };
  Z.announce = (msg) => {
    const el = $('#assertive');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = msg; }, 50);
  };

  /* ------------------------------------------------------------------
     Sheet controller — native <dialog> gives focus containment + inert page
     ------------------------------------------------------------------ */
  Z.sheet = {
    open(id, opener) {
      const d = document.getElementById(id);
      if (!d || d.open) return d;
      d._opener = opener || document.activeElement;
      d.classList.remove('is-closing');
      d.showModal();
      const auto = d.querySelector('[autofocus]');
      if (auto) auto.focus();
      d.dispatchEvent(new CustomEvent('sheet:open'));
      return d;
    },
    close(idOrEl) {
      const d = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
      if (!d || !d.open || d.classList.contains('is-closing')) return;
      d.classList.add('is-closing');
      const finish = () => {
        d.classList.remove('is-closing');
        const panel = d.querySelector('.sheet__panel');
        if (panel) panel.style.transform = '';
        d.close();
        d.dispatchEvent(new CustomEvent('sheet:closed'));
        if (d._opener && document.contains(d._opener)) d._opener.focus({ preventScroll: true });
      };
      setTimeout(finish, Z.reducedMotion() ? 0 : 190);
    }
  };
  function wireSheet(d) {
    if (d._wired) return;
    d._wired = true;
    d.addEventListener('cancel', (e) => { e.preventDefault(); Z.sheet.close(d); });
    d.addEventListener('click', (e) => {
      if (e.target === d) Z.sheet.close(d);
      if (e.target.closest('[data-close]')) Z.sheet.close(d);
    });
    // Touch mechanic: drag the grabber / header down to dismiss (mobile bottom sheets)
    const panel = d.querySelector('.sheet__panel');
    const handles = $$('.sheet__grabber, .sheet__head', d);
    let startY = 0, dy = 0, t0 = 0, dragging = false;
    handles.forEach((h) => {
      h.addEventListener('pointerdown', (e) => {
        if (!Z.isMobile() || e.target.closest('button, a, input, select')) return;
        dragging = true; startY = e.clientY; dy = 0; t0 = performance.now();
        h.setPointerCapture(e.pointerId);
        panel.style.transition = 'none';
      });
      h.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        dy = Math.max(0, e.clientY - startY);
        panel.style.transform = `translateY(${dy}px)`;
      });
      const end = () => {
        if (!dragging) return;
        dragging = false;
        panel.style.transition = '';
        const velocity = dy / Math.max(1, performance.now() - t0);
        if (dy > 120 || velocity > 0.6) { Z.haptic(8); Z.sheet.close(d); }
        else panel.style.transform = '';
      };
      h.addEventListener('pointerup', end);
      h.addEventListener('pointercancel', end);
    });
  }
  Z.wireSheets = () => $$('dialog.sheet').forEach(wireSheet);

  /* Builds the standard sheet frame */
  Z.sheetHTML = (id, title, body, foot = '', cls = '') => `
    <dialog class="sheet ${cls}" id="${id}" aria-labelledby="${id}-title">
      <div class="sheet__panel">
        <div class="sheet__grabber" aria-hidden="true"></div>
        <div class="sheet__head">
          <h2 id="${id}-title">${title}</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">${ICON.close}</button>
        </div>
        <div class="sheet__body">${body}</div>
        ${foot ? `<div class="sheet__foot">${foot}</div>` : ''}
      </div>
    </dialog>`;

  /* ------------------------------------------------------------------
     Product card (organism) + long-press context menu
     ------------------------------------------------------------------ */
  Z.priceHTML = (p) =>
    p.was ? `<s><span class="sr-only">Was </span>${Z.money(p.was)}</s><span class="sale"><span class="sr-only">Now </span>${Z.money(p.price)}</span>` : Z.money(p.price);

  Z.cardHTML = (p, opts = {}) => {
    const tags = [...p.tags];
    if (opts.ai) tags.unshift('AI');
    return `
    <article class="card" data-card="${p.id}">
      <div class="card__media">
        <img src="${p.img}" alt="${Z.esc(p.alt)}" loading="lazy" width="330" height="440" />
        ${tags.length ? `<div class="card__tags">${tags.map((t) => t === 'AI' ? '<span class="ai-badge">AI pick</span>' : `<span class="tag ${t === 'SALE' ? 'tag--sale' : ''}">${t}</span>`).join('')}</div>` : ''}
        <button class="icon-btn card__wish" type="button" data-wish="${p.id}" aria-pressed="false" aria-label="Save ${Z.esc(p.name)} to wish list">${ICON.heart}</button>
        <button class="icon-btn card__add" type="button" data-quick="${p.id}" aria-haspopup="dialog" aria-label="Quick add ${Z.esc(p.name)}: choose size">${ICON.plus}</button>
      </div>
      <div class="card__body">
        <h3 class="card__title"><a href="product.html?id=${p.id}">${Z.esc(p.name)}</a></h3>
        <p class="card__price">${Z.priceHTML(p)}</p>
        <ul class="card__swatches" aria-label="${p.colors.length} colour${p.colors.length > 1 ? 's' : ''}: ${p.colors.map((c) => c.name).join(', ')}">
          ${p.colors.map((c) => `<li class="swatch" style="background:${c.hex}"></li>`).join('')}
        </ul>
      </div>
    </article>`;
  };
  Z.hydrateCards = (root = document) => $$('[data-wish]', root).forEach(syncWishBtn);

  function wireCards() {
    document.addEventListener('click', (e) => {
      const w = e.target.closest('[data-wish]');
      if (w) { e.preventDefault(); Z.toggleWish(w.dataset.wish); return; }
      const q = e.target.closest('[data-quick]');
      if (q) { e.preventDefault(); Z.openQuick(q.dataset.quick, q); return; }
    });
    // Long-press (450 ms) → contextual quick-actions sheet. Right-click / menu key do the same.
    let timer = null, startX = 0, startY = 0, card = null, fired = false;
    document.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('[data-card]');
      if (!c || e.target.closest('button') || e.button > 0) return;
      card = c; fired = false; startX = e.clientX; startY = e.clientY;
      c.classList.add('is-pressing');
      timer = setTimeout(() => {
        fired = true; Z.haptic(15);
        c.classList.remove('is-pressing');
        Z.openQuick(c.dataset.card, c.querySelector('.card__title a'));
      }, 450);
    });
    const cancel = () => { clearTimeout(timer); if (card) card.classList.remove('is-pressing'); };
    document.addEventListener('pointermove', (e) => { if (timer && (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10)) cancel(); });
    document.addEventListener('pointerup', cancel);
    document.addEventListener('pointercancel', cancel);
    document.addEventListener('click', (e) => { if (fired && e.target.closest('[data-card]')) { e.preventDefault(); fired = false; } }, true);
    document.addEventListener('contextmenu', (e) => {
      const c = e.target.closest('[data-card]');
      if (!c) return;
      e.preventDefault(); cancel();
      if (!$('#quickSheet').open) Z.openQuick(c.dataset.card, c.querySelector('.card__title a'));
    });
  }

  /* Quick-actions sheet (long-press menu + quick add) */
  let quickState = { id: null, size: null };
  Z.openQuick = (id, opener) => {
    const p = Z.product(id);
    quickState = { id: p.id, size: null };
    const rec = Z.state.settings.aiPersonal && Z.state.profile.saved ? Z.state.profile.size : null;
    const oneSize = p.sizes.length === 1;
    if (oneSize) quickState.size = p.sizes[0];
    $('#quickSheet .sheet__body').innerHTML = `
      <div class="ctx-head">
        <img src="${p.img}" alt="" />
        <div><p class="pdp__title" style="font-size:var(--fs-base)">${Z.esc(p.name)}</p><p class="card__price">${Z.priceHTML(p)}</p></div>
      </div>
      ${oneSize ? '<p class="muted" style="font-size:var(--fs-sm)">One size</p>' : `
      <div class="size-group" id="quickSizeGroup">
        <p class="opt-label" id="quickSizeLabel"><span>Select size</span>${rec ? `<span class="ai-badge">Your size: ${rec}</span>` : ''}</p>
        <div class="size-options" role="radiogroup" aria-labelledby="quickSizeLabel" style="margin-top:var(--s-1)">
          ${p.sizes.map((s) => { const out = p.soldOut.includes(s); return `<button type="button" class="size-opt" role="radio" aria-checked="false" data-qsize="${s}" ${out ? 'disabled aria-label="' + s + ', sold out"' : ''}>${s}${s === rec && !out ? '<span class="rec" aria-hidden="true">✦</span>' : ''}</button>`; }).join('')}
        </div>
        <p class="field-error" id="quickSizeErr" style="margin-top:var(--s-1)">Choose a size to add this to your bag.</p>
      </div>`}
      <button type="button" class="btn btn--block btn--lg" data-qadd style="margin-top:var(--s-2)">Add to bag</button>
      <div class="ctx-actions">
        <button type="button" data-wish="${p.id}" aria-pressed="false">${ICON.heart}<span>${Z.isWished(p.id) ? 'Remove from wish list' : 'Save to wish list'}</span></button>
        <a class="ai" href="stylist.html?ask=${encodeURIComponent('How should I style the ' + p.name + '?')}">${ICON.spark}<span>Ask the AI stylist how to wear it</span></a>
        <a href="product.html?id=${p.id}">${ICON.info}<span>View full details</span></a>
      </div>`;
    Z.hydrateCards($('#quickSheet'));
    Z.sheet.open('quickSheet', opener);
  };
  function wireQuick() {
    const d = $('#quickSheet');
    d.addEventListener('click', (e) => {
      const s = e.target.closest('[data-qsize]');
      if (s && !s.disabled) {
        quickState.size = s.dataset.qsize;
        $$('[data-qsize]', d).forEach((b) => b.setAttribute('aria-checked', String(b === s)));
        const g = $('#quickSizeGroup'); if (g) g.classList.remove('is-invalid');
      }
      if (e.target.closest('[data-qadd]')) {
        if (!quickState.size) {
          const g = $('#quickSizeGroup');
          g.classList.add('is-invalid');
          Z.announce('Choose a size to add this to your bag.');
          const first = $('[data-qsize]:not(:disabled)', d); if (first) first.focus();
          return;
        }
        Z.addToBag(quickState.id, quickState.size);
        Z.sheet.close(d);
      }
      const w = e.target.closest('[data-wish]');
      if (w) setTimeout(() => { $('span', w).textContent = Z.isWished(w.dataset.wish) ? 'Remove from wish list' : 'Save to wish list'; }, 0);
    });
    // arrow-key navigation inside radiogroups (WAI-ARIA pattern)
    d.addEventListener('keydown', Z.radioKeys);
  }
  Z.radioKeys = (e) => {
    const r = e.target.closest('[role="radio"]');
    if (!r || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const group = $$('[role="radio"]:not(:disabled)', r.closest('[role="radiogroup"]'));
    const i = group.indexOf(r);
    const next = group[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + group.length) % group.length];
    e.preventDefault(); next.focus(); next.click();
  };

  /* ------------------------------------------------------------------
     Natural-language query parser (search + stylist share it)
     ------------------------------------------------------------------ */
  const COLOR_WORDS = {
    black: 'Black', white: 'White', ivory: 'White', cream: 'White', grey: 'Grey', gray: 'Grey', charcoal: 'Grey',
    brown: 'Brown', camel: 'Brown', tan: 'Brown', beige: 'Brown', sand: 'Brown', pink: 'Pink', rose: 'Pink',
    green: 'Green', olive: 'Green', blue: 'Blue', navy: 'Blue', red: 'Red', crimson: 'Red'
  };
  const CATEGORY_WORDS = {
    blazer: 'Outerwear', jacket: 'Outerwear', coat: 'Outerwear', outerwear: 'Outerwear',
    shirt: 'Tops', blouse: 'Tops', top: 'Tops', cami: 'Tops', camisole: 'Tops',
    sweater: 'Knitwear', knit: 'Knitwear', jumper: 'Knitwear', cashmere: 'Knitwear',
    trousers: 'Bottoms', pants: 'Bottoms', trouser: 'Bottoms',
    dress: 'Dresses', dresses: 'Dresses', bag: 'Bags', tote: 'Bags', lipstick: 'Beauty', makeup: 'Beauty'
  };
  const OCCASION_WORDS = {
    office: 'office', work: 'office', meeting: 'office', interview: 'office', smart: 'office',
    dinner: 'dinner', evening: 'dinner', date: 'dinner', party: 'dinner', night: 'dinner',
    weekend: 'weekend', casual: 'weekend', brunch: 'weekend', everyday: 'weekend',
    cold: 'cool', cool: 'cool', winter: 'cool', layer: 'cool', layers: 'cool', layered: 'cool', rain: 'cool',
    warm: 'warm', summer: 'warm', beach: 'warm', hot: 'warm', manila: 'warm'
  };
  const DEPT_WORDS = { women: 'Women', womens: 'Women', woman: 'Women', men: 'Men', mens: 'Men', man: 'Men', kids: 'Kids', kid: 'Kids', child: 'Kids', accessories: 'Accessories', beauty: 'Beauty', sale: 'Sale' };
  const STOP = new Set(['a', 'an', 'the', 'for', 'and', 'with', 'in', 'to', 'me', 'my', 'i', 'look', 'outfit', 'something', 'need', 'want', 'show', 'find', 'under', 'below', 'less', 'than', 'over', 'above', 'of', 'on', 'set', 'pieces', 'piece', 'how', 'should', 'style', 'wear', 'it', 'what', 'is', 'good']);

  Z.parseQuery = (text) => {
    const q = String(text || '').toLowerCase();
    const out = { text: q.trim(), maxPrice: null, minPrice: null, colors: [], categories: [], occasions: [], dept: null, terms: [] };
    let m = q.match(/(?:under|below|less than|<|max|up to|budget)\s*\$?\s*(\d+)/);
    if (m) out.maxPrice = Number(m[1]);
    m = q.match(/(?:over|above|more than|>)\s*\$?\s*(\d+)/);
    if (m) out.minPrice = Number(m[1]);
    q.replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter(Boolean).forEach((w) => {
      const word = w.replace(/'s$/, '').replace(/'/g, '');
      if (/^\d+$/.test(word)) return;
      if (COLOR_WORDS[word]) { if (!out.colors.includes(COLOR_WORDS[word])) out.colors.push(COLOR_WORDS[word]); return; }
      if (CATEGORY_WORDS[word]) { if (!out.categories.includes(CATEGORY_WORDS[word])) out.categories.push(CATEGORY_WORDS[word]); out.terms.push(word); return; }
      if (OCCASION_WORDS[word]) { if (!out.occasions.includes(OCCASION_WORDS[word])) out.occasions.push(OCCASION_WORDS[word]); return; }
      if (DEPT_WORDS[word]) { out.dept = DEPT_WORDS[word]; return; }
      if (!STOP.has(word) && word.length > 2) out.terms.push(word);
    });
    return out;
  };
  Z.describeQuery = (pq) => {
    const bits = [];
    if (pq.dept) bits.push(pq.dept);
    pq.categories.forEach((c) => bits.push(c));
    pq.colors.forEach((c) => bits.push(c));
    pq.occasions.forEach((o) => bits.push({ office: 'Office', dinner: 'Evening', weekend: 'Casual', cool: 'Cool weather', warm: 'Warm weather' }[o]));
    if (pq.maxPrice) bits.push(`Under $${pq.maxPrice}`);
    if (pq.minPrice) bits.push(`Over $${pq.minPrice}`);
    return bits;
  };
  Z.matchProduct = (p, pq) => {
    if (pq.maxPrice && p.price > pq.maxPrice) return false;
    if (pq.minPrice && p.price < pq.minPrice) return false;
    if (pq.dept && pq.dept !== 'Sale' && p.dept !== pq.dept) return false;
    if (pq.dept === 'Sale' && !p.was) return false;
    if (pq.categories.length && !pq.categories.includes(p.category)) return false;
    if (pq.colors.length && !p.colors.some((c) => pq.colors.includes(c.group))) return false;
    if (pq.occasions.length && !p.occasions.some((o) => pq.occasions.includes(o))) return false;
    const free = pq.terms.filter((t) => !CATEGORY_WORDS[t]);
    if (free.length) {
      const hay = `${p.name} ${p.desc} ${p.category} ${p.dept} ${p.colors.map((c) => c.name).join(' ')}`.toLowerCase();
      if (!free.every((t) => hay.includes(t))) return false;
    }
    return true;
  };

  /* ------------------------------------------------------------------
     Track A · AI Fit Predictor (transparent, rule-based, on-device)
     Uses height/weight + fit preference + garment cut. Never uses
     gender, age, ethnicity or photos.
     ------------------------------------------------------------------ */
  Z.predictFit = (h, w, fit, product) => {
    const bmi = w / Math.pow(h / 100, 2);
    const edges = [18, 20.5, 24, 27.5];
    let idx = edges.findIndex((e) => bmi < e);
    if (idx === -1) idx = 4;
    if (h >= 182 && idx < 4) idx++;
    if (h <= 152 && idx > 0) idx--;
    if (fit === 'relaxed' && idx < 4) idx++;
    const nearest = Math.min(...edges.map((e) => Math.abs(bmi - e)));
    let conf = Math.round(70 + 24 * Math.min(1, nearest / 1.6));
    let size = SIZES[idx];
    const notes = [];
    if (product && product.fitNote && /oversized/i.test(product.fitNote) && fit === 'tailored' && idx > 0) {
      idx--; size = SIZES[idx]; notes.push('This piece runs oversized, so a closer fit means one size down.');
    }
    if (product && product.soldOut.includes(size)) {
      notes.push(`${size} is sold out in this item. You can join the restock list from the product page.`);
      conf = Math.max(60, conf - 6);
    }
    const fitLabel = { tailored: 'Close / tailored', regular: 'True to size', relaxed: 'Relaxed / oversized' }[fit];
    return {
      size, conf,
      level: conf >= 85 ? 'High' : conf >= 75 ? 'Medium' : 'Low',
      reasons: [
        `Your height (${h} cm) and weight (${w} kg) fall within our ${size} measurement band.`,
        `Fit preference “${fitLabel}”${fit === 'relaxed' ? ' moves you up one size.' : ' keeps the standard size.'}`,
        ...notes
      ]
    };
  };

  function fitSheetHTML() {
    const p = Z.state.profile;
    return Z.sheetHTML('fitSheet', 'Find my size', `
      <p style="margin-bottom:var(--s-2)"><span class="ai-badge">AI size estimate</span></p>
      <p class="muted" style="font-size:var(--fs-sm);margin-bottom:var(--s-2)">Two measurements, one preference. Calculated in this browser. Nothing is sent to a server.</p>
      <form id="fitForm" novalidate>
        <div class="two-col">
          <div class="field" id="fitHField">
            <label for="fitH">Height (cm)</label>
            <input class="input" id="fitH" name="h" type="number" inputmode="numeric" min="120" max="220" value="${p.height}" aria-describedby="fitHErr" required />
            <p class="field-error" id="fitHErr">Enter a height between 120 and 220 cm.</p>
          </div>
          <div class="field" id="fitWField">
            <label for="fitW">Weight (kg)</label>
            <input class="input" id="fitW" name="w" type="number" inputmode="numeric" min="30" max="200" value="${p.weight}" aria-describedby="fitWErr" required />
            <p class="field-error" id="fitWErr">Enter a weight between 30 and 200 kg.</p>
          </div>
        </div>
        <fieldset class="field">
          <legend class="label" style="font-size:var(--fs-sm);font-weight:600;margin-bottom:var(--s-05)">How do you like it to fit?</legend>
          <div class="seg-inline" style="display:grid;grid-template-columns:repeat(3,1fr)">
            ${[['tailored', 'Close'], ['regular', 'True to size'], ['relaxed', 'Relaxed']].map(([v, l]) => `<label><input type="radio" name="fit" value="${v}" ${p.fit === v ? 'checked' : ''} /><span style="justify-content:center">${l}</span></label>`).join('')}
          </div>
        </fieldset>
      </form>
      <div class="ai-card fit-result" aria-live="polite" id="fitResult"></div>
      <details class="accordion" style="margin-top:var(--s-2)">
        <summary>How is this calculated?</summary>
        <div><ul id="fitReasons" style="list-style:disc;padding-left:var(--s-3);display:grid;gap:var(--s-05)"></ul>
        <p style="margin-top:var(--s-1)">We do not use gender, age, ethnicity or photos. Estimates are checked across XS–XL so no size band gets lower accuracy.</p></div>
      </details>
      <label class="toggle-row" style="cursor:pointer">
        <span class="toggle-row__text"><strong>Save to my size profile</strong><span>Used to highlight your size across the store. You can delete it in Account.</span></span>
        <input type="checkbox" id="fitSave" ${p.saved ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--c-cta)" />
      </label>`,
      `<button type="button" class="btn btn--secondary" data-close>Cancel</button><button type="button" class="btn" id="fitApply">Use size</button>`);
  }
  let fitProduct = null;
  Z.openFit = (product, opener) => {
    fitProduct = product || null;
    computeFit();
    Z.sheet.open('fitSheet', opener);
  };
  function readFit() {
    const h = Number($('#fitH').value), w = Number($('#fitW').value);
    const fit = ($('#fitForm input[name="fit"]:checked') || {}).value || 'regular';
    const hOk = h >= 120 && h <= 220, wOk = w >= 30 && w <= 200;
    $('#fitHField').classList.toggle('is-invalid', !hOk);
    $('#fitWField').classList.toggle('is-invalid', !wOk);
    $('#fitH').setAttribute('aria-invalid', String(!hOk));
    $('#fitW').setAttribute('aria-invalid', String(!wOk));
    return { h, w, fit, ok: hOk && wOk };
  }
  let lastFit = null;
  function computeFit() {
    const v = readFit();
    const out = $('#fitResult');
    if (!v.ok) { out.innerHTML = '<p>Fix the highlighted measurement to see your size.</p>'; $('#fitApply').disabled = true; lastFit = null; return; }
    lastFit = Object.assign(Z.predictFit(v.h, v.w, v.fit, fitProduct), v);
    $('#fitApply').disabled = false;
    $('#fitApply').textContent = `Use size ${lastFit.size}`;
    out.innerHTML = `
      <span class="eyebrow">Recommended${fitProduct ? ' for ' + Z.esc(fitProduct.name) : ''}</span>
      <span class="fit-result__size">Size ${lastFit.size}</span>
      <div class="meter">
        <span>${lastFit.level} confidence · ${lastFit.conf}% of shoppers with similar measurements kept this size</span>
        <div class="meter__bar" aria-hidden="true"><span style="width:${lastFit.conf}%"></span></div>
      </div>
      ${lastFit.level === 'Low' ? '<p><strong>Tip:</strong> you are between sizes. Check the fit note on the product page or order both and return one for free.</p>' : ''}`;
    $('#fitReasons').innerHTML = lastFit.reasons.map((r) => `<li>${Z.esc(r)}</li>`).join('');
  }
  function wireFit() {
    $('#fitForm').addEventListener('input', computeFit);
    $('#fitApply').addEventListener('click', () => {
      if (!lastFit) return;
      if ($('#fitSave').checked) {
        Object.assign(Z.state.profile, { height: lastFit.h, weight: lastFit.w, fit: lastFit.fit, size: lastFit.size, saved: true });
      } else {
        Z.state.profile.saved = false;
      }
      Z.save();
      document.dispatchEvent(new CustomEvent('fit:apply', { detail: { size: lastFit.size, conf: lastFit.conf } }));
      Z.sheet.close('fitSheet');
      Z.toast(`Size ${lastFit.size} selected`, { icon: '✦' });
    });
  }

  /* ------------------------------------------------------------------
     Track A · AI explainability sheet
     ------------------------------------------------------------------ */
  function explainSheetHTML() {
    return Z.sheetHTML('explainSheet', 'How our AI works', `
      <div id="explainContext"></div>
      <div class="accordion">
        <details open><summary>What is AI here?</summary><div>
          Three features use AI: <strong>Picked for you</strong> on Home, the <strong>AI Stylist</strong> and <strong>Find my size</strong>.
          Anything they produce carries a <span class="ai-badge">AI</span> label. Prices, stock and product facts never come from AI.
        </div></details>
        <details><summary>What data is used?</summary><div>
          <ul style="list-style:disc;padding-left:var(--s-3);display:grid;gap:var(--s-05)">
            <li>Your saved size profile (height, weight, fit preference), if you chose to save it.</li>
            <li>Items you viewed in this browser.</li>
            <li>The words you type or say to the Stylist. Voice is converted to text and the audio is not stored.</li>
          </ul>
          Everything stays on this device. Nothing is sold or shared.
        </div></details>
        <details><summary>How we reduce bias</summary><div>
          Size estimates use measurements and garment cut only, never gender, age, ethnicity or photos.
          Stylist picks are ranked by your request, not by profit margin, and we show a range of prices when you set no budget.
        </div></details>
        <details><summary>Your controls</summary><div>
          Turn off personalisation, voice input or chat history in <a class="text-link" href="account.html#settings">Account → Settings</a>.
          You can delete all AI data in one tap. Rate any suggestion with thumbs up or down; a thumbs-down hides similar picks this session.
        </div></details>
      </div>`,
      `<a class="btn btn--secondary" href="account.html#settings">Privacy settings</a><button type="button" class="btn" data-close>Got it</button>`);
  }
  Z.openExplain = (ctx, opener) => {
    $('#explainContext').innerHTML = ctx ? `
      <div class="ai-card" style="margin-bottom:var(--s-2)">
        <div class="ai-card__head"><strong style="font-size:var(--fs-sm)">${Z.esc(ctx.title || 'Why you are seeing this')}</strong><span class="ai-badge">AI</span></div>
        <p>${Z.esc(ctx.text || '')}</p>
        ${ctx.signals && ctx.signals.length ? `<ul class="signal-list" aria-label="Signals used">${ctx.signals.map((s) => `<li>${Z.esc(s)}</li>`).join('')}</ul>` : ''}
      </div>` : '';
    Z.sheet.open('explainSheet', opener);
  };

  /* ------------------------------------------------------------------
     Track A · Stylist engine (transparent ranking, budget-aware)
     ------------------------------------------------------------------ */
  Z.stylist = (prompt, opts = {}) => {
    const pq = Z.parseQuery(prompt);
    const personal = Z.state.settings.aiPersonal;
    const hidden = opts.hidden || [];
    const dept = pq.dept && pq.dept !== 'Sale' ? pq.dept : (pq.dept === 'Sale' ? null : 'Women');
    let pool = PRODUCTS.filter((p) => !hidden.includes(p.id) && ['Outerwear', 'Tops', 'Knitwear', 'Bottoms', 'Dresses', 'Bags'].includes(p.category));
    if (dept) pool = pool.filter((p) => p.dept === dept || p.dept === 'Accessories');
    if (pq.dept === 'Sale') pool = pool.filter((p) => p.was);
    // anchor product ("how should I style the X?")
    const anchor = PRODUCTS.find((p) => pq.text.includes(p.name.toLowerCase()));
    const score = (p) => {
      let s = 0;
      pq.occasions.forEach((o) => { if (p.occasions.includes(o)) s += 3; });
      pq.colors.forEach((c) => { if (p.colors.some((x) => x.group === c)) s += 2; });
      pq.categories.forEach((c) => { if (p.category === c) s += 4; });
      if (personal && Z.state.recent.includes(p.id)) s += 1;
      if (personal && Z.state.profile.saved && p.soldOut.includes(Z.state.profile.size)) s -= 3;
      return s;
    };
    const ranked = pool.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s - a.s || a.p.price - b.p.price);
    const wantDress = pq.categories.includes('Dresses') || (pq.occasions.includes('dinner') && !pq.categories.length);
    const slots = anchor ? complementSlots(anchor.category)
      : wantDress ? [['Dresses'], ['Outerwear', 'Bags']]
      : pq.occasions.includes('cool') ? [['Outerwear'], ['Knitwear', 'Tops'], ['Bottoms']]
      : [['Outerwear', 'Knitwear'], ['Tops'], ['Bottoms']];
    if (pq.categories.length && !anchor && !wantDress) slots.unshift(pq.categories);
    const picks = anchor ? [anchor] : [];
    let total = anchor ? anchor.price : 0;
    slots.forEach((slot) => {
      if (picks.length >= 3) return;
      const cand = ranked.find(({ p }) => slot.includes(p.category) && !picks.includes(p) && (!pq.maxPrice || total + p.price <= pq.maxPrice));
      if (cand) { picks.push(cand.p); total += cand.p.price; }
    });
    const signals = Z.describeQuery(pq);
    if (personal && Z.state.profile.saved) signals.push(`Size ${Z.state.profile.size} (your profile)`);
    if (personal && Z.state.recent.length) signals.push('Recently viewed');
    if (!personal) signals.push('Personalisation off');
    let text;
    if (!picks.length) {
      text = `I couldn't build a look within those limits${pq.maxPrice ? ` ($${pq.maxPrice})` : ''}. Try a higher budget or fewer filters.`;
    } else if (anchor) {
      text = `To style the ${anchor.name}, I paired it with ${picks.slice(1).map((p) => p.name).join(' and ') || 'pieces in a similar palette'} so the colours and fabric weights match.`;
    } else {
      const occ = pq.occasions[0];
      const lead = { office: 'For the office', dinner: 'For an evening out', weekend: 'For a relaxed weekend', cool: 'For cooler weather', warm: 'For warm weather' }[occ] || 'Here is a balanced look';
      text = `${lead}: ${picks.map((p) => p.name).join(' + ')}. Total ${Z.money(total)}${pq.maxPrice ? `, within your $${pq.maxPrice} budget` : ''}.`;
      if (pq.maxPrice && picks.length < 2) text += ' Only one piece fit the budget.';
    }
    return { picks, total, signals, text, pq };
  };
  function complementSlots(cat) {
    return {
      Outerwear: [['Tops', 'Knitwear'], ['Bottoms']],
      Tops: [['Bottoms'], ['Outerwear']],
      Knitwear: [['Bottoms'], ['Outerwear']],
      Bottoms: [['Tops', 'Knitwear'], ['Outerwear']],
      Dresses: [['Outerwear'], ['Bags']],
      Bags: [['Outerwear'], ['Tops']],
      Beauty: [['Dresses'], ['Outerwear']]
    }[cat] || [['Tops'], ['Bottoms']];
  }

  /* ------------------------------------------------------------------
     Search sheet (global) — instant results, NLP chips, recent searches
     ------------------------------------------------------------------ */
  function searchSheetHTML() {
    return Z.sheetHTML('searchSheet', 'Search', `
      <form id="searchForm" role="search" action="shop.html">
        <div class="search-field">
          ${ICON.search}
          <label for="searchQ" class="sr-only">Search products</label>
          <input id="searchQ" name="q" type="search" autocomplete="off" placeholder="Try “black blazer under $60”" autofocus aria-describedby="searchHint" aria-controls="searchResults" />
        </div>
        <p id="searchHint" class="muted" style="font-size:var(--fs-xs);padding-top:var(--s-1)">Plain language works: colour, item, occasion and budget.</p>
      </form>
      <div id="searchUnderstood" class="search-section" hidden></div>
      <div class="search-section" id="searchResultsWrap" hidden>
        <h3 id="searchResultsTitle">Products</h3>
        <div class="search-results" id="searchResults" aria-labelledby="searchResultsTitle"></div>
      </div>
      <div class="search-section" id="searchSuggest">
        <h3>Recent</h3><div class="chip-row" id="searchRecent"></div>
        <h3 style="padding-top:var(--s-2)">Trending</h3>
        <div class="chip-row">
          ${['Wool coat', 'Black dress', 'Office look under $150', 'Cashmere', 'Wide-leg trousers', 'Sale'].map((t) => `<button type="button" class="chip" data-term="${t}">${t}</button>`).join('')}
        </div>
      </div>`, '', 'sheet--top search-sheet');
  }
  function wireSearch() {
    const input = $('#searchQ');
    const run = () => {
      const q = input.value.trim();
      const pq = Z.parseQuery(q);
      const und = $('#searchUnderstood');
      const chips = Z.describeQuery(pq);
      und.hidden = !chips.length;
      und.innerHTML = chips.length ? `<h3>Understood as</h3><ul class="signal-list">${chips.map((c) => `<li>${Z.esc(c)}</li>`).join('')}</ul>` : '';
      const wrap = $('#searchResultsWrap');
      if (!q) { wrap.hidden = true; $('#searchSuggest').hidden = false; return; }
      const res = PRODUCTS.filter((p) => Z.matchProduct(p, pq));
      wrap.hidden = false; $('#searchSuggest').hidden = true;
      $('#searchResultsTitle').textContent = `${res.length} product${res.length === 1 ? '' : 's'}`;
      $('#searchResults').innerHTML = res.length ? res.slice(0, 6).map((p) => `
        <a href="product.html?id=${p.id}"><img src="${p.img}" alt="" /><span class="name">${Z.esc(p.name)}</span><span class="price">${Z.money(p.price)}</span></a>`).join('')
        + (res.length > 6 ? `<a href="shop.html?q=${encodeURIComponent(q)}" class="text-link">See all ${res.length} results</a>` : '')
        : `<p class="muted" style="font-size:var(--fs-sm)">No matches. Try fewer words, or <a class="text-link text-link--ai" href="stylist.html?ask=${encodeURIComponent(q)}">ask the AI stylist</a>.</p>`;
    };
    input.addEventListener('input', run);
    $('#searchForm').addEventListener('submit', (e) => {
      const q = input.value.trim();
      if (!q) { e.preventDefault(); return; }
      Z.state.searches = [q, ...Z.state.searches.filter((s) => s !== q)].slice(0, 5);
      Z.save();
    });
    $('#searchSheet').addEventListener('click', (e) => {
      const c = e.target.closest('[data-term]');
      if (!c) return;
      if (c.dataset.term === 'Sale') { location.href = 'shop.html?dept=Sale'; return; }
      input.value = c.dataset.term; run(); input.focus();
    });
    $('#searchSheet').addEventListener('sheet:open', () => {
      $('#searchRecent').innerHTML = Z.state.searches.length
        ? Z.state.searches.map((s) => `<button type="button" class="chip" data-term="${Z.esc(s)}">${Z.esc(s)}</button>`).join('')
        : '<p class="muted" style="font-size:var(--fs-sm)">No recent searches.</p>';
      run();
    });
  }

  /* ------------------------------------------------------------------
     QA overlays: 12-col grid · 8pt baseline · touch targets · focus order · thumb zone
     ------------------------------------------------------------------ */
  const QA_KEY = 'zara-qa';
  let qa = {};
  try { qa = JSON.parse(sessionStorage.getItem(QA_KEY)) || {}; } catch (e) { qa = {}; }
  const QA_ITEMS = [
    ['grid', 'Layout grid', '4 / 8 / 12 columns at 0 / 600 / 1024 px'],
    ['baseline', '8 pt spacing baseline', 'Horizontal rules every 8 px'],
    ['targets', 'Touch target sizes', 'Green ≥ 44 px · amber 24–43 px · red < 24 px'],
    ['order', 'Keyboard focus order map', 'Numbers show the Tab sequence'],
    ['thumb', 'Thumb-zone map (mobile)', 'Shows easy, stretch and hard-to-reach areas']
  ];
  function qaSheetHTML() {
    return Z.sheetHTML('qaSheet', 'Design QA overlays', `
      <p class="muted" style="font-size:var(--fs-sm);margin-bottom:var(--s-1)">Presentation tools for Phase 3–5 and the Final defense. Overlays stay on while you move between pages in this tab.</p>
      ${QA_ITEMS.map(([k, l, d]) => `
        <div class="toggle-row">
          <span class="toggle-row__text"><strong id="qa-${k}-l">${l}</strong><span>${d}</span></span>
          <button type="button" class="switch" role="switch" aria-checked="${!!qa[k]}" aria-labelledby="qa-${k}-l" data-qa="${k}"></button>
        </div>`).join('')}
      <div class="toggle-row">
        <span class="toggle-row__text"><strong id="qa-theme-l">Dark theme</strong><span>Switches the colour variable mode</span></span>
        <button type="button" class="switch" role="switch" aria-checked="${document.documentElement.dataset.theme === 'dark'}" aria-labelledby="qa-theme-l" data-qa-theme></button>
      </div>
      <p id="qaReport" class="muted" style="font-size:var(--fs-xs);padding-top:var(--s-1)" aria-live="polite"></p>`,
      `<button type="button" class="btn" data-close>Done</button>`);
  }
  function wireQA() {
    $('#qaSheet').addEventListener('click', (e) => {
      const s = e.target.closest('[data-qa]');
      if (s) {
        const k = s.dataset.qa;
        qa[k] = !qa[k];
        s.setAttribute('aria-checked', String(qa[k]));
        try { sessionStorage.setItem(QA_KEY, JSON.stringify(qa)); } catch (err) { /* ignore */ }
        renderQA();
      }
      const t = e.target.closest('[data-qa-theme]');
      if (t) { Z.toggleTheme(); t.setAttribute('aria-checked', String(document.documentElement.dataset.theme === 'dark')); }
    });
    $('#qaSheet').addEventListener('sheet:closed', renderQA);
    let raf = 0;
    const re = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderQA); };
    window.addEventListener('resize', re);
    window.addEventListener('scroll', () => { if (qa.order || qa.targets) re(); }, { passive: true });
    renderQA();
  }
  function focusables() {
    return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"]), summary')
      .filter((el) => {
        if (el.closest('dialog:not([open])') || el.closest('[hidden]') || el.closest('[inert]')) return false;
        if (el.matches('.sr-only') && !el.matches('.skip-link')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      });
  }
  function renderQA() {
    $$('.qa-grid, .qa-baseline, .qa-thumb, .qa-label').forEach((n) => n.remove());
    $$('.qa-target').forEach((n) => n.classList.remove('qa-target', 'qa-target--warn', 'qa-target--fail'));
    if (qa.grid) {
      const g = document.createElement('div');
      g.className = 'qa-grid'; g.setAttribute('aria-hidden', 'true');
      g.innerHTML = `<div class="container"><div class="grid">${'<div></div>'.repeat(12)}</div></div>`;
      document.body.append(g);
    }
    if (qa.baseline) { const b = document.createElement('div'); b.className = 'qa-baseline'; b.setAttribute('aria-hidden', 'true'); document.body.append(b); }
    if (qa.thumb) { const t = document.createElement('div'); t.className = 'qa-thumb'; t.setAttribute('aria-hidden', 'true'); document.body.append(t); }
    if (!qa.targets && !qa.order) { updateQAReport(); return; }
    const inDialog = $('dialog[open]');
    const els = focusables().filter((el) => inDialog ? inDialog.contains(el) : !el.closest('dialog'));
    let fails = 0, warns = 0;
    const frag = document.createDocumentFragment();
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const fixed = !!el.closest('.site-header, .tabbar, .toast-region, dialog, .buybar, .composer, .shop-toolbar, .checkout-bar');
      const top = r.top + (fixed ? 0 : scrollY), left = r.left + (fixed ? 0 : scrollX);
      const pos = fixed ? 'fixed' : 'absolute';
      if (qa.targets) {
        const min = Math.min(r.width, r.height);
        const cls = min < 24 ? 'qa-target--fail' : min < 44 ? 'qa-target--warn' : '';
        el.classList.add('qa-target'); if (cls) el.classList.add(cls);
        if (cls) {
          cls === 'qa-target--fail' ? fails++ : warns++;
          const l = document.createElement('span');
          l.className = `qa-label ${cls === 'qa-target--fail' ? 'qa-label--fail' : 'qa-label--warn'}`;
          l.textContent = `${Math.round(r.width)}×${Math.round(r.height)}`;
          l.style.cssText = `position:${pos};top:${top + r.height - 8}px;left:${left}px`;
          frag.append(l);
        }
      }
      if (qa.order) {
        const l = document.createElement('span');
        l.className = 'qa-label qa-label--order';
        l.textContent = i + 1;
        l.style.cssText = `position:${pos};top:${top - 8}px;left:${left - 8}px`;
        frag.append(l);
      }
    });
    document.body.append(frag);
    updateQAReport(els.length, fails, warns);
  }
  function updateQAReport(n, fails, warns) {
    const r = $('#qaReport');
    if (!r) return;
    r.textContent = n ? `${n} focusable elements on this view. ${qa.targets ? `${fails} below 24 px, ${warns} between 24 and 43 px (inline text links are exempt under WCAG 2.5.8).` : ''}` : '';
  }

  /* ------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------ */
  function boot() {
    renderChrome();
    const overlays = document.createElement('div');
    overlays.innerHTML = searchSheetHTML() + fitSheetHTML() + explainSheetHTML() + qaSheetHTML()
      + Z.sheetHTML('quickSheet', 'Quick add', '');
    document.body.append(...overlays.children);
    Z.wireSheets();
    wireSearch(); wireFit(); wireQuick(); wireCards(); wireQA();
    applyPrefs();
    updateBadges();

    document.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('[data-open-search]')) Z.sheet.open('searchSheet', t.closest('button'));
      else if (t.closest('[data-theme-toggle]')) Z.toggleTheme();
      else if (t.closest('[data-open-qa]')) Z.sheet.open('qaSheet', t.closest('button'));
      else if (t.closest('[data-open-fit]')) Z.openFit(null, t.closest('button'));
      else if (t.closest('[data-open-explain]')) Z.openExplain(null, t.closest('button'));
    });
    // Keyboard shortcuts: "/" opens search, Shift+Q opens QA overlays
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea, select') || $('dialog[open]')) return;
      if (e.key === '/') { e.preventDefault(); Z.sheet.open('searchSheet'); }
      if (e.key === 'Q' && e.shiftKey) Z.sheet.open('qaSheet');
    });

    const init = window.ZPAGES && window.ZPAGES[Z.page];
    if (init) init();
    Z.hydrateCards();
    if (qa.order || qa.targets) setTimeout(renderQA, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
