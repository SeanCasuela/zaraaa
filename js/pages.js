/* =====================================================================
   ZARA Redesign — page controllers (one per screen)
   Task flows (Phase 1 → Final):
     Flow 1  Home → Shop → Product → Add to bag → One-sheet checkout
     Flow 2  AI Stylist (text / voice) → explain picks → add look to bag
     Flow 3  Find my size (AI) → buy → Account → track order
   ===================================================================== */
(function () {
  'use strict';
  const { PRODUCTS, DEPARTMENTS, CATEGORIES, COLOR_GROUPS, EDITORIAL } = window.ZDATA;
  const Z = window.Z;
  const { $, $$ } = Z;
  const wait = (ms) => new Promise((r) => setTimeout(r, Z.reducedMotion() ? 0 : ms));

  /* ================================================================
     HOME
     ================================================================ */
  function home() {
    $('#deptGrid').innerHTML = DEPARTMENTS.map((d) => `
      <a class="dept-tile" href="shop.html?dept=${d.id}">
        <span class="dept-tile__img">${d.img ? `<img src="${d.img}" alt="" loading="lazy" />` : '<span class="sale-mark" aria-hidden="true">SALE</span>'}</span>
        <span>${d.id === 'Sale' ? 'Shop the sale' : d.label}</span>
      </a>`).join('');

    $('#newIn').innerHTML = PRODUCTS.filter((p) => p.tags.includes('NEW') || p.id === 5).slice(0, 6).map((p) => Z.cardHTML(p)).join('');

    const personal = Z.state.settings.aiPersonal;
    const head = $('#forYouHead');
    if (personal) {
      const recentCats = Z.state.recent.map((id) => Z.product(id).category);
      const size = Z.state.profile.saved ? Z.state.profile.size : null;
      const ranked = PRODUCTS.filter((p) => p.dept === 'Women' && !Z.state.recent.slice(0, 1).includes(p.id))
        .map((p) => ({ p, s: (recentCats.includes(p.category) ? 2 : 0) + (size && !p.soldOut.includes(size) ? 1 : -2) + (p.occasions.includes('cool') ? 1 : 0) }))
        .sort((a, b) => b.s - a.s).slice(0, 4).map((x) => x.p);
      const signals = [];
      if (size) signals.push(`In stock in your size (${size})`);
      if (recentCats.length) signals.push(`Similar to recently viewed: ${[...new Set(recentCats)].slice(0, 2).join(', ')}`);
      signals.push('Season: Autumn / Winter');
      head.innerHTML = `
        <div><p class="eyebrow" style="margin-bottom:var(--s-05)"><span class="ai-badge">AI-curated</span></p><h2 id="forYouTitle">Picked for you</h2></div>
        <button type="button" class="text-link text-link--ai" id="whyForYou">Why these?</button>`;
      $('#forYou').innerHTML = ranked.map((p) => Z.cardHTML(p, { ai: true })).join('');
      $('#whyForYou').addEventListener('click', (e) => Z.openExplain({
        title: 'Why these four pieces',
        text: 'Ranked on this device from your size profile, what you looked at recently and the season. No purchase history or third-party data is used.',
        signals
      }, e.currentTarget));
    } else {
      head.innerHTML = '<h2 id="forYouTitle">Trending now</h2><a class="text-link" href="account.html#settings">Turn on personal picks</a>';
      $('#forYou').innerHTML = PRODUCTS.slice(2, 6).map((p) => Z.cardHTML(p)).join('');
    }

    const form = $('#newsletterForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#nlEmail');
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
      $('#nlField').classList.toggle('is-invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok) { input.focus(); return; }
      form.innerHTML = '<p role="status" style="grid-column:1/-1;text-align:center"><strong>✓ You are subscribed.</strong> Look out for our next edit.</p>';
    });
  }

  /* ================================================================
     SHOP (catalogue)
     ================================================================ */
  function shop() {
    const st = {
      dept: Z.params.get('dept') || 'All',
      q: Z.params.get('q') || '',
      sizes: new Set(), colors: new Set(), cats: new Set(),
      price: 'any', mySize: false,
      sort: Z.params.get('sort') || 'featured'
    };
    const deptList = ['All', ...DEPARTMENTS.map((d) => d.id)];
    if (!deptList.includes(st.dept)) st.dept = 'All';

    // Filter sheet (side drawer on desktop, bottom sheet on mobile)
    const sheet = document.createElement('div');
    sheet.innerHTML = Z.sheetHTML('filterSheet', 'Filter', `
      <fieldset class="filter-group"><legend>Category</legend><div class="check-grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">
        ${CATEGORIES.map((c) => `<label class="check-chip"><input type="checkbox" name="cat" value="${c}" /><span>${c}</span></label>`).join('')}</div></fieldset>
      <fieldset class="filter-group"><legend>Size</legend><div class="check-grid">
        ${['XS', 'S', 'M', 'L', 'XL'].map((s) => `<label class="check-chip"><input type="checkbox" name="size" value="${s}" /><span>${s}</span></label>`).join('')}</div>
        <div class="toggle-row">
          <span class="toggle-row__text"><strong id="mySizeL">Only in stock in my size</strong><span id="mySizeHint"></span></span>
          <button type="button" class="switch" role="switch" aria-checked="false" aria-labelledby="mySizeL" aria-describedby="mySizeHint" id="mySizeSwitch"></button>
        </div></fieldset>
      <fieldset class="filter-group"><legend>Colour</legend><div class="check-grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">
        ${COLOR_GROUPS.map((c) => `<label class="check-chip"><input type="checkbox" name="color" value="${c}" /><span><i class="swatch" style="background:${swatchFor(c)}" aria-hidden="true"></i>${c}</span></label>`).join('')}</div></fieldset>
      <fieldset class="filter-group"><legend>Price</legend>
        ${[['any', 'Any price'], ['50', 'Under $50'], ['100', 'Under $100'], ['150', 'Under $150']].map(([v, l]) => `
          <label class="choice"><input type="radio" name="price" value="${v}" ${v === 'any' ? 'checked' : ''} /><span class="choice__main"><strong>${l}</strong></span></label>`).join('')}
      </fieldset>`,
      `<button type="button" class="btn btn--secondary" id="clearFilters">Clear all</button><button type="button" class="btn" data-close id="showResults">Show results</button>`,
      'sheet--side');
    document.body.append(sheet.firstElementChild);
    Z.wireSheets();

    const profileSize = Z.state.profile.saved ? Z.state.profile.size : null;
    $('#mySizeHint').textContent = profileSize ? `Your saved size is ${profileSize}` : 'Save a size with “Find my size” first';
    $('#mySizeSwitch').disabled = !profileSize;

    $('#deptChips').innerHTML = deptList.map((d) => `<button type="button" class="chip" data-dept="${d}" aria-pressed="${d === st.dept}">${d === 'All' ? 'All' : d}</button>`).join('');
    $('#sortSel').value = st.sort;

    function filtered() {
      const pq = Z.parseQuery(st.q);
      let list = PRODUCTS.filter((p) => {
        if (st.dept === 'Sale' ? !p.was : (st.dept !== 'All' && p.dept !== st.dept)) return false;
        if (st.q && !Z.matchProduct(p, pq)) return false;
        if (st.cats.size && !st.cats.has(p.category)) return false;
        if (st.sizes.size && ![...st.sizes].some((s) => p.sizes.includes(s) && !p.soldOut.includes(s))) return false;
        if (st.colors.size && !p.colors.some((c) => st.colors.has(c.group))) return false;
        if (st.price !== 'any' && p.price >= Number(st.price)) return false;
        if (st.mySize && profileSize && (!p.sizes.includes(profileSize) || p.soldOut.includes(profileSize))) return false;
        return true;
      });
      if (st.sort === 'price-asc') list = list.sort((a, b) => a.price - b.price);
      if (st.sort === 'price-desc') list = list.sort((a, b) => b.price - a.price);
      if (st.sort === 'new') list = list.sort((a, b) => (b.tags.includes('NEW') ? 1 : 0) - (a.tags.includes('NEW') ? 1 : 0));
      return { list, pq };
    }

    function activeTokens() {
      const t = [];
      if (st.q) t.push({ label: `“${st.q}”`, clear: () => { st.q = ''; } });
      st.cats.forEach((c) => t.push({ label: c, clear: () => st.cats.delete(c) }));
      st.sizes.forEach((s) => t.push({ label: `Size ${s}`, clear: () => st.sizes.delete(s) }));
      st.colors.forEach((c) => t.push({ label: c, clear: () => st.colors.delete(c) }));
      if (st.price !== 'any') t.push({ label: `Under $${st.price}`, clear: () => { st.price = 'any'; } });
      if (st.mySize) t.push({ label: `In my size (${profileSize})`, clear: () => { st.mySize = false; } });
      return t;
    }

    let firstRender = true;
    async function render() {
      const { list, pq } = filtered();
      const title = st.q ? `Results for “${st.q}”` : st.dept === 'All' ? 'All products' : st.dept === 'Sale' ? 'Sale' : `${st.dept}`;
      $('#shopTitle').textContent = title;
      document.title = `${title} | ZARA Redesign`;
      $('#crumbCurrent').textContent = st.q ? 'Search' : st.dept === 'All' ? 'All products' : st.dept;
      $$('[data-dept]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dept === st.dept)));

      const nlp = Z.describeQuery(pq);
      $('#nlpNote').hidden = !(st.q && nlp.length);
      $('#nlpNote').innerHTML = st.q && nlp.length ? `<span class="ai-badge">Smart search</span> understood: ${nlp.map(Z.esc).join(' · ')}` : '';

      const tokens = activeTokens();
      $('#activeFilters').innerHTML = tokens.map((t, i) => `<button type="button" data-token="${i}" aria-label="Remove filter ${Z.esc(t.label)}">${Z.esc(t.label)}</button>`).join('')
        + (tokens.length > 1 ? '<button type="button" data-token="all" class="clear-all">Clear all</button>' : '');
      $('#activeFilters').hidden = !tokens.length;
      $('#activeFilters')._tokens = tokens;
      const n = tokens.length - (st.q ? 1 : 0);
      $('#filterCount').textContent = n; $('#filterCount').hidden = !n;
      $('#filterBtn').setAttribute('aria-label', `Filter${n ? `, ${n} active` : ''}`);
      $('#showResults').textContent = `Show ${list.length} result${list.length === 1 ? '' : 's'}`;
      $('#resultCount').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;

      const grid = $('#grid');
      if (firstRender) {
        firstRender = false;
        grid.setAttribute('aria-busy', 'true');
        grid.innerHTML = Array.from({ length: 8 }, () => '<div class="card" aria-hidden="true"><div class="card__media skeleton"></div><div class="skeleton" style="height:14px;width:70%"></div><div class="skeleton" style="height:14px;width:30%"></div></div>').join('');
        await wait(350);
        grid.removeAttribute('aria-busy');
      }
      grid.innerHTML = list.length ? list.map((p) => Z.cardHTML(p)).join('') : `
        <div class="empty" style="grid-column:1/-1">
          <div class="empty__icon" aria-hidden="true">∅</div>
          <h2>No products match</h2>
          <p>Remove a filter, or describe what you need to the stylist.</p>
          <div style="display:flex;gap:var(--s-1);flex-wrap:wrap;justify-content:center">
            <button type="button" class="btn btn--secondary" data-token="all">Clear filters</button>
            <a class="btn btn--ai" href="stylist.html${st.q ? '?ask=' + encodeURIComponent(st.q) : ''}">✦ Ask the stylist</a>
          </div>
        </div>`;
      Z.hydrateCards(grid);

      const url = new URL(location.href);
      ['dept', 'q', 'sort'].forEach((k) => url.searchParams.delete(k));
      if (st.dept !== 'All') url.searchParams.set('dept', st.dept);
      if (st.q) url.searchParams.set('q', st.q);
      if (st.sort !== 'featured') url.searchParams.set('sort', st.sort);
      history.replaceState(null, '', url);
      // keep header nav current state in sync
      $$('.primary-nav a').forEach((a) => {
        if (a.getAttribute('href') === `shop.html?dept=${st.dept}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }

    $('#deptChips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-dept]');
      if (!b) return;
      st.dept = b.dataset.dept; render();
    });
    $('#sortSel').addEventListener('change', (e) => { st.sort = e.target.value; render(); });
    $('#filterBtn').addEventListener('click', (e) => Z.sheet.open('filterSheet', e.currentTarget));
    $('#filterSheet').addEventListener('change', (e) => {
      const i = e.target;
      if (i.name === 'size') i.checked ? st.sizes.add(i.value) : st.sizes.delete(i.value);
      if (i.name === 'color') i.checked ? st.colors.add(i.value) : st.colors.delete(i.value);
      if (i.name === 'cat') i.checked ? st.cats.add(i.value) : st.cats.delete(i.value);
      if (i.name === 'price') st.price = i.value;
      render();
    });
    $('#mySizeSwitch').addEventListener('click', (e) => {
      st.mySize = !st.mySize; e.currentTarget.setAttribute('aria-checked', String(st.mySize)); render();
    });
    const syncSheet = () => {
      $$('#filterSheet input[name="size"]').forEach((i) => { i.checked = st.sizes.has(i.value); });
      $$('#filterSheet input[name="color"]').forEach((i) => { i.checked = st.colors.has(i.value); });
      $$('#filterSheet input[name="cat"]').forEach((i) => { i.checked = st.cats.has(i.value); });
      $$('#filterSheet input[name="price"]').forEach((i) => { i.checked = i.value === st.price; });
      $('#mySizeSwitch').setAttribute('aria-checked', String(st.mySize));
    };
    const clearAll = () => { st.q = ''; st.sizes.clear(); st.colors.clear(); st.cats.clear(); st.price = 'any'; st.mySize = false; syncSheet(); render(); };
    $('#clearFilters').addEventListener('click', clearAll);
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-token]');
      if (!t) return;
      if (t.dataset.token === 'all') { clearAll(); $('#filterBtn').focus(); return; }
      const tok = $('#activeFilters')._tokens[Number(t.dataset.token)];
      tok.clear(); syncSheet(); render();
      const next = $('#activeFilters button') || $('#filterBtn'); next.focus();
    });

    // Pre-apply category from NLP query ("dresses") is handled by matchProduct; nothing else needed.
    render();
  }
  function swatchFor(group) {
    return { Black: '#111', White: '#f7f7f5', Grey: '#8a8a8a', Brown: '#8a6a4a', Pink: '#d79a9a', Green: '#4c5b3d', Blue: '#24344d', Red: '#b91c1c' }[group];
  }

  /* ================================================================
     PRODUCT DETAIL
     ================================================================ */
  function product() {
    const p = Z.product(Z.params.get('id')) || PRODUCTS[0];
    Z.pushRecent(p.id);
    document.title = `${p.name} | ZARA Redesign`;
    const gallery = p.gallery || [{ src: p.img, alt: p.alt }];
    const profile = Z.state.profile;
    const personal = Z.state.settings.aiPersonal && profile.saved;
    const oneSize = p.sizes.length === 1;
    let size = oneSize ? p.sizes[0] : (personal && p.sizes.includes(profile.size) && !p.soldOut.includes(profile.size) ? profile.size : null);
    let color = p.colors[0].name;

    $('#crumbs').innerHTML = `
      <li><a href="index.html">Home</a></li>
      <li><a href="shop.html?dept=${p.dept}">${p.dept}</a></li>
      <li><a href="shop.html?dept=${p.dept}&q=${encodeURIComponent(p.category.toLowerCase())}">${p.category}</a></li>
      <li><span aria-current="page">${Z.esc(p.name)}</span></li>`;

    $('#gallery').innerHTML = gallery.map((g, i) => `<figure id="img-${i}"><img src="${g.src}" alt="${Z.esc(g.alt)}" ${i ? 'loading="lazy"' : ''} width="660" height="880" /></figure>`).join('');
    $('#galleryMeta').hidden = gallery.length < 2;
    $('#galleryDots').innerHTML = gallery.map((g, i) => `<button type="button" aria-label="Show image ${i + 1} of ${gallery.length}" aria-current="${i === 0}" data-slide="${i}"></button>`).join('');
    const gEl = $('#gallery');
    const setDot = () => {
      const i = Math.round(gEl.scrollLeft / Math.max(1, gEl.clientWidth));
      $$('#galleryDots button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
      $('#galleryCount').textContent = `${i + 1} / ${gallery.length}`;
    };
    gEl.addEventListener('scroll', () => requestAnimationFrame(setDot), { passive: true });
    $('#galleryDots').addEventListener('click', (e) => {
      const b = e.target.closest('[data-slide]');
      if (b) gEl.scrollTo({ left: gEl.clientWidth * Number(b.dataset.slide), behavior: Z.reducedMotion() ? 'auto' : 'smooth' });
    });
    setDot();

    $('#pTags').innerHTML = p.tags.map((t) => `<span class="tag ${t === 'SALE' ? 'tag--sale' : ''}">${t}</span>`).join('');
    $('#pTitle').textContent = p.name;
    $('#pPrice').innerHTML = Z.priceHTML(p);
    $('#barPrice').innerHTML = Z.money(p.price);
    $('#pDesc').textContent = p.desc;
    $('#pMaterials').textContent = p.materials;
    $('#pFitNote').textContent = p.fitNote || 'One size.';

    // Colour radiogroup
    const renderColors = () => {
      $('#colorName').textContent = color;
      $('#colorOpts').innerHTML = p.colors.map((c) => `
        <button type="button" class="color-opt" role="radio" aria-checked="${c.name === color}" aria-label="${c.name}" data-color="${c.name}" tabindex="${c.name === color ? 0 : -1}">
          <span class="swatch" style="background:${c.hex}"></span></button>`).join('');
    };
    renderColors();
    $('#colorOpts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-color]');
      if (!b) return;
      color = b.dataset.color; renderColors(); $(`[data-color="${CSS.escape(color)}"]`).focus();
    });
    $('#colorOpts').addEventListener('keydown', Z.radioKeys);

    // Size radiogroup
    const rec = personal ? profile.size : null;
    const renderSizes = () => {
      if (oneSize) { $('#sizeGroup').innerHTML = '<p class="opt-label"><span>Size</span><span class="muted">One size</span></p>'; return; }
      $('#sizeOpts').innerHTML = p.sizes.map((s) => {
        const out = p.soldOut.includes(s);
        return `<button type="button" class="size-opt" role="radio" data-size="${s}" aria-checked="${s === size}" ${out ? `disabled aria-label="${s}, sold out"` : ''} tabindex="${s === size || (!size && s === p.sizes.find((x) => !p.soldOut.includes(x))) ? 0 : -1}">${s}${s === rec && !out ? '<span class="rec" aria-hidden="true">✦</span>' : ''}</button>`;
      }).join('');
      $('#sizeChosen').textContent = size ? `Selected: ${size}` : 'Not selected';
    };
    renderSizes();
    $('#sizeGroup').addEventListener('click', (e) => {
      const b = e.target.closest('[data-size]');
      if (!b || b.disabled) return;
      size = b.dataset.size;
      $('#sizeGroup').classList.remove('is-invalid');
      renderSizes(); $(`[data-size="${size}"]`).focus();
    });
    $('#sizeGroup').addEventListener('keydown', Z.radioKeys);

    // AI fit hint
    const renderHint = (conf) => {
      $('#fitHint').innerHTML = personal || conf
        ? `<p><span class="ai-badge">AI fit</span> ${size ? `<strong>Size ${size}</strong> ${conf ? `· ${conf}% confidence` : 'matches your saved profile'}` : 'Your size is sold out in this item'}</p><button type="button" class="text-link text-link--ai" data-fit>Adjust</button>`
        : `<p>Not sure about your size?</p><button type="button" class="text-link text-link--ai" data-fit>✦ Find my size</button>`;
    };
    renderHint();
    $('#fitHint').addEventListener('click', (e) => { if (e.target.closest('[data-fit]')) Z.openFit(p, e.target.closest('[data-fit]')); });
    document.addEventListener('fit:apply', (e) => {
      const s = e.detail.size;
      if (p.sizes.includes(s) && !p.soldOut.includes(s)) { size = s; renderSizes(); renderHint(e.detail.conf); $('#sizeGroup').classList.remove('is-invalid'); }
      else Z.toast(`Size ${s} is not available in this item`, { icon: '!' });
    });

    // Wish
    $('#pWish').dataset.wish = p.id;

    // Add to bag — inline validation + loading → success state
    const addBtn = $('#addBtn');
    addBtn.addEventListener('click', async () => {
      if (!size) {
        $('#sizeGroup').classList.add('is-invalid');
        Z.announce('Please select a size.');
        const first = $('#sizeOpts [data-size]:not(:disabled)');
        first && first.focus();
        if (Z.isMobile()) $('#sizeGroup').scrollIntoView({ behavior: Z.reducedMotion() ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      addBtn.classList.add('is-loading'); addBtn.setAttribute('aria-disabled', 'true');
      addBtn.querySelector('span').textContent = 'Adding';
      await wait(450);
      Z.addToBag(p.id, size, color);
      addBtn.classList.remove('is-loading');
      addBtn.querySelector('span').textContent = '✓ Added';
      await wait(1400);
      addBtn.removeAttribute('aria-disabled');
      addBtn.querySelector('span').textContent = 'Add to bag';
    });

    // Complete the look (AI)
    const look = Z.stylist(`How should I style the ${p.name}?`);
    const extras = look.picks.filter((x) => x.id !== p.id);
    if (extras.length && ['Outerwear', 'Tops', 'Knitwear', 'Bottoms', 'Dresses'].includes(p.category)) {
      $('#lookRail').innerHTML = extras.map((x) => Z.cardHTML(x, { ai: true })).join('');
      $('#whyLook').addEventListener('click', (e) => Z.openExplain({
        title: 'Why these pieces go with it', text: look.text, signals: [`Paired with: ${p.category}`, 'Matching colour family', 'Similar fabric weight']
      }, e.currentTarget));
    } else {
      $('#lookSection').hidden = true;
    }
  }

  /* ================================================================
     BAG + ONE-SHEET CHECKOUT
     ================================================================ */
  function bag() {
    const costFor = (id) => id === 'express' ? 9.95 : id === 'pickup' ? 0 : (Z.totals().subtotal >= Z.FREE_SHIP ? 0 : 4.95);
    let delivery = { id: 'standard', cost: costFor('standard') };

    function render() {
      const lines = Z.state.bag;
      const empty = !lines.length;
      $('#bagEmpty').hidden = !empty;
      $('#bagFull').hidden = empty;
      $('#checkoutBar').hidden = empty;
      $('#bagCountTitle').textContent = empty ? '' : `(${Z.bagCount()})`;
      if (empty) return;
      $('#lines').innerHTML = lines.map((l, i) => {
        const p = Z.product(l.id);
        return `
        <li class="line-item" data-line="${i}">
          <a class="line-item__img" href="product.html?id=${p.id}" tabindex="-1" aria-hidden="true"><img src="${p.img}" alt="" /></a>
          <div class="line-item__body">
            <div class="line-item__top">
              <h3 class="line-item__name"><a href="product.html?id=${p.id}">${Z.esc(p.name)}</a></h3>
              <strong>${Z.money(p.price * l.qty)}</strong>
            </div>
            <p class="line-item__meta">${Z.esc(l.color)} · ${Z.money(p.price)} each</p>
            <div class="line-item__controls">
              ${p.sizes.length > 1 ? `<label class="sr-only" for="sz-${i}">Size for ${Z.esc(p.name)}</label>
              <select class="select" id="sz-${i}" data-size-line="${i}">${p.sizes.map((s) => `<option value="${s}" ${s === l.size ? 'selected' : ''} ${p.soldOut.includes(s) && s !== l.size ? 'disabled' : ''}>${s}${p.soldOut.includes(s) ? ' (sold out)' : ''}</option>`).join('')}</select>` : '<span class="line-item__meta">One size</span>'}
              <div class="stepper" role="group" aria-label="Quantity for ${Z.esc(p.name)}">
                <button type="button" data-qty="${i}" data-d="-1" aria-label="Decrease quantity" ${l.qty <= 1 ? 'disabled' : ''}>−</button>
                <output aria-live="polite">${l.qty}</output>
                <button type="button" data-qty="${i}" data-d="1" aria-label="Increase quantity" ${l.qty >= 9 ? 'disabled' : ''}>+</button>
              </div>
            </div>
            <div class="line-item__links">
              <button type="button" class="text-link" data-later="${i}">Move to wish list</button>
              <button type="button" class="text-link" data-remove="${i}">Remove<span class="sr-only"> ${Z.esc(p.name)}</span></button>
            </div>
          </div>
        </li>`;
      }).join('');
      renderSummary();
    }
    function renderSummary() {
      const t = Z.totals();
      $('#sumSubtotal').textContent = Z.money(t.subtotal);
      $('#sumShipping').textContent = t.shipping ? Z.money(t.shipping) : 'Free';
      $('#sumTax').textContent = Z.money(t.tax);
      $('#sumTotal').textContent = Z.money(t.total);
      $$('[data-total]').forEach((el) => { el.textContent = Z.money(t.total); });
      const left = Math.max(0, Z.FREE_SHIP - t.subtotal);
      $('#shipMeter').value = Math.min(Z.FREE_SHIP, t.subtotal);
      $('#shipMeterText').textContent = left ? `Add ${Z.money(left)} more for free standard delivery` : '✓ You have free standard delivery';
    }

    $('#lines').addEventListener('click', (e) => {
      const q = e.target.closest('[data-qty]');
      if (q) {
        const l = Z.state.bag[Number(q.dataset.qty)];
        l.qty = Math.max(1, Math.min(9, l.qty + Number(q.dataset.d)));
        Z.save(); render();
        $(`[data-qty="${q.dataset.qty}"][data-d="${q.dataset.d}"]`).focus();
        return;
      }
      const r = e.target.closest('[data-remove]') || e.target.closest('[data-later]');
      if (r) {
        const i = Number(r.dataset.remove ?? r.dataset.later);
        const toWish = 'later' in r.dataset;
        const li = r.closest('.line-item');
        li.classList.add('is-removing');
        setTimeout(() => {
          const [removed] = Z.state.bag.splice(i, 1);
          if (toWish && !Z.isWished(removed.id)) Z.state.wishlist.push(removed.id);
          Z.save(); render();
          const focusTarget = $('#lines .line-item a') || $('#bagEmpty a');
          focusTarget && focusTarget.focus();
          const p = Z.product(removed.id);
          Z.toast(toWish ? `${p.name} moved to your wish list` : `${p.name} removed`, {
            icon: '✓',
            action: { label: 'Undo', onClick: () => {
              Z.state.bag.splice(i, 0, removed);
              if (toWish) Z.state.wishlist = Z.state.wishlist.filter((x) => x !== removed.id);
              Z.save(); render();
            } }
          });
        }, Z.reducedMotion() ? 0 : 260);
      }
    });
    $('#lines').addEventListener('change', (e) => {
      const s = e.target.closest('[data-size-line]');
      if (!s) return;
      Z.state.bag[Number(s.dataset.sizeLine)].size = s.value;
      Z.save();
      Z.toast(`Size changed to ${s.value}`, { icon: '✓' });
    });

    // Recently viewed rail for empty bag + below the bag
    const recent = Z.state.recent.map(Z.product).filter(Boolean).slice(0, 4);
    const rv = recent.length ? recent : PRODUCTS.slice(0, 4);
    $('#bagRecent').innerHTML = rv.map((p) => Z.cardHTML(p)).join('');
    $('#bagRecentTitle').textContent = recent.length ? 'Recently viewed' : 'You might like';

    /* ---------- Checkout sheet ---------- */
    const form = $('#checkoutForm');
    const RULES = {
      coName: (v) => v.trim().length >= 2 || 'Enter your full name.',
      coEmail: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Enter an email like name@example.com.',
      coStreet: (v) => v.trim().length >= 4 || 'Enter your street address.',
      coCity: (v) => v.trim().length >= 2 || 'Enter your city.',
      coZip: (v) => /^[A-Za-z0-9 -]{3,10}$/.test(v.trim()) || 'Enter a valid postcode.',
      coCard: (v) => luhn(v.replace(/\s/g, '')) || 'Enter a valid 16-digit card number.',
      coExp: (v) => validExpiry(v) || 'Enter a future date as MM/YY.',
      coCvc: (v) => /^\d{3,4}$/.test(v.trim()) || 'Enter the 3 or 4 digits on the back.'
    };
    const LABELS = { coName: 'Full name', coEmail: 'Email', coStreet: 'Street address', coCity: 'City', coZip: 'Postcode', coCard: 'Card number', coExp: 'Expiry', coCvc: 'Security code' };
    const cardOn = () => form.elements.pay.value === 'card';
    const activeFields = () => Object.keys(RULES).filter((id) => cardOn() || !['coCard', 'coExp', 'coCvc'].includes(id));

    function validate(id, show = true) {
      const input = $('#' + id);
      const res = RULES[id](input.value);
      const ok = res === true;
      if (show) {
        const field = input.closest('.field');
        field.classList.toggle('is-invalid', !ok);
        field.classList.toggle('is-valid', ok);
        input.setAttribute('aria-invalid', String(!ok));
        $('#' + id + 'Err').textContent = ok ? '' : res;
      }
      return ok;
    }
    function updateSteps() {
      const s1 = ['coName', 'coEmail', 'coStreet', 'coCity', 'coZip'].every((id) => validate(id, false));
      $('#step1').classList.toggle('is-complete', s1);
      $('#step2').classList.toggle('is-complete', true);
      $('#step3').classList.toggle('is-complete', !cardOn() || ['coCard', 'coExp', 'coCvc'].every((id) => validate(id, false)));
    }
    function renderSheetTotal() {
      const t = Z.totals(delivery.cost);
      $('#coTotal').textContent = Z.money(t.total);
      $('#coBreakdown').textContent = `Items ${Z.money(t.subtotal)} · Delivery ${t.shipping ? Z.money(t.shipping) : 'free'} · Tax ${Z.money(t.tax)}`;
    }

    form.addEventListener('focusout', (e) => { if (RULES[e.target.id] && e.target.value) validate(e.target.id); updateSteps(); });
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el.id === 'coCard') el.value = el.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
      if (el.id === 'coExp') el.value = el.value.replace(/\D/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');
      if (el.closest('.field.is-invalid') && RULES[el.id]) validate(el.id);
      updateSteps();
    });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'delivery') { delivery = { id: e.target.value, cost: costFor(e.target.value) }; renderSheetTotal(); }
      if (e.target.name === 'pay') { $('#cardFields').hidden = !cardOn(); updateSteps(); $('#payBtnLabel').textContent = payLabel(); }
    });
    const payLabel = () => ({ card: 'Pay', applepay: 'Pay with Apple Pay', cod: 'Place order' }[form.elements.pay.value]);
    $('#fillDemo').addEventListener('click', () => {
      $('#coCard').value = '4242 4242 4242 4242'; $('#coExp').value = '08/28'; $('#coCvc').value = '123';
      ['coCard', 'coExp', 'coCvc'].forEach((id) => validate(id)); updateSteps();
    });

    $('#checkoutBtn').addEventListener('click', openCheckout);
    $('#checkoutBtnBar').addEventListener('click', openCheckout);
    function openCheckout(e) {
      $('#coSuccess').hidden = true; form.hidden = false; $('#coFoot').hidden = false;
      $('#errorSummary').hidden = true;
      const pr = Z.state.profile;
      if (!$('#coName').value) $('#coName').value = pr.name;
      if (!$('#coEmail').value) $('#coEmail').value = pr.email;
      const std = costFor('standard');
      $('#stdPrice').textContent = std ? Z.money(std) : 'Free';
      delivery = { id: form.elements.delivery.value, cost: costFor(form.elements.delivery.value) };
      renderSheetTotal(); updateSteps();
      $('#payBtnLabel').textContent = payLabel();
      Z.sheet.open('checkoutSheet', e.currentTarget);
    }

    $('#placeOrder').addEventListener('click', async () => {
      const bad = activeFields().filter((id) => !validate(id));
      updateSteps();
      const sum = $('#errorSummary');
      if (bad.length) {
        sum.hidden = false;
        $('#errorList').innerHTML = bad.map((id) => `<li><a href="#${id}" data-jump="${id}">${LABELS[id]}: ${Z.esc(RULES[id]($('#' + id).value))}</a></li>`).join('');
        $('#errorTitle').textContent = `Fix ${bad.length} field${bad.length > 1 ? 's' : ''} to place your order`;
        sum.focus();
        return;
      }
      sum.hidden = true;
      const btn = $('#placeOrder');
      btn.classList.add('is-loading'); btn.setAttribute('aria-disabled', 'true');
      $('#payBtnLabel').textContent = 'Processing';
      await wait(1100);
      const t = Z.totals(delivery.cost);
      const no = 'ZR-' + String(Math.floor(260000 + Math.random() * 9999));
      const eta = new Date(Date.now() + (delivery.id === 'express' ? 2 : delivery.id === 'pickup' ? 0.2 : 4) * 864e5);
      Z.state.orders.unshift({
        no, date: new Date().toISOString().slice(0, 10), items: Z.state.bag.map((l) => ({ ...l })), total: t.total, step: 0,
        method: { standard: 'Standard delivery', express: 'Express delivery', pickup: 'Store pickup' }[delivery.id]
      });
      Z.state.bag = [];
      Z.save();
      btn.classList.remove('is-loading'); btn.removeAttribute('aria-disabled');
      form.hidden = true; $('#coFoot').hidden = true;
      $('#coSuccess').hidden = false;
      $('#coOrderNo').textContent = no;
      $('#coEta').textContent = delivery.id === 'pickup' ? 'Ready for pickup in about 2 hours' : `Arrives by ${eta.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`;
      $('#coSuccessTitle').focus();
      Z.haptic(20);
      render();
    });
    $('#errorSummary').addEventListener('click', (e) => {
      const a = e.target.closest('[data-jump]');
      if (!a) return;
      e.preventDefault(); const el = $('#' + a.dataset.jump); el.focus(); el.scrollIntoView({ block: 'center' });
    });

    render();
  }
  function luhn(num) {
    if (!/^\d{13,19}$/.test(num)) return false;
    let sum = 0, dbl = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = Number(num[i]);
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d; dbl = !dbl;
    }
    return sum % 10 === 0;
  }
  function validExpiry(v) {
    const m = v.match(/^(\d{2})\/(\d{2})$/);
    if (!m) return false;
    const mm = Number(m[1]), yy = 2000 + Number(m[2]);
    if (mm < 1 || mm > 12) return false;
    const now = new Date();
    return yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1);
  }

  /* ================================================================
     AI STYLIST (Track A centrepiece)
     ================================================================ */
  function stylist() {
    const feed = $('#feed');
    const input = $('#askInput');
    const hidden = [];
    let history = Z.state.settings.saveChat ? Z.state.chat.slice() : [];

    $('#personalNote').innerHTML = Z.state.settings.aiPersonal
      ? `Personalised with ${Z.state.profile.saved ? `your size (${Z.state.profile.size})` : 'no saved size'}${Z.state.recent.length ? ' and recently viewed items' : ''}. <a class="text-link" href="account.html#settings">Change</a>`
      : 'Personalisation is off, so suggestions use your request only. <a class="text-link" href="account.html#settings">Turn on</a>';

    function userMsg(text) {
      feed.insertAdjacentHTML('beforeend', `<div class="msg msg--user"><span class="sr-only">You said: </span>${Z.esc(text)}</div>`);
    }
    function aiMsg(res, prompt) {
      const id = 'm' + Date.now();
      const size = Z.state.settings.aiPersonal && Z.state.profile.saved ? Z.state.profile.size : null;
      const el = document.createElement('article');
      el.className = 'msg msg--ai';
      el.setAttribute('aria-labelledby', id);
      el.innerHTML = `
        <div class="msg__head"><span class="ai-badge" id="${id}">AI-generated suggestion</span>
          <button type="button" class="text-link text-link--ai" data-why>Why these?</button></div>
        <p>${Z.esc(res.text)}</p>
        ${res.signals.length ? `<ul class="signal-list" aria-label="What I used">${res.signals.map((s) => `<li>${Z.esc(s)}</li>`).join('')}</ul>` : ''}
        ${res.picks.length ? `<ul class="msg__picks">${res.picks.map((p) => {
          const usable = size && p.sizes.includes(size) && !p.soldOut.includes(size) ? size : null;
          return `<li class="pick">
            <img src="${p.img}" alt="" />
            <div><a class="pick__name" href="product.html?id=${p.id}">${Z.esc(p.name)}</a><p class="pick__meta">${Z.money(p.price)}${usable ? ` · size ${usable} in stock` : ''}</p></div>
            <button type="button" class="btn btn--secondary" ${usable ? `data-add="${p.id}" data-size="${usable}"` : `data-quick="${p.id}"`} aria-label="Add ${Z.esc(p.name)} to bag">+ Bag</button>
          </li>`; }).join('')}</ul>` : ''}
        <div class="msg__actions">
          ${res.picks.length > 1 ? `<button type="button" class="btn btn--ai" data-addall>Add all ${res.picks.length} to bag</button>` : ''}
          <button type="button" class="icon-btn" data-rate="up" aria-pressed="false" aria-label="Helpful">${Z.ICON.thumbUp}</button>
          <button type="button" class="icon-btn" data-rate="down" aria-pressed="false" aria-label="Not for me, show alternatives">${Z.ICON.thumbDown}</button>
        </div>`;
      el._res = res; el._prompt = prompt;
      feed.append(el);
      return el;
    }

    async function ask(text) {
      text = text.trim();
      if (!text) return;
      $('#starter').hidden = true;
      userMsg(text);
      input.value = '';
      const typing = document.createElement('div');
      typing.className = 'typing';
      typing.setAttribute('role', 'status');
      typing.innerHTML = '<span></span><span></span><span></span><span class="sr-only">Stylist is thinking</span>';
      feed.append(typing);
      typing.scrollIntoView({ block: 'end', behavior: Z.reducedMotion() ? 'auto' : 'smooth' });
      await wait(700);
      typing.remove();
      const res = Z.stylist(text, { hidden });
      const el = aiMsg(res, text);
      Z.announce(`Stylist replied: ${res.text}`);
      el.scrollIntoView({ block: 'nearest', behavior: Z.reducedMotion() ? 'auto' : 'smooth' });
      history.push(text);
      if (Z.state.settings.saveChat) { Z.state.chat = history.slice(-10); Z.save(); }
    }

    feed.addEventListener('click', (e) => {
      const msg = e.target.closest('.msg--ai');
      if (!msg) return;
      if (e.target.closest('[data-why]')) {
        Z.openExplain({ title: 'Why these picks', text: msg._res.text, signals: msg._res.signals }, e.target.closest('[data-why]'));
      }
      const add = e.target.closest('[data-add]');
      if (add) Z.addToBag(add.dataset.add, add.dataset.size);
      if (e.target.closest('[data-addall]')) {
        const size = Z.state.profile.saved ? Z.state.profile.size : 'M';
        let skipped = 0;
        msg._res.picks.forEach((p) => {
          const s = p.sizes.length === 1 ? p.sizes[0] : size;
          if (!p.sizes.includes(s) || p.soldOut.includes(s)) { skipped++; return; }
          const line = Z.state.bag.find((l) => l.id === p.id && l.size === s && l.color === p.colors[0].name);
          if (line) line.qty = Math.min(9, line.qty + 1);
          else Z.state.bag.push({ id: p.id, size: s, color: p.colors[0].name, qty: 1 });
        });
        Z.save();
        Z.toast(`Look added in size ${size}${skipped ? ` · ${skipped} piece sold out in your size` : ''}`, { icon: '✓', action: { label: 'View bag', href: 'bag.html' } });
      }
      const rate = e.target.closest('[data-rate]');
      if (rate) {
        $$('[data-rate]', msg).forEach((b) => b.setAttribute('aria-pressed', String(b === rate)));
        if (rate.dataset.rate === 'down') {
          msg._res.picks.forEach((p) => hidden.push(p.id));
          Z.toast('Thanks. Showing different pieces.', { icon: '✦' });
          ask(msg._prompt.replace(/^(show me something else: )?/, 'Show me something else: '));
        } else {
          Z.toast('Thanks for the feedback', { icon: '✓' });
        }
      }
    });

    $('#askForm').addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
    $('#starter').addEventListener('click', (e) => { const c = e.target.closest('[data-prompt]'); if (c) ask(c.dataset.prompt); });
    $('#promptChips').addEventListener('click', (e) => { const c = e.target.closest('[data-prompt]'); if (c) ask(c.dataset.prompt); });
    $('#clearChat').addEventListener('click', () => {
      feed.innerHTML = ''; history = []; hidden.length = 0; Z.state.chat = []; Z.save();
      $('#starter').hidden = false;
      Z.toast('Conversation cleared from this device', { icon: '✓' });
      input.focus();
    });

    // Voice input (Web Speech API where available, transparent demo fallback otherwise)
    const mic = $('#micBtn');
    const status = $('#micStatus');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Z.state.settings.voice) { mic.hidden = true; }
    let rec = null;
    mic.addEventListener('click', () => {
      if (mic.getAttribute('aria-pressed') === 'true') { stopMic(); return; }
      mic.setAttribute('aria-pressed', 'true');
      status.hidden = false;
      status.textContent = 'Listening… speak now. Audio is not stored.';
      if (SR && location.protocol !== 'file:') {
        rec = new SR();
        rec.lang = 'en-US'; rec.interimResults = true;
        rec.onresult = (ev) => { input.value = Array.from(ev.results).map((r) => r[0].transcript).join(''); };
        rec.onerror = () => fallback();
        rec.onend = () => { stopMic(); if (input.value.trim()) ask(input.value); };
        try { rec.start(); } catch (err) { fallback(); }
      } else fallback();
    });
    function fallback() {
      rec = null;
      status.textContent = 'Listening… (demo: speech recognition needs a hosted page, so a sample phrase is used)';
      const phrase = 'Smart office look under $150';
      let i = 0;
      const tick = setInterval(() => {
        input.value = phrase.slice(0, ++i);
        if (i >= phrase.length) { clearInterval(tick); stopMic(); ask(phrase); }
      }, Z.reducedMotion() ? 0 : 35);
    }
    function stopMic() {
      mic.setAttribute('aria-pressed', 'false');
      status.hidden = true;
      if (rec) { try { rec.stop(); } catch (err) { /* already stopped */ } rec = null; }
    }

    if (history.length) history.slice(-3).forEach((h) => { $('#starter').hidden = true; userMsg(h); aiMsg(Z.stylist(h), h); });
    const preset = Z.params.get('ask');
    if (preset) ask(preset);
  }

  /* ================================================================
     ACCOUNT (orders · wish list · size profile · settings)
     ================================================================ */
  function account() {
    const tabs = $$('[role="tab"]');
    const show = (id, focus) => {
      tabs.forEach((t) => {
        const on = t.dataset.tab === id;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $('#panel-' + t.dataset.tab).hidden = !on;
        if (on && focus) t.focus();
      });
      history.replaceState(null, '', '#' + id);
      if (id === 'wishlist') renderWish();
      if (id === 'orders') renderOrders();
    };
    $('.segmented').addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t) show(t.dataset.tab); });
    $('.segmented').addEventListener('keydown', (e) => {
      const i = tabs.findIndex((t) => t === document.activeElement);
      if (i < 0) return;
      let n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); show(tabs[n].dataset.tab, true); }
    });

    const pr = Z.state.profile;
    $('#accName').textContent = pr.name;
    $('#avatar').textContent = pr.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
    $('#accMeta').textContent = pr.saved ? `Size profile: ${pr.size} · ${pr.height} cm` : 'No size profile saved';

    function renderOrders() {
      const steps = ['Placed', 'Packed', 'Shipped', 'Delivered'];
      $('#orders').innerHTML = Z.state.orders.length ? Z.state.orders.map((o) => `
        <article class="panel-card">
          <div class="order-head">
            <h3>Order ${o.no}</h3>
            <span class="status-pill ${o.step === 3 ? 'status-pill--ok' : 'status-pill--warn'}">${o.step === 3 ? '✓' : '●'} ${steps[o.step]}</span>
          </div>
          <p class="muted" style="font-size:var(--fs-sm)">${new Date(o.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })} · ${o.method} · ${Z.money(o.total)}</p>
          <div class="order-thumbs">${o.items.map((l) => { const p = Z.product(l.id); return `<img src="${p.img}" alt="${Z.esc(p.name)}, size ${l.size}, quantity ${l.qty}" />`; }).join('')}</div>
          <ol class="tracker" aria-label="Delivery progress: ${steps[o.step]}, step ${o.step + 1} of 4">
            ${steps.map((s, i) => `<li class="${i <= o.step ? 'done' : ''} ${i === o.step ? 'current' : ''}" ${i === o.step ? 'aria-current="step"' : ''}><span>${s}</span></li>`).join('')}
          </ol>
          <div style="display:flex;gap:var(--s-1);flex-wrap:wrap">
            <button type="button" class="btn btn--secondary" data-track="${o.no}">Track parcel</button>
            <button type="button" class="btn btn--ghost" data-return="${o.no}">Start a return</button>
          </div>
        </article>`).join('') : '<div class="empty"><h2>No orders yet</h2><a class="btn" href="shop.html">Start shopping</a></div>';
    }
    $('#orders').addEventListener('click', (e) => {
      const t = e.target.closest('[data-track]');
      if (t) {
        const o = Z.state.orders.find((x) => x.no === t.dataset.track);
        if (o.step < 3) { o.step++; Z.save(); renderOrders(); }
        Z.toast(`Order ${o.no}: ${['Placed', 'Packed', 'Shipped', 'Delivered'][o.step]}`, { icon: '📦' });
        const again = $(`[data-track="${o.no}"]`); again && again.focus();
      }
      const r = e.target.closest('[data-return]');
      if (r) Z.toast('Free returns: drop at any store or courier point within 30 days', { icon: '↩' });
    });

    function renderWish() {
      const items = Z.state.wishlist.map(Z.product).filter(Boolean);
      $('#wishGrid').innerHTML = items.length ? items.map((p) => Z.cardHTML(p)).join('')
        : '<div class="empty" style="grid-column:1/-1"><div class="empty__icon" aria-hidden="true">♡</div><h2>Your wish list is empty</h2><p>Tap the heart on any product to save it here.</p><a class="btn" href="shop.html">Browse products</a></div>';
      Z.hydrateCards($('#wishGrid'));
    }
    Z.on(() => { if (!$('#panel-wishlist').hidden) renderWish(); });

    // Size profile
    const pf = $('#profileForm');
    pf.elements.h.value = pr.height; pf.elements.w.value = pr.weight; pf.elements.fit.value = pr.fit;
    const showProfile = () => {
      const r = Z.predictFit(Number(pf.elements.h.value), Number(pf.elements.w.value), pf.elements.fit.value);
      $('#profileResult').innerHTML = `<span class="eyebrow">Your usual size</span><span class="fit-result__size">${r.size}</span><span style="font-size:var(--fs-sm)">${r.level} confidence (${r.conf}%)</span>`;
      return r;
    };
    showProfile();
    pf.addEventListener('input', showProfile);
    pf.addEventListener('submit', (e) => {
      e.preventDefault();
      const r = showProfile();
      Object.assign(Z.state.profile, { height: Number(pf.elements.h.value), weight: Number(pf.elements.w.value), fit: pf.elements.fit.value, size: r.size, saved: true });
      Z.save();
      $('#accMeta').textContent = `Size profile: ${r.size} · ${Z.state.profile.height} cm`;
      Z.toast(`Size profile saved: ${r.size}`, { icon: '✓' });
    });
    $('#deleteProfile').addEventListener('click', () => {
      Z.state.profile.saved = false; Z.save();
      $('#accMeta').textContent = 'No size profile saved';
      Z.toast('Size profile deleted from this device', { icon: '✓' });
    });

    // Settings
    const s = Z.state.settings;
    $$('input[name="theme"]').forEach((r) => { r.checked = r.value === s.theme; });
    $$('input[name="theme"]').forEach((r) => r.addEventListener('change', () => Z.setSetting('theme', r.value)));
    const switches = {
      motion: [() => s.motion === 'reduce', (on) => Z.setSetting('motion', on ? 'reduce' : 'system')],
      text: [() => s.text === 'large', (on) => Z.setSetting('text', on ? 'large' : 'default')],
      aiPersonal: [() => s.aiPersonal, (on) => Z.setSetting('aiPersonal', on)],
      voice: [() => s.voice, (on) => Z.setSetting('voice', on)],
      saveChat: [() => s.saveChat, (on) => { Z.setSetting('saveChat', on); if (!on) { Z.state.chat = []; Z.save(); } }]
    };
    $$('[data-setting]').forEach((b) => {
      const [get, set] = switches[b.dataset.setting];
      b.setAttribute('aria-checked', String(get()));
      b.addEventListener('click', () => { const on = b.getAttribute('aria-checked') !== 'true'; set(on); b.setAttribute('aria-checked', String(on)); });
    });
    $('#deleteAI').addEventListener('click', (e) => Z.sheet.open('confirmSheet', e.currentTarget));
    $('#confirmDelete').addEventListener('click', () => {
      Z.state.profile.saved = false; Z.state.recent = []; Z.state.chat = []; Z.state.searches = [];
      Z.save();
      Z.sheet.close('confirmSheet');
      $('#accMeta').textContent = 'No size profile saved';
      Z.toast('All AI data deleted from this device', { icon: '✓' });
    });
    $('#resetDemo').addEventListener('click', () => { Z.resetDemo(); location.reload(); });

    const initial = (location.hash || '#orders').slice(1);
    show(tabs.some((t) => t.dataset.tab === initial) ? initial : 'orders');
    window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (tabs.some((t) => t.dataset.tab === h)) show(h); });
  }

  /* ================================================================
     SPEC (live token + contrast audit)
     ================================================================ */
  function spec() {
    const pairs = [
      ['Body text', '--c-text', '--c-canvas', 4.5],
      ['Secondary text', '--c-text-2', '--c-canvas', 4.5],
      ['Tertiary text', '--c-text-3', '--c-canvas', 4.5],
      ['Secondary text on surface', '--c-text-2', '--c-surface', 4.5],
      ['Tertiary text on surface', '--c-text-3', '--c-surface', 4.5],
      ['CTA label on CTA', '--c-on-cta', '--c-cta', 4.5],
      ['AI label', '--c-ai', '--c-ai-bg', 4.5],
      ['AI text on canvas', '--c-ai', '--c-canvas', 4.5],
      ['Success text', '--c-success', '--c-success-bg', 4.5],
      ['Error text', '--c-error', '--c-error-bg', 4.5],
      ['Error text on canvas', '--c-error', '--c-canvas', 4.5],
      ['Warning text', '--c-warning', '--c-warning-bg', 4.5],
      ['Sale price', '--c-sale', '--c-canvas', 4.5],
      ['Control border (non-text)', '--c-border-ui', '--c-canvas', 3],
      ['Focus ring (non-text)', '--c-focus', '--c-canvas', 3]
    ];
    const probe = document.createElement('div');
    document.body.append(probe);
    const read = (theme, v) => {
      probe.setAttribute('data-theme', theme);
      probe.style.color = `var(${v})`;
      return getComputedStyle(probe).color;
    };
    const lum = (rgb) => {
      const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
    // light mode values come from :root, so probe needs an explicit light context
    probe.style.cssText = 'position:absolute;visibility:hidden';
    const rows = pairs.map(([name, fg, bg, min]) => {
      const cells = ['light', 'dark'].map((t) => {
        const r = ratio(read(t, fg), read(t, bg));
        const pass = r >= min;
        return `<td><span class="status-pill ${pass ? 'status-pill--ok' : ''}" style="${pass ? '' : 'background:var(--c-error-bg);color:var(--c-error)'}">${pass ? '✓ Pass' : '✕ Fail'}</span> ${r.toFixed(2)}:1</td>`;
      });
      return `<tr><th scope="row">${name}<br><code>${fg}</code> on <code>${bg}</code></th><td>${min}:1</td>${cells.join('')}</tr>`;
    });
    probe.remove();
    $('#contrastBody').innerHTML = rows.join('');
    $('#specTheme').addEventListener('click', Z.toggleTheme);
  }

  window.ZPAGES = { home, shop, product, bag, stylist, account, spec };
})();
