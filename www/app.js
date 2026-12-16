/* UA Binder (Android) — database carte Union Arena + collezione. Uso personale.
   Dati/immagini: sito ufficiale Bandai. Prezzi: CardTrader API (token personale) o manuali. */
'use strict';
const BASE = 'https://www.unionarena-tcg.com';
const CT_API = 'https://api.cardtrader.com/api/v2';
const DELAY = 600;
const RARITY_ORDER = ['C', 'U', 'R', 'SR', 'UR', 'SP', 'PcC', 'PcR', 'PcSR', 'PR', 'OBC', '-'];
const $ = s => document.querySelector(s);

/* ---------------- IndexedDB ---------------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('uabinder', 4);
      r.onupgradeneeded = e => {
        const d = r.result;
        if (e.oldVersion < 1) {
          d.createObjectStore('sets', { keyPath: 'k' }).createIndex('region', 'region');
          const c = d.createObjectStore('cards', { keyPath: 'k' });
          c.createIndex('rs', ['region', 'set_id']);
          c.createIndex('region', 'region');
          d.createObjectStore('coll', { keyPath: 'k' });
          d.createObjectStore('prices', { keyPath: 'k' });
        }
        if (e.oldVersion < 2) {
          const h = d.createObjectStore('hist', { keyPath: 'k' });
          h.createIndex('card', ['region', 'card_no']);
          h.createIndex('region', 'region');
          d.createObjectStore('decks', { keyPath: 'id' });
        }
        if (e.oldVersion < 3) d.createObjectStore('packs', { keyPath: 'id' });
        if (e.oldVersion < 4) d.createObjectStore('imgs');
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode = 'readonly') { return this.db.transaction(store, mode).objectStore(store); },
  req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  get(store, k) { return this.req(this.tx(store).get(k)); },
  all(store, index, key) {
    const s = this.tx(store);
    return this.req(index ? s.index(index).getAll(key) : s.getAll());
  },
  put(store, v) { return this.req(this.tx(store, 'readwrite').put(v)); },
  del(store, k) { return this.req(this.tx(store, 'readwrite').delete(k)); },
  putMany(store, arr) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, 'readwrite');
      const s = t.objectStore(store);
      arr.forEach(v => s.put(v));
      t.oncomplete = () => res(); t.onerror = () => rej(t.error);
    });
  },
  async replaceSetCards(region, set_id, cards) {
    const old = await this.all('cards', 'rs', [region, set_id]);
    const keep = Object.fromEntries(old.map(c => [c.card_no, c]));
    return new Promise((res, rej) => {
      const t = this.db.transaction('cards', 'readwrite');
      const s = t.objectStore('cards');
      old.forEach(c => s.delete(c.k));
      cards.forEach(c => {
        const o = keep[c.card_no] || {};
        s.put({ ...c, details: c.details || o.details || null, ct_bp: o.ct_bp || null, en_name: o.en_name, en_no: o.en_no });
      });
      t.oncomplete = () => res(); t.onerror = () => rej(t.error);
    });
  },
};
const S = { // impostazioni
  get: (k, d = '') => localStorage.getItem('ua_' + k) ?? d,
  set: (k, v) => localStorage.setItem('ua_' + k, v),
};

/* ---------------- utilità ---------------- */
function plug(name) {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null;
  return (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null);
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function splitVariant(no) {
  const m = no.match(/_p(\d+)$/);
  return m ? [no.slice(0, m.index), +m[1]] : [no, 0];
}
function sortKey(no) {
  const [base, v] = splitVariant(no);
  const last = base.split('-').pop();
  let kind = 3, num = 0, rest = last;
  if (/^\d+$/.test(last)) { kind = 0; num = +last; rest = ''; }
  else {
    const m = last.match(/^([A-Za-z]+)(\d+)$/);
    if (m) { kind = m[1].toUpperCase() === 'AP' ? 1 : 2; num = +m[2]; rest = m[1]; }
  }
  return `${kind}${String(num).padStart(5, '0')}${rest.padEnd(6)}${String(v).padStart(2, '0')}`;
}
const setCode = l => (l.match(/[\[【]\s*([^\]】]+?)\s*[\]】]/) || [])[1] || '';
const cleanName = l => l.replace(/\s*[\[【][^\]】]*[\]】]\s*/g, ' ').trim();
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const imgUrl = p => !p ? 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' : (p.startsWith('http') ? p : BASE + p);
function toast(msg, ms = 2500) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}
function status(msg, frac) {
  if (msg == null) { $('#status').classList.add('hidden'); return; }
  $('#status').classList.remove('hidden');
  $('#statusTxt').textContent = msg;
  if (frac != null) $('#statusBar').style.width = Math.round(frac * 100) + '%';
}
function similarity(a, b) { // Dice su bigrammi
  if (!a || !b) return 0;
  const bg = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const x = s.slice(i, i + 2); m.set(x, (m.get(x) || 0) + 1); } return m; };
  const A = bg(a), B = bg(b); let inter = 0;
  A.forEach((n, k) => { inter += Math.min(n, B.get(k) || 0); });
  return (2 * inter) / (Math.max(a.length - 1, 0) + Math.max(b.length - 1, 0) || 1);
}

/* ---------------- scraper sito ufficiale ---------------- */
const Scraper = {
  last: 0,
  async get(path, params) {
    const wait = DELAY - (Date.now() - this.last);
    if (wait > 0) await sleep(wait);
    this.last = Date.now();
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    let err;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(BASE + path + qs);
        if (r.ok) return await r.text();
        err = new Error('HTTP ' + r.status);
        if (r.status === 404 || r.status === 403) break;
      } catch (e) { err = e; }
      await sleep(1500 * (i + 1));
    }
    throw new Error('Rete: ' + (err && err.message));
  },
  parse(html) { return new DOMParser().parseFromString(html, 'text/html'); },
  async products(reg) {
    const doc = this.parse(await this.get(`/${reg}/cardlist/`, { search: 'true' }));
    const sel = doc.querySelector('select[name="series"]');
    const out = [];
    [...(sel ? sel.options : [])].forEach((o, i) => {
      const v = (o.value || '').trim(); if (!v) return;
      const label = o.textContent.replace(/\s+/g, ' ').replace(/^\*\s*/, '').trim();
      out.push({ set_id: v, name: cleanName(label), code: setCode(label), ord: i });
    });
    const rares = [...new Set([...doc.querySelectorAll('input[name="rare[]"]')].map(i => i.value).filter(Boolean))];
    const optsOf = name => { const el = doc.querySelector(`select[name="${name}"]`); return el ? [...el.options].map(o => [o.value, o.textContent.trim()]).filter(o => o[0]) : []; };
    const checks = name => [...new Set([...doc.querySelectorAll(`input[name="${name}"]`)].map(i => i.value).filter(Boolean))];
    const opts = { titles: optsOf('selectTitle'), keyeffect: optsOf('keyeffect'), trigger: optsOf('triggerEffectType'), attribute: optsOf('attribute'),
      categories: checks('categories[]'), colors: checks('color[]'), ap: checks('ap[]'), rares };
    S.set('opts_' + reg, JSON.stringify(opts));
    return { products: out, rares, opts };
  },
  parseList(html) {
    const doc = this.parse(html);
    const res = [];
    doc.querySelectorAll('a[href*="detail_iframe"]').forEach(a => {
      const href = a.getAttribute('href') || '';
      const no = new URLSearchParams(href.split('?')[1] || '').get('card_no');
      if (!no) return;
      const img = a.querySelector('img');
      const src = img ? (img.getAttribute('data-src') || img.getAttribute('src') || '') : '';
      const alt = img ? (img.getAttribute('alt') || '').trim() : '';
      const [base] = splitVariant(no);
      let name = alt.startsWith(base) ? alt.slice(base.length).trim() : '';
      if (alt.toLowerCase() === 'comingsoon') name = '';
      res.push({ card_no: no.trim(), name, img: src.split('?')[0] });
    });
    return res;
  },
  async search(reg, params) {
    const qs = new URLSearchParams({ search: 'true' });
    Object.entries(params).forEach(([k, v]) => { (Array.isArray(v) ? v : [v]).forEach(x => { if (x !== '' && x != null) qs.append(k, x); }); });
    const wait = DELAY - (Date.now() - this.last); if (wait > 0) await sleep(wait); this.last = Date.now();
    const r = await fetch(`${BASE}/${reg}/cardlist/?` + qs.toString());
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return this.parseList(await r.text());
  },
  async scanSet(reg, set_id, rares, prog) {
    const cards = this.parseList(await this.get(`/${reg}/cardlist/`, { search: 'true', series: set_id }));
    const names = {}; cards.forEach(c => { if (c.name) names[splitVariant(c.card_no)[0]] = c.name; });
    const rarity = {};
    for (let i = 0; i < rares.length; i++) {
      prog && prog((i + 1) / (rares.length + 1));
      const html = await this.get(`/${reg}/cardlist/`, { search: 'true', series: set_id, 'rare[]': rares[i] });
      this.parseList(html).forEach(c => { if (!rarity[c.card_no]) rarity[c.card_no] = rares[i]; });
    }
    const seen = new Set(), out = [];
    for (const c of cards) {
      if (seen.has(c.card_no)) continue; seen.add(c.card_no);
      const [base, v] = splitVariant(c.card_no);
      let r = rarity[c.card_no] || rarity[base] || '-';
      if (v && r !== '-') r += '★'.repeat(v);
      out.push({
        k: `${reg}|${set_id}|${c.card_no}`, region: reg, set_id, card_no: c.card_no, base_no: base,
        variant: v, name: c.name || names[base] || '', rarity: r,
        img: c.img || `/${reg}/images/cardlist/card/${c.card_no.replace('/', '_')}.png`, skey: sortKey(c.card_no),
      });
    }
    return out;
  },
  async details(reg, no) {
    const doc = this.parse(await this.get(`/${reg}/cardlist/detail_iframe.php`, { card_no: no }));
    const d = [];
    const ra = doc.querySelector('.rareData'); if (ra) d.push(['Rarità', ra.textContent.trim()]);
    doc.querySelectorAll('dl.cardDataCol').forEach(dl => {
      const dt = dl.querySelector('dt'), dd = dl.querySelector('dd');
      if (!dt || !dd) return;
      const key = dt.textContent.replace(/\s+/g, ' ').trim();
      let val = '';
      const walk = n => n.childNodes.forEach(x => {
        if (x.nodeType === 3) val += x.textContent.replace(/\s+/g, ' ');
        else if (x.nodeName === 'IMG' && x.alt) val += ` [${x.alt}] `;
        else if (x.nodeName === 'BR') val += '\n';
        else walk(x);
      });
      walk(dd);
      val = val.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n').trim();
      if (val && val !== '-') d.push([key, val]);
    });
    const p = doc.querySelector('.cardDataProductsTxt'); if (p) d.push(['Prodotto', p.textContent.trim()]);
    return d;
  },
};

/* ---------------- CardTrader ---------------- */
const CT = {
  lastMp: 0,
  async get(path, params, market) {
    if (market) { const w = 1100 - (Date.now() - this.lastMp); if (w > 0) await sleep(w); this.lastMp = Date.now(); }
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    let r = await fetch(CT_API + path + qs, { headers: { Authorization: 'Bearer ' + S.get('ct_token').trim() } });
    if (r.status === 401) throw new Error('Token CardTrader non valido');
    if (r.status === 429) { await sleep(10000); r = await fetch(CT_API + path + qs, { headers: { Authorization: 'Bearer ' + S.get('ct_token').trim() } }); }
    if (!r.ok) throw new Error('CardTrader HTTP ' + r.status);
    return r.json();
  },
  async gameId() {
    if (S.get('ct_game')) return +S.get('ct_game');
    const data = await this.get('/games');
    const games = Array.isArray(data) ? data : (data.array || []);
    const g = games.find(g => ((g.name || '') + (g.display_name || '')).toLowerCase().includes('union'));
    if (!g) throw new Error('Union Arena non trovato su CardTrader');
    S.set('ct_game', g.id); return g.id;
  },
  async expansions() {
    const gid = await this.gameId();
    return (await this.get('/expansions')).filter(e => e.game_id === gid);
  },
  blueprints: id => CT.get('/blueprints/export', { expansion_id: id }),
  async minPrices(id) {
    const data = await this.get('/marketplace/products', { expansion_id: id }, true);
    const lang = ctLang(), out = {};
    const pick = list => {
      const nm = list.filter(p => /mint/i.test((p.properties_hash || {}).condition || ''));
      const pool = nm.length ? nm : list; let best = null;
      pool.forEach(p => { if (!best || p.price.cents < best.price.cents) best = p; });
      return best;
    };
    Object.entries(data).forEach(([bp, prods]) => {
      const ok = (prods || []).filter(p => !p.graded && p.price && p.price.cents != null);
      const lg = p => { const h = p.properties_hash || {}; const k = Object.keys(h).find(x => /_language$/.test(x)); const v = String((k && h[k]) || 'en').toLowerCase(); return v === 'ja' ? 'jp' : v; };
      const en = pick(ok.filter(p => lg(p) === 'en')), jp = pick(ok.filter(p => lg(p) === 'jp'));
      let best = lang === 'all' ? pick(ok) : (lang === 'jp' ? jp : en);
      let note = '';
      if (!best && lang !== 'all' && S.get('ct_fallback', '1') === '1') { best = pick(ok); if (best) note = lg(best).toUpperCase(); }
      if (best) out[+bp] = [best.price.cents / 100, (best.price.currency || '') + (note ? ` (${note})` : ''),
        en ? en.price.cents / 100 : null, jp ? jp.price.cents / 100 : null];
    });
    return out;
  },
};
function numKey(num, stars) {
  const m = String(num).toUpperCase().match(/^([A-Z]*)0*(\d+)$/);
  return (m ? m[1] + m[2] : String(num).toUpperCase()) + '|' + stars;
}
const ourKey = c => numKey(c.base_no.split('-').pop(), c.variant);
function ctKey(bp) {
  const cn = ((bp.fixed_properties || {}).collector_number || '').replace(/\s+/g, '');
  if (!cn) return null;
  const last = cn.split('-').pop();
  return numKey(last.replace(/★/g, ''), (last.match(/★/g) || []).length);
}
/* abbina per numero di collezione + numero di stelle (UE01-041★★ = UE01BT/BLC-1-041_p2) */
function matchBlueprints(cards, bps) {
  const idx = {};
  bps.forEach(bp => { const k = ctKey(bp); if (k && !(k in idx)) idx[k] = bp.id; });
  const out = {}, used = new Set();
  cards.forEach(c => { const k = ourKey(c); if (k in idx) { out[c.card_no] = idx[k]; used.add(k); } });
  const groups = {};
  cards.forEach(c => { if (!out[c.card_no] && c.variant) (groups[ourKey(c).split('|')[0]] ||= []).push(c); });
  for (const [num, cs] of Object.entries(groups)) {
    const free = Object.keys(idx).filter(k => { const [n, st] = k.split('|'); return n === num && +st > 0 && !used.has(k); })
      .sort((a, b) => +a.split('|')[1] - +b.split('|')[1]);
    cs.sort((a, b) => a.variant - b.variant);
    if (free.length >= cs.length) cs.forEach((c, i) => { out[c.card_no] = idx[free[i]]; used.add(free[i]); });
  }
  // stesso numero, versioni diverse senza stelle (es. One Piece Parallel): base = id più basso, alt-art a seguire
  const byNum = {};
  bps.forEach(bp => { const k = ctKey(bp); if (k) (byNum[k.split('|')[0]] ||= []).push(bp); });
  const ours = {};
  cards.forEach(c => (ours[ourKey(c).split('|')[0]] ||= []).push(c));
  for (const [num, cs] of Object.entries(ours)) {
    const left = cs.filter(c => !out[c.card_no]).sort((a, b) => a.variant - b.variant);
    if (!left.length || !byNum[num]) continue;
    const taken = new Set(Object.values(out));
    const avail = byNum[num].filter(b => !taken.has(b.id)).sort((a, b) => a.id - b.id);
    if (avail.length === left.length) left.forEach((c, i) => { out[c.card_no] = avail[i].id; });
    else if (!left[0].variant && avail.length) out[left[0].card_no] = avail[0].id;
  }
  return out;
}
const ctLang = () => S.get('ct_lang') || (langOf(st.region) === 'jp' ? 'jp' : 'en');

/* ---------------- stato app ---------------- */
const st = {
  region: S.get('region', 'na'), set: null, cards: [], shown: [], rendered: 0,
  coll: {}, prices: {}, sel: null, own: 'all', busy: false,
};
async function loadColl() {
  st.coll = {}; (await DB.all('coll')).forEach(c => { st.coll[c.k] = c; });
  st.prices = {}; (await DB.all('prices')).forEach(p => { st.prices[p.k] = p; });
}
const qty = c => (st.coll[`${c.region}|${c.card_no}`] || {}).qty || 0;
const manual = c => (st.coll[`${c.region}|${c.card_no}`] || {}).price ?? null;
const auto = c => st.prices[`${c.region}|${c.card_no}`] || null;
const priceOf = c => { const m = manual(c); if (m != null) return m; const a = auto(c); return a ? a.price : null; };
const wished = c => !!(st.coll[`${c.region}|${c.card_no}`] || {}).wish;
const COND = { M: 1.05, NM: 1, SP: 0.85, MP: 0.7, PL: 0.5, PO: 0.3 };
const COND_NAMES = { M: 'Mint', NM: 'Near Mint', SP: 'Slightly Played', MP: 'Moderately Played', PL: 'Played', PO: 'Poor' };
const defLang = c => { const l = langOf(c.region); return l === 'jp' || l === 'ja' ? 'jp' : (['it', 'fr', 'de', 'es', 'pt'].includes(l) ? l : (c.printedLang && c.printedLang !== 'en' ? c.printedLang : 'en')); };
const copiesOf = c => {
  const r = st.coll[`${c.region}|${c.card_no}`] || {}, n = r.qty || 0, arr = (r.copies || []).slice(0, n);
  while (arr.length < n) arr.push({ cond: 'NM', lang: defLang(c), paid: null });
  return arr;
};
const copyPrice = (c, cp) => {
  const m = manual(c), a = auto(c);
  let base = m;
  if (base == null && a) base = (cp.lang === 'jp' ? a.jp : a.en) ?? a.price;
  return base == null ? null : base * (COND[cp.cond] ?? 1) * (cp.signed ? 1 : 1);
};
const valueOf = c => copiesOf(c).reduce((s, cp) => s + (copyPrice(c, cp) || 0), 0);
const paidOf = c => copiesOf(c).reduce((s, cp) => s + (cp.paid || 0), 0);

async function busy(fn) {
  if (st.busy) { toast('Operazione già in corso'); return; }
  st.busy = true;
  try { await fn(); } catch (e) { status(null); alert('Errore: ' + e.message); }
  finally { st.busy = false; setTimeout(() => { if (!st.busy) status(null); }, 2500); }
}

/* ---------------- vista espansioni ---------------- */
async function renderSets() {
  const g = G();
  const seg = $('#regionSeg');
  if (seg.dataset.game !== g.id) {
    seg.dataset.game = g.id;
    seg.innerHTML = g.regions.map(x => `<button data-r="${x.r}">${x.label}</button>`).join('');
    seg.querySelectorAll('button').forEach(b => b.onclick = () => setRegion(b.dataset.r));
  }
  seg.classList.toggle('hidden', g.regions.length < 2);
  seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === st.region));
  const sets = (await DB.all('sets', 'region', st.region)).sort((a, b) => a.ord - b.ord);
  const cards = await DB.all('cards', 'region', st.region);
  const owned = {}, totals = {};
  cards.forEach(c => { totals[c.set_id] = (totals[c.set_id] || 0) + 1; if (qty(c)) owned[c.set_id] = (owned[c.set_id] || 0) + 1; });
  const f = $('#setSearch').value.trim().toLowerCase(), mine = $('#onlyMine').checked;
  const ul = $('#setList'); ul.innerHTML = '';
  const tot = cards.length, own = cards.filter(c => qty(c)).length;
  $('#totals').textContent = sets.length ? `${sets.length} espansioni · ${own} di ${tot} carte possedute` : 'Premi «Aggiorna elenco» per iniziare.';
  const cover = {};
  cards.forEach(c => { if (!c.img) return; const cur = cover[c.set_id]; const score = (c.variant ? 0 : 2) + g.coverScore(c); if (!cur || score > cur.s) cover[c.set_id] = { s: score, img: c.img }; });
  const add = (set_id, code, name, sub, frac, art) => {
    const li = document.createElement('li');
    if (!set_id) li.className = 'all';
    li.innerHTML = `${art ? '<img class="art" alt="" loading="lazy">' : ''}<div class="txt"><div class="code"></div><div class="n"></div><div class="c"></div></div><div class="pct"></div><div class="pb"><div></div></div>`;
    if (art) { const im = li.querySelector('.art'); im.src = imgUrl(art); if (!set_id || !(cover[set_id] && cover[set_id].img)) im.classList.add('logo'); }
    li.querySelector('.code').textContent = code; li.querySelector('.n').textContent = name; li.querySelector('.c').textContent = sub;
    li.querySelector('.pct').textContent = frac ? Math.round(frac * 100) + '%' : '';
    li.querySelector('.pb div').style.width = (frac * 100) + '%';
    if (frac >= 1) li.classList.add('done');
    li.onclick = () => openSet(set_id);
    ul.appendChild(li);
  };
  if (tot) add(null, (g.regions.find(x => x.r === st.region) || {}).label || '', 'Tutte le espansioni', `${own} di ${tot} carte`, own / tot, null);
  sets.forEach(s => {
    const label = s.code ? `${s.code}  ${s.name}` : s.name;
    if (f && !label.toLowerCase().includes(f)) return;
    if (mine && !owned[s.set_id]) return;
    const t = totals[s.set_id] || 0, o = owned[s.set_id] || 0;
    add(s.set_id, s.code || '', s.name, s.scanned ? `${o} di ${t} carte` : `Da scansionare${s.total ? ` · ${s.total} carte` : ''}${s.date ? ' · ' + s.date.slice(0, 4) : ''}`, t ? o / t : 0, (cover[s.set_id] && cover[s.set_id].img) || s.art);
  });
}
function refreshProducts() {
  return busy(async () => {
    const reg = st.region;
    status('Scarico elenco espansioni…', 0);
    const { products, rares } = await G(reg).products(reg);
    if (rares) S.set('rares_' + reg, JSON.stringify(rares));
    const old = Object.fromEntries((await DB.all('sets', 'region', reg)).map(s => [s.set_id, s]));
    await DB.putMany('sets', products.map(p => ({ ...(old[p.set_id] || {}), ...p, k: `${reg}|${p.set_id}`, region: reg })));
    const n = products.filter(p => !(old[p.set_id] || {}).scanned).length;
    status(`${products.length} prodotti, ${n} da scansionare`, 1);
    renderSets();
  });
}
async function rares(reg) {
  const r = S.get('rares_' + reg); if (r) return JSON.parse(r);
  const p = await Scraper.products(reg); S.set('rares_' + reg, JSON.stringify(p.rares || [])); return p.rares || [];
}
function scan(setIds) {
  return busy(async () => {
    const reg = st.region, game = G(reg);
    let sets = (await DB.all('sets', 'region', reg)).sort((a, b) => a.ord - b.ord);
    sets = setIds ? sets.filter(s => setIds.includes(s.set_id)) : sets.filter(s => !s.scanned);
    if (!sets.length) { toast('Tutto già scansionato'); return; }
    if (!setIds && sets.length > 15 && !confirm(`Scaricare ${sets.length} espansioni di ${game.name}? Può richiedere molto tempo: di solito conviene aprire solo i set che colleziona.`)) return;
    const failed = [];
    for (let i = 0; i < sets.length; i++) {
      const s = sets[i];
      status(`Scansione ${i + 1}/${sets.length}: ${s.code || s.name}`, i / sets.length);
      try {
      const cards = await game.scanSet(reg, s.set_id, f => status(`Scansione ${i + 1}/${sets.length}: ${s.code || s.name}`, (i + f) / sets.length));
      await DB.replaceSetCards(reg, s.set_id, cards.map(c => { const { price, ...rest } = c; return rest; }));
      await savePrices(reg, cards.filter(c => c.price).map(c => ({ k: `${reg}|${c.card_no}`, card_no: c.card_no, ...c.price })));
      s.scanned = Date.now(); await DB.put('sets', s);
      if (st.set === s.set_id) await openSet(s.set_id, true);
      } catch (e) {
        failed.push(s.code || s.name);
        if (sets.length === 1) throw e;
        if (/429/.test(e.message)) { status('Il sito limita le richieste: pausa di 1 minuto…', i / sets.length); await sleep(60000); }
      }
      if (i % 10 === 9) renderSets();
    }
    status(failed.length ? `Scansione finita: ${sets.length - failed.length} set ok, ${failed.length} non riusciti (riprova «Scansiona nuovi» per quelli)` : `Scansione completata (${sets.length} set)`, 1);
    renderSets();
  });
}

async function savePrices(reg, rows) {
  if (!rows.length) return;
  const now = Date.now(), day = today();
  const recs = rows.map(r => ({ k: r.k, price: r.price, currency: r.currency, src: r.src, en: r.en, jp: r.jp, updated: now }));
  await DB.putMany('prices', recs); recs.forEach(r => { st.prices[r.k] = r; });
  await DB.putMany('hist', rows.map(r => ({ k: `${r.k}|${day}`, region: reg, card_no: r.card_no || r.k.split('|').slice(1).join('|'), day, price: r.price, currency: r.currency })));
}

/* ---------------- vista carte ---------------- */
async function openSet(set_id, silent) {
  st.set = set_id;
  const sets = await DB.all('sets', 'region', st.region);
  const ord = Object.fromEntries(sets.map(s => [s.set_id, s.ord]));
  const s = sets.find(x => x.set_id === set_id);
  st.cards = (set_id ? await DB.all('cards', 'rs', [st.region, set_id]) : await DB.all('cards', 'region', st.region))
    .sort((a, b) => (ord[a.set_id] - ord[b.set_id]) || a.skey.localeCompare(b.skey));
  if (G().repair) await G().repair(st.cards);
  $('#title').textContent = set_id ? (s ? `${s.code} ${s.name}` : '') : 'Tutte le espansioni';
  showView('cards');
  const RO = G().rarityOrder;
  const rars = [...new Set(st.cards.map(c => c.rarity))].sort((a, b) => {
    const ia = RO.indexOf(a.replace(/★/g, '')), ib = RO.indexOf(b.replace(/★/g, ''));
    return (a.split('★').length - b.split('★').length) || ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || a.localeCompare(b);
  });
  const rs = $('#rarSel'), cur = rs.value;
  rs.innerHTML = '<option value="">Tutte le rarità</option>' + rars.map(r => `<option>${r}</option>`).join('');
  rs.value = rars.includes(cur) ? cur : '';
  applyFilters();
  if (!silent && s && !s.scanned && confirm(`«${s.name}» non è ancora scansionato. Scansionarlo ora?`)) scan([set_id]);
}
function applyFilters() {
  const r = $('#rarSel').value, v = $('#varSel').value, q = $('#cardSearch').value.trim().toLowerCase();
  st.shown = st.cards.filter(c => {
    const n = qty(c);
    if (st.own === 'own' && !n) return false;
    if (st.own === 'miss' && n) return false;
    if (r && c.rarity !== r) return false;
    if (v === 'base' && c.variant) return false;
    if (v === 'alt' && !c.variant) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.card_no.toLowerCase().includes(q)) return false;
    return true;
  });
  $('#grid').innerHTML = ''; st.rendered = 0; renderMore(); updateStats();
  if (window.Features) Features.onFilter();
  if (window.Features2) Features2.onFilter();
}
function cardEl(c) {
  const d = document.createElement('div');
  const n = qty(c);
  d.className = 'card' + (n ? ' own' : '') + (c.variant ? ' alt' : '');
  d.dataset.no = c.card_no;
  const num = G(c.region).num(c);
  d.innerHTML = `<img loading="lazy" decoding="async" alt="">${c.variant ? `<span class="star">${'★'.repeat(c.variant)}</span>` : ''}
    ${n ? `<span class="q">${n}</span>` : ''}${wished(c) ? '<span class="wish">♥</span>' : ''}<button class="plus" aria-label="+1">+</button><div class="cap"></div>`;
  setCardImg(d.querySelector('img'), c);
  d.querySelector('.cap').textContent = `${num} ${c.rarity} · ${c.en_name || c.name}`;
  d.onclick = e => { if (e.target.classList.contains('plus')) { e.stopPropagation(); setQty(c, qty(c) + 1); } else openDetail(c); };
  return d;
}
function renderMore() {
  const g = $('#grid'), end = Math.min(st.shown.length, st.rendered + 60);
  const frag = document.createDocumentFragment();
  for (let i = st.rendered; i < end; i++) frag.appendChild(cardEl(st.shown[i]));
  g.appendChild(frag); st.rendered = end;
  if (!st.shown.length) g.innerHTML = '<p class="muted">Nessuna carta.</p>';
}
function refreshTile(c) {
  document.querySelectorAll(`.card[data-no="${CSS.escape(c.card_no)}"]`).forEach(el => el.replaceWith(cardEl(c)));
}
function updateStats() {
  const base = st.cards.filter(c => !c.variant), alts = st.cards.filter(c => c.variant);
  const ob = base.filter(qty).length, oa = alts.filter(qty).length;
  let val = 0, cur = '';
  st.cards.forEach(c => { if (qty(c)) val += valueOf(c); });
  const copies = st.cards.reduce((s, c) => s + qty(c), 0);
  $('#stats').innerHTML = `Base <b>${ob}/${base.length}</b> (${base.length ? Math.round(ob / base.length * 100) : 0}%)${alts.length ? ` · Alt-art <b>${oa}/${alts.length}</b>` : ''}<br>Copie ${copies} · Valore <b>${val.toFixed(2)} ${cur || curSym()}</b>`;
}
async function setQty(c, n) {
  n = Math.max(0, n);
  const k = `${c.region}|${c.card_no}`;
  const prev = st.coll[k] || { k, region: c.region, card_no: c.card_no, price: null };
  const copies = (prev.copies || []).slice(0, n);
  while (copies.length < n) copies.push({ cond: 'NM', lang: defLang(c), paid: null });
  const rec = { ...prev, qty: n, copies };
  st.coll[k] = rec; await DB.put('coll', rec);
  refreshTile(c); updateStats();
  if (st.sel && st.sel.card_no === c.card_no) $('#dQty').textContent = n;
  if (window.Features) Features.onQty(c);
  if (window.Features2) Features2.onQty(c);
}

/* ---------------- dettaglio ---------------- */
async function openDetail(c) {
  st.sel = c;
  $('#dImg').src = imgUrl(c.imgHi || c.img || '');
  $('#dName').textContent = c.name || c.card_no;
  $('#dSub').textContent = `${c.card_no} · ${c.rarity}`;
  $('#dQty').textContent = qty(c);
  const m = manual(c); $('#dPrice').value = m != null ? m.toFixed(2) : '';
  const a = auto(c); $('#dAuto').textContent = a ? `${a.src || 'CardTrader min'}: ${a.price.toFixed(2)} ${(a.currency || '').replace(/^EUR/, '€').replace(/^USD/, '$')}` : '';
  $('#sheet').classList.remove('hidden');
  if (window.Features) Features.onDetail(c);
  if (window.Features2) Features2.onDetail(c);
  const box = $('#dDetails');
  const show = d => { box.innerHTML = '<dl>' + d.map(([k, v]) => `<dt></dt><dd></dd>`).join('') + '</dl>';
    const dts = box.querySelectorAll('dt'), dds = box.querySelectorAll('dd');
    d.forEach(([k, v], i) => { dts[i].textContent = k; dds[i].textContent = v; }); };
  if (c.details && c.details.length) { show(c.details); return; }
  box.innerHTML = '<p class="muted">Carico dettagli…</p>';
  try {
    const d = await G(c.region).details(c.region, c);
    c.details = d; if (!c.temp) await DB.put('cards', c);
    if (st.sel === c) show(d);
  } catch (e) { if (st.sel === c) box.innerHTML = `<p class="muted">Dettagli non disponibili (${e.message})</p>`; }
}
async function savePrice() {
  const c = st.sel; if (!c) return;
  const t = $('#dPrice').value.trim().replace(',', '.');
  const v = t ? parseFloat(t) : null;
  if (t && isNaN(v)) { toast('Prezzo non valido'); return; }
  const k = `${c.region}|${c.card_no}`;
  const rec = { ...(st.coll[k] || { k, region: c.region, card_no: c.card_no, qty: 0 }), price: v };
  st.coll[k] = rec; await DB.put('coll', rec); updateStats(); toast('Prezzo salvato');
}

/* ---------------- prezzi CardTrader ---------------- */
async function updatePrices() {
  if (!st.set) { toast('Apri prima un\'espansione'); return; }
  if (G().priceSource === 'source') return scan([st.set]);
  if (!S.get('ct_token')) { toast('Inserisci il token CardTrader'); return; }
  const s = await DB.get('sets', `${st.region}|${st.set}`);
  if (s.ct_exp) return busy(() => priceJob(s, s.ct_exp));
  await busy(async () => {
    status('Carico espansioni CardTrader…', 0.2);
    const exps = await CT.expansions();
    const exact = exps.find(e => s.code && norm(e.code) === norm(s.code));
    if (exact) { s.ct_exp = exact.id; await DB.put('sets', s); await priceJob(s, exact.id); return; }
    const target = norm(s.name), code = norm(s.code);
    const scored = exps.map(e => {
      let sc = similarity(target, norm(e.name));
      if (code && (norm(e.code).includes(code) || norm(e.name).includes(code))) sc += 1;
      return [sc, e];
    }).sort((a, b) => (b[0] - a[0]) || a[1].name.localeCompare(b[1].name)).map(x => x[1]);
    if (!scored.length) throw new Error(`Nessuna espansione ${G().name} su CardTrader`);
    status(null);
    $('#ctPickTxt').textContent = `Quale espansione corrisponde a ${s.code} ${s.name}?`;
    const fill = () => {
      const q = $('#ctPickFilter').value.trim().toLowerCase();
      const sel = $('#ctPickSel'); sel.innerHTML = '';
      scored.forEach((e, i) => {
        if (q && !(`${e.name} ${e.code}`).toLowerCase().includes(q)) return;
        const o = document.createElement('option'); o.value = i; o.textContent = `${e.name} [${e.code}]`; sel.appendChild(o);
      });
      if (sel.options.length) sel.selectedIndex = 0;
    };
    $('#ctPickFilter').value = ''; $('#ctPickFilter').oninput = fill; fill();
    $('#ctPick').classList.remove('hidden');
    $('#ctPickOk').onclick = () => {
      if ($('#ctPickSel').value === '') { toast('Scegli un\'espansione'); return; }
      const e = scored[+$('#ctPickSel').value];
      $('#ctPick').classList.add('hidden');
      s.ct_exp = e.id; DB.put('sets', s).then(() => busy(() => priceJob(s, e.id)));
    };
  });
}
async function updateAllPrices() {
  if (G().priceSource === 'source') { const ids = (await DB.all('sets', 'region', st.region)).filter(s => s.scanned).map(s => s.set_id); if (ids.length) return scan(ids); toast('Nessun set scansionato'); return; }
  if (!S.get('ct_token')) { toast('Inserisci il token CardTrader'); return; }
  await busy(async () => {
    status('Carico espansioni CardTrader…', 0);
    const exps = await CT.expansions();
    const sets = (await DB.all('sets', 'region', st.region)).filter(s => s.scanned).sort((a, b) => a.ord - b.ord);
    let done = 0, skipped = [];
    for (let i = 0; i < sets.length; i++) {
      const s = sets[i];
      const e = s.ct_exp ? { id: s.ct_exp } : exps.find(x => s.code && norm(x.code) === norm(s.code));
      if (!e) { skipped.push(s.code || s.name); continue; }
      if (!s.ct_exp) { s.ct_exp = e.id; await DB.put('sets', s); }
      status(`Prezzi ${i + 1}/${sets.length}: ${s.code || s.name}`, i / sets.length);
      await priceJob(s, e.id, true); done++;
    }
    status(`Prezzi aggiornati per ${done} set` + (skipped.length ? ` · senza corrispondenza: ${skipped.length}` : ''), 1);
    if (st.set) applyFilters(); else renderSets();
  });
}
async function priceJob(s, expId, quiet) {
  if (!quiet) status('Scarico carte CardTrader…', 0.3);
  const cards = await DB.all('cards', 'rs', [s.region, s.set_id]);
  const map = matchBlueprints(cards, await CT.blueprints(expId));
  if (!quiet) status('Scarico prezzi…', 0.6);
  const prices = await CT.minPrices(expId);
  const rows = [];
  for (const [no, bp] of Object.entries(map)) if (prices[bp]) rows.push({ k: `${s.region}|${no}`, card_no: no, price: prices[bp][0], currency: prices[bp][1], en: prices[bp][2], jp: prices[bp][3], src: 'CardTrader min' });
  await savePrices(s.region, rows);
  if (!quiet) status(`Prezzi: ${rows.length}/${cards.length} carte con offerte (${ctLang() === 'all' ? 'tutte le lingue' : 'lingua ' + ctLang() + ', se assente EN'})`, 1);
  if (!quiet && !Object.keys(map).length) alert('Nessuna carta abbinata: l\'espansione CardTrader scelta forse è sbagliata. Riprova da ⋮ → Aggiorna prezzi.');
  if (!Object.keys(map).length) { s.ct_exp = null; await DB.put('sets', s); }
  if (st.set === s.set_id) applyFilters();
}

/* ---------------- export / import ---------------- */
async function exportColl() {
  const data = JSON.stringify({ app: 'UA Binder', v: 1, date: new Date().toISOString(), coll: await DB.all('coll') });
  const name = `ua_binder_${new Date().toISOString().slice(0, 10)}.json`;
  const FS = plug('Filesystem'), SH = plug('Share');
  if (FS && SH) {
    const w = await FS.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' });
    await SH.share({ title: 'Collezione UA Binder', url: w.uri });
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click();
  }
}
async function importColl(file) {
  try {
    const j = JSON.parse(await file.text());
    if (!Array.isArray(j.coll)) throw new Error('file non valido');
    await DB.putMany('coll', j.coll.filter(c => c.k && c.card_no));
    await loadColl(); toast(`Importate ${j.coll.length} voci`);
    if (st.view === 'cards') applyFilters(); else showView(st.view || 'sets');
  } catch (e) { alert('Import fallito: ' + e.message); }
}

/* ---------------- navigazione ---------------- */
const VIEWS = { home: 'viewHome', sets: 'viewSets', cards: 'viewCards', scan: 'viewScan', decks: 'viewDecks', deck: 'viewDeck', lists: 'viewLists', stats: 'viewStats',
  search: 'viewSearch', releases: 'viewReleases', packs: 'viewPacks', pack: 'viewPack' };
const TAB_OF = { home: '', sets: 'sets', cards: 'sets', releases: 'sets', scan: 'scan', decks: 'decks', deck: 'decks', lists: 'lists', stats: 'stats', packs: 'stats', pack: 'stats', search: 'search' };
const TITLES = { sets: 'UA Binder', scan: 'Scanner', decks: 'Mazzi', lists: 'Liste', stats: 'Statistiche', search: 'Ricerca avanzata', releases: 'Prossime uscite', packs: 'Aperture buste' };
function showView(v) {
  const prev = st.view; st.view = v;
  Object.entries(VIEWS).forEach(([k, id]) => { const el = $('#' + id); if (el) el.classList.toggle('hidden', k !== v); });
  $('#back').classList.toggle('hidden', !['sets', 'cards', 'deck', 'releases', 'packs', 'pack'].includes(v));
  $('#tabs').classList.toggle('hidden', v === 'home');
  document.body.classList.toggle('isHome', v === 'home');
  if (v === 'home') { $('#title').textContent = 'UA Binder'; renderHome(); }
  if (v === 'sets') $('#title').textContent = G().name;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === TAB_OF[v]));
  if (TITLES[v] && v !== 'sets') $('#title').textContent = TITLES[v];
  if (v === 'sets') renderSets();
  if (window.Features) Features.onView(v, prev);
  if (window.Features2) Features2.onView(v, prev);
  window.scrollTo(0, 0);
}
function closeTopSheet() {
  for (const id of ['ctPick', 'menu', 'scanPick', 'deckNew', 'packNew', 'handSheet', 'pdfOpt', 'sheet']) if ($('#' + id) && !$('#' + id).classList.contains('hidden')) { $('#' + id).classList.add('hidden'); return true; }
  return false;
}
function goBack() {
  if (closeTopSheet()) return true;
  if (st.view === 'cards') { st.set = null; showView('sets'); return true; }
  if (st.view === 'search' && window.Features2 && Features2.DeckMode.deck) { Features2.DeckMode.back(); return true; }
  if (st.view === 'deck') { showView('decks'); return true; }
  if (st.view === 'pack') { showView('packs'); return true; }
  if (st.view === 'packs') { showView('stats'); return true; }
  if (st.view === 'releases') { showView('sets'); return true; }
  if (st.view === 'sets') { showView('home'); return true; }
  if (st.view && st.view !== 'home') { showView('sets'); return true; }
  return false;
}

/* ---------------- home: scelta del gioco ---------------- */
function applyTheme() {
  const g = G(), r = document.documentElement.style;
  document.body.dataset.game = g.id;
  r.setProperty('--red', g.color); r.setProperty('--red-hi', g.color); r.setProperty('--on-acc', g.onAcc);
}
async function setRegion(reg) {
  st.region = reg; S.set('region', reg); S.set('region_' + gameOf(reg), reg);
  st.set = null; applyTheme();
  if (st.view === 'sets') $('#title').textContent = G().name;
  if (window.Features) Features.onRegion && Features.onRegion();
  await renderSets();
  if (!(await DB.all('sets', 'region', reg)).length) refreshProducts();
}
async function openGame(gid) {
  const reg = S.get('region_' + gid) || GAMES[gid].regions[0].r;
  S.set('game', gid);
  st.region = reg; applyTheme();
  showView('sets');
  await setRegion(reg);
}
async function renderHome() {
  const box = $('#gameList'); if (!box) return;
  const cards = await DB.all('cards'), sets = await DB.all('sets');
  const stats = {};
  cards.forEach(c => {
    const g = gameOf(c.region), x = stats[g] ||= { tot: 0, own: 0, val: 0, cover: null, cs: -1 };
    x.tot++; const n = qty(c);
    if (n) { x.own++; x.val += valueOf(c); const sc = (priceOf(c) || 0) + GAMES[g].coverScore(c); if (c.img && sc > x.cs) { x.cs = sc; x.cover = c.img; } }
    else if (!x.cover && c.img && GAMES[g].coverScore(c) >= 4) x.cover = c.img;
  });
  const nsets = {}; sets.forEach(s => { const g = gameOf(s.region); if (s.scanned) nsets[g] = (nsets[g] || 0) + 1; });
  box.innerHTML = '';
  Object.values(GAMES).forEach(g => {
    const x = stats[g.id] || { tot: 0, own: 0, val: 0 };
    const li = document.createElement('li');
    li.style.setProperty('--g', g.color);
    li.innerHTML = `${x.cover ? '<img class="art" alt="">' : ''}<div class="txt"><div class="gname"></div><div class="c"></div></div><div class="gval"></div>`;
    if (x.cover) li.querySelector('.art').src = imgUrl(x.cover);
    li.querySelector('.gname').textContent = g.name;
    li.querySelector('.c').textContent = x.tot ? `${x.own} carte possedute · ${nsets[g.id] || 0} set scaricati` : 'Tocca per iniziare';
    li.querySelector('.gval').textContent = x.own ? `${x.val.toFixed(0)} ${g.currency === 'USD' ? '$' : '€'}` : '';
    li.onclick = () => openGame(g.id);
    box.appendChild(li);
  });
}

async function init() {
  await DB.open(); await loadColl();
  if (['na', 'en', 'jp'].includes(S.get('region')) && !S.get('region_ua')) S.set('region_ua', S.get('region'));
  applyTheme();
  document.querySelectorAll('#ownSeg button').forEach(b => b.onclick = () => {
    st.own = b.dataset.v; document.querySelectorAll('#ownSeg button').forEach(x => x.classList.toggle('on', x === b)); applyFilters();
  });
  $('#setSearch').oninput = renderSets; $('#onlyMine').onchange = renderSets;
  $('#btnProducts').onclick = refreshProducts; $('#btnScanNew').onclick = () => scan(null);
  $('#rarSel').onchange = applyFilters; $('#varSel').onchange = applyFilters;
  $('#cardSearch').oninput = () => { clearTimeout(applyFilters._t); applyFilters._t = setTimeout(applyFilters, 200); };
  $('#back').onclick = goBack;
  $('#closeSheet').onclick = () => $('#sheet').classList.add('hidden');
  $('#sheet').onclick = e => { if (e.target.id === 'sheet') $('#sheet').classList.add('hidden'); };
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => $('#' + b.dataset.close).classList.add('hidden'));
  $('#qPlus').onclick = () => st.sel && setQty(st.sel, qty(st.sel) + 1);
  $('#qMinus').onclick = () => st.sel && setQty(st.sel, qty(st.sel) - 1);
  $('#savePrice').onclick = savePrice;
  const openUrl = u => { const B = plug('Browser'); if (B) B.open({ url: u }); else window.open(u, '_blank'); };
  $('#openOfficial').onclick = () => st.sel && openUrl(G(st.sel.region).officialUrl(st.sel));
  $('#openCT').onclick = () => st.sel && openUrl(`https://www.cardtrader.com/en/search?q=${encodeURIComponent(st.sel.name || st.sel.card_no)}`);
  $('#menuBtn').onclick = () => { $('#ctToken').value = S.get('ct_token'); $('#ctLang').value = S.get('ct_lang'); $('#menu').classList.remove('hidden'); };
  $('#saveSettings').onclick = () => { S.set('ct_token', $('#ctToken').value.trim()); S.set('ct_lang', $('#ctLang').value); toast('Salvato'); };
  $('#btnPricesAll').onclick = () => { $('#menu').classList.add('hidden'); updateAllPrices(); };
  $('#btnPrices').onclick = () => { $('#menu').classList.add('hidden'); updatePrices(); };
  $('#btnRescan').onclick = () => { $('#menu').classList.add('hidden'); if (st.set) scan([st.set]); else toast('Apri prima un\'espansione'); };
  $('#btnExport').onclick = exportColl;
  $('#importFile').onchange = e => e.target.files[0] && importColl(e.target.files[0]);
  new IntersectionObserver(es => { if (es[0].isIntersecting && st.rendered < st.shown.length) renderMore(); }, { rootMargin: '800px' }).observe($('#sentinel'));
  const App = plug('App');
  if (App) App.addListener('backButton', () => { if (!goBack()) App.exitApp(); });
  if (window.Features) await Features.init();
  if (window.Features2) await Features2.init();
  if (window.DeckExport) DeckExport.init();
  showView('home');
}
document.addEventListener('DOMContentLoaded', init);
