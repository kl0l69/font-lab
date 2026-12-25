/* ============================================================
   معمل الخطوط — app
   ============================================================ */
(() => {
  'use strict';

  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const DEFAULT_AR = 'التصميم الجيد يُرى قبل أن يُقرأ';
  const DEFAULT_LA = 'The quick brown fox jumps over the lazy dog';

  const CAT_AR = { sans: 'سَنس', serif: 'سِريف', display: 'دِسبلاي', slab: 'سْلاب', script: 'سكريبت' };
  const KEY = 'fontlab.v1';

  /* ---------- state ---------- */

  const state = {
    ar: DEFAULT_AR,
    la: DEFAULT_LA,
    size: 40,
    weight: 'auto',
    script: 'all',
    cat: 'all',
    q: '',
    theme: 'light',
    order: null,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.assign(state, saved);
  } catch (_) {}

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  };

  /* ---------- data ---------- */

  const FAMILIES = window.FONTS.map((f, i) => ({ ...f, key: 'k' + i, custom: false }));
  const custom = [];           // fonts the user added
  const byKey = new Map();     // key -> family

  FAMILIES.forEach(f => byKey.set(f.key, f));

  const cssUrl = (fam, ws) => {
    const weights = [...new Set(ws)].sort((a, b) => a - b);
    if (fam.s === 'fontshare') {
      return `https://api.fontshare.com/v2/css?f[]=${fam.sl}@${weights.join(',')}&display=swap`;
    }
    return `https://fonts.googleapis.com/css2?family=${fam.g.replace(/ /g, '+')}:wght@${weights.join(';')}&display=swap`;
  };

  const nearest = (weights, want) =>
    weights.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), weights[0]);

  /* ---------- font loading ---------- */

  const requested = new Map();   // key -> last css url injected
  const loadedSets = new Map();  // key -> Set of weights already requested
  const readyKeys = new Set();

  function weightFor(fam) {
    if (state.weight === 'auto') return nearest(fam.w, 400);
    return nearest(fam.w, +state.weight);
  }

  function requestFont(fam, w, card) {
    if (fam.custom) {
      markReady(fam, card);
      return;
    }
    const set = loadedSets.get(fam.key) || new Set();
    set.add(w);
    loadedSets.set(fam.key, set);

    const url = cssUrl(fam, [...set]);
    if (requested.get(fam.key) === url) return;
    requested.set(fam.key, url);

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.onload = () => waitFor(fam, w, card);
    link.onerror = () => markReady(fam, card);
    document.head.appendChild(link);
  }

  function waitFor(fam, w, card) {
    const sample = (fam.sc === 'arabic' ? state.ar : state.la) || 'Aa';
    const ready = () => markReady(fam, card);
    if (!document.fonts || !document.fonts.load) return ready();
    document.fonts.load(`${w} 40px "${fam.cf}"`, sample).then(ready, ready);
  }

  function markReady(fam, card) {
    readyKeys.add(fam.key);
    card.classList.add('is-ready');
  }

  /* ---------- render ---------- */

  const grid = $('#grid');
  const countEl = $('#count');
  const emptyEl = $('#empty');

  let observer = null;

  function visibleFamilies() {
    let list = custom.concat(FAMILIES);
    if (state.script !== 'all') list = list.filter(f => f.sc === state.script);
    if (state.cat !== 'all') list = list.filter(f => f.c === state.cat);
    if (state.q) {
      const q = state.q.trim().toLowerCase();
      list = list.filter(f => (f.d + ' ' + f.n).toLowerCase().includes(q));
    }
    if (state.order) {
      const pos = new Map(state.order.map((k, i) => [k, i]));
      list.sort((a, b) => (pos.get(a.key) ?? 9e9) - (pos.get(b.key) ?? 9e9));
    }
    return list;
  }

  function cardHTML(fam, i) {
    const isAr = fam.sc === 'arabic';
    const dir = isAr ? 'rtl' : 'ltr';
    const w = weightFor(fam);
    const tag = fam.custom ? '<span class="tag mine">خطك</span>'
                           : `<span class="tag">${CAT_AR[fam.c] || fam.c}</span>`;
    const chips = fam.w.slice(0, 8).map(x =>
      `<button class="w${x === w ? ' is-on' : ''}" data-w="${x}">${x}</button>`).join('');

    const del = fam.custom
      ? '<button class="del" data-act="del">حذف</button>' : '';

    return `<article class="card" data-key="${fam.key}" data-sc="${fam.sc}"
        style="--fam:'${fam.cf.replace(/'/g, '')}',var(--f-ui);--w:${w}"
        title="${fam.d}${fam.ds ? ' — ' + fam.ds : ''}">
      <div class="card-top">
        <span class="idx">${String(i + 1).padStart(2, '0')}</span>
        <h3 class="fname" data-act="copy-name">${fam.d}</h3>
        ${tag}
      </div>
      <div class="specimen">
        <p class="s1" dir="${dir}"></p>
        <p class="s2" dir="${dir}"></p>
      </div>
      <div class="card-bot">
        <div class="weights">${chips}</div>
        <div class="acts">
          <button data-act="css">CSS</button>
          ${del}
        </div>
      </div>
    </article>`;
  }

  function render() {
    const list = visibleFamilies();

    if (!observer) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          const card = e.target;
          const fam = byKey.get(card.dataset.key);
          if (fam) requestFont(fam, weightFor(fam), card);
          observer.unobserve(card);
        });
      }, { rootMargin: '700px 0px' });
    }

    grid.innerHTML = list.map(cardHTML).join('');
    emptyEl.hidden = list.length > 0;
    countEl.textContent = list.length === 1 ? 'خط واحد' : `${list.length} خط`;

    $$('.card', grid).forEach(card => {
      const fam = byKey.get(card.dataset.key);
      fillSample(card, fam);
      if (readyKeys.has(fam.key)) card.classList.add('is-ready');
      observer.observe(card);
    });
  }

  function fillSample(card, fam) {
    const isAr = fam.sc === 'arabic';
    const text = (isAr ? state.ar : state.la) || (isAr ? DEFAULT_AR : DEFAULT_LA);
    const [a, b] = $$('.specimen p', card);
    a.textContent = text;
    b.textContent = text;
  }

  function refreshSamples() {
    $$('.card', grid).forEach(card => fillSample(card, byKey.get(card.dataset.key)));
  }

  /* ---------- interactions ---------- */

  grid.addEventListener('click', async e => {
    const btn = e.target.closest('button, .fname');
    if (!btn) return;
    const card = e.target.closest('.card');
    const fam = byKey.get(card.dataset.key);

    if (btn.classList.contains('w')) {
      const w = +btn.dataset.w;
      $$('.w', card).forEach(x => x.classList.toggle('is-on', x === btn));
      card.style.setProperty('--w', w);
      requestFont(fam, w, card);
      return;
    }

    const act = btn.dataset.act;
    if (act === 'copy-name') {
      copy(fam.cf, `اتنسخ اسم الخط: ${fam.cf}`);
    } else if (act === 'css') {
      copy(cssSnippet(fam, weightFor(fam)), 'اتنسخ كود الخط');
    } else if (act === 'del') {
      await removeCustom(fam);
    }
  });

  function cssSnippet(fam, w) {
    if (fam.custom) {
      return `/* ${fam.d} — خطك الخاص */\n@font-face{\n  font-family: "${fam.cf}";\n  src: url("${fam.cf.replace(/\s+/g, '-').toLowerCase()}.woff2") format("woff2");\n  font-weight: 400;\n}`;
    }
    const ws = fam.w.length > 1 ? [nearest(fam.w, 400), nearest(fam.w, 700)] : [fam.w[0]];
    const url = cssUrl(fam, ws);
    return fam.s === 'fontshare'
      ? `@import url("${url}");`
      : `<link rel="stylesheet" href="${url}">`;
  }

  function copy(text, msg) {
    const done = () => toast(msg);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => fallback());
    } else fallback();

    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (_) { toast('مش قادر أنسخ'); }
      ta.remove();
    }
  }

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 2000);
  }

  /* text fields */

  const taAr = $('#txt-ar');
  const taLa = $('#txt-la');
  taAr.value = state.ar;
  taLa.value = state.la;

  taAr.addEventListener('input', () => { state.ar = taAr.value; refreshSamples(); save(); });
  taLa.addEventListener('input', () => { state.la = taLa.value; refreshSamples(); save(); });

  $$('[data-reset]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.reset === 'ar') { state.ar = DEFAULT_AR; taAr.value = DEFAULT_AR; }
    else { state.la = DEFAULT_LA; taLa.value = DEFAULT_LA; }
    refreshSamples(); save();
  }));

  /* size */

  const sizeEl = $('#size');
  const sizeOut = $('#size-out');
  sizeEl.value = state.size;
  sizeOut.textContent = state.size;
  grid.style.setProperty('--size', state.size + 'px');

  sizeEl.addEventListener('input', () => {
    state.size = +sizeEl.value;
    sizeOut.textContent = state.size;
    grid.style.setProperty('--size', state.size + 'px');
    save();
  });

  /* weight */

  const wSel = $('#weight');
  [100, 200, 300, 400, 500, 600, 700, 800, 900].forEach(w => {
    const o = document.createElement('option');
    o.value = w;
    o.textContent = String(w);
    wSel.appendChild(o);
  });
  wSel.value = state.weight;
  wSel.addEventListener('change', () => {
    state.weight = wSel.value;
    save();
    render();
  });

  /* script + category */

  $$('.seg').forEach(b => b.addEventListener('click', () => {
    $$('.seg').forEach(x => x.classList.toggle('is-on', x === b));
    state.script = b.dataset.script;
    save();
    render();
  }));
  $$('.seg').forEach(b => { if (b.dataset.script === state.script) { $$('.seg').forEach(x => x.classList.toggle('is-on', x === b)); } });

  $$('.chip').forEach(b => b.addEventListener('click', () => {
    $$('.chip').forEach(x => x.classList.toggle('is-on', x === b));
    state.cat = b.dataset.cat;
    save();
    render();
  }));
  $$('.chip').forEach(b => { if (b.dataset.cat === state.cat) { $$('.chip').forEach(x => x.classList.toggle('is-on', x === b)); } });

  /* search */

  const search = $('#search');
  let searchTimer;
  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.q = search.value;
      save();
      render();
    }, 110);
  });
  search.value = state.q || '';

  /* shuffle */

  $('#shuffle').addEventListener('click', () => {
    const keys = FAMILIES.map(f => f.key);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    state.order = keys;
    save();
    render();
    toast('اتخلط الترتيب');
    window.scrollTo({ top: grid.offsetTop - 180, behavior: 'smooth' });
  });

  /* theme */

  const themeBtn = $('#theme');
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $('meta[name=theme-color]').setAttribute('content', t === 'dark' ? '#0c0c0e' : '#f2efe8');
  }
  applyTheme(state.theme);
  themeBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    save();
  });

  /* keyboard */

  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing) { e.preventDefault(); search.focus(); }
    if (e.key === 'Escape' && document.activeElement === search) { search.value = ''; state.q = ''; render(); search.blur(); }
  });

  /* ---------- custom fonts ---------- */

  const DB = 'fontlab', STORE = 'custom';
  let dbPromise;

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((res, rej) => {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
    }
    return dbPromise;
  }

  async function dbAll() {
    try {
      const d = await db();
      return await new Promise((res, rej) => {
        const tx = d.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        tx.onsuccess = () => res(tx.result || []);
        tx.onerror = () => rej(tx.error);
      });
    } catch (_) { return []; }
  }

  async function dbPut(rec) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(rec);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }

  async function dbDel(id) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }

  const faces = new Map();  // key -> FontFace

  function familyFromName(fileName) {
    return fileName
      .replace(/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'خط مخصص';
  }

  async function addFontFile(file) {
    const buf = await file.arrayBuffer();
    const cf = familyFromName(file.name) + ' ' + Math.random().toString(36).slice(2, 6);
    const display = familyFromName(file.name);
    const face = new FontFace(cf, buf);
    await face.load();
    document.fonts.add(face);

    const id = 'c' + Date.now() + Math.random().toString(36).slice(2, 6);
    const fam = {
      key: id, custom: true, id,
      n: display, d: display, cf,
      s: 'mine', c: 'sans',
      w: [400], ds: 'خطك',
      sc: /[\u0600-\u06FF]/.test(display) ? 'arabic' : 'latin',
      bytes: buf.byteLength,
    };
    faces.set(id, face);
    custom.unshift(fam);
    byKey.set(id, fam);

    try { await dbPut({ id, name: file.name, display, data: buf }); } catch (_) {}
    return fam;
  }

  async function removeCustom(fam) {
    custom.splice(custom.indexOf(fam), 1);
    byKey.delete(fam.key);
    const face = faces.get(fam.key);
    if (face) { document.fonts.delete(face); faces.delete(fam.key); }
    try { await dbDel(fam.id); } catch (_) {}
    render();
    refreshMineList();
    toast('اتشال الخط');
  }

  async function restoreCustom() {
    const rows = await dbAll();
    for (const r of rows) {
      try {
        const cf = familyFromName(r.name) + ' ' + r.id.slice(-4);
        const face = new FontFace(cf, r.data);
        await face.load();
        document.fonts.add(face);
        faces.set(r.id, face);
        const fam = {
          key: r.id, custom: true, id: r.id,
          n: r.display, d: r.display, cf,
          s: 'mine', c: 'sans', w: [400], ds: 'خطك',
          sc: /[\u0600-\u06FF]/.test(r.display) ? 'arabic' : 'latin',
          bytes: r.data.byteLength,
        };
        custom.push(fam);
        byKey.set(r.id, fam);
      } catch (_) {}
    }
    if (custom.length) { render(); refreshMineList(); }
  }

  /* dialog */

  const dlg = $('#dlg');
  const fileInput = $('#file');
  const drop = $('#drop');

  $('#add-font').addEventListener('click', () => {
    dlg.showModal();
    refreshMineList();
  });

  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  drop.addEventListener('click', e => {
    if (e.target !== fileInput) fileInput.click();
  });

  fileInput.addEventListener('change', async () => {
    const files = [...fileInput.files];
    fileInput.value = '';
    await handleFiles(files);
  });

  async function handleFiles(files) {
    const fonts = files.filter(f => /\.(ttf|otf|woff2?)$/i.test(f.name));
    if (!fonts.length) { toast('اختار ملف خط: TTF أو OTF أو WOFF'); return; }
    let ok = 0;
    for (const f of fonts) {
      try { await addFontFile(f); ok++; }
      catch (_) { toast('الملف ' + f.name + ' مش مقروء'); }
    }
    if (ok) {
      state.script = 'all'; state.cat = 'all'; state.q = ''; state.order = null;
      search.value = '';
      $$('.seg').forEach(x => x.classList.toggle('is-on', x.dataset.script === 'all'));
      $$('.chip').forEach(x => x.classList.toggle('is-on', x.dataset.cat === 'all'));
      render();
      refreshMineList();
      toast(ok === 1 ? 'اتضاف الخط — شوفه فوق' : `اتضاف ${ok} خط`);
      dlg.close();
      window.scrollTo({ top: grid.offsetTop - 200, behavior: 'smooth' });
    }
  }

  async function refreshMineList() {
    const ul = $('#mine-list');
    ul.innerHTML = custom.map(f =>
      `<li><span class="nm">${f.d}</span><button data-del="${f.id}">حذف</button></li>`).join('');
  }

  $('#mine-list').addEventListener('click', async e => {
    const b = e.target.closest('button[data-del]');
    if (!b) return;
    const fam = custom.find(f => f.id === b.dataset.del);
    if (fam) await removeCustom(fam);
  });

  /* drag & drop anywhere */

  ['dragenter', 'dragover'].forEach(ev => window.addEventListener(ev, e => {
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    drop.classList.add('is-over');
    if (!dlg.open) dlg.showModal();
  }));

  window.addEventListener('dragleave', e => {
    if (e.relatedTarget === null) drop.classList.remove('is-over');
  });

  window.addEventListener('drop', async e => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    drop.classList.remove('is-over');
    await handleFiles([...e.dataTransfer.files]);
  });

  /* ---------- boot ---------- */

  render();
  restoreCustom();

  // hero counters
  $('#stat-total').textContent = FAMILIES.length;
  $('#stat-ar').textContent = FAMILIES.filter(f => f.sc === 'arabic').length;
  $('#stat-la').textContent = FAMILIES.filter(f => f.sc === 'latin').length;
})();
