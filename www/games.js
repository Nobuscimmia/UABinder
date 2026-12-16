/* UA Binder — registro giochi. Ogni gioco fornisce: elenco set, carte di un set, dettagli, regole mazzo, codici scanner, prezzi.
   La "regione" salvata nel database identifica gioco+lingua: na/en/jp = Union Arena (compatibilità), "op:en", "pk:it", "yg:en", "mt:en"… */
'use strict';
const gameOf = reg => (reg && reg.includes(':')) ? reg.split(':')[0] : 'ua';
const langOf = reg => (reg && reg.includes(':')) ? reg.split(':')[1] : reg;
const G = reg => GAMES[gameOf(reg || st.region)];
const curSym = reg => { const c = G(reg).currency || 'EUR'; return c === 'USD' ? '$' : '€'; };
const normCode = s => String(s || '').toUpperCase().replace(/\s+/g, '').replace(/[‐–—]/g, '-');

const APP_UA = 'UABinder/4.1 (Android; personal card collection app)';
const nativeHdr = () => (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) ? { 'x-cap-user-agent': APP_UA, 'User-Agent': APP_UA } : {};
const THROTTLE = { 'api.scryfall.com': 550, 'db.ygoprodeck.com': 120 };
const lastHit = {};
async function throttle(url) {
  let host = ''; try { host = new URL(url).host; } catch (e) { }
  const gap = THROTTLE[host] || 0; if (!gap) return;
  const wait = (lastHit[host] || 0) + gap - Date.now();
  lastHit[host] = Math.max(Date.now(), (lastHit[host] || 0) + gap);
  if (wait > 0) await sleep(wait);
}
async function getJSON(url, opt) {
  let err;
  for (let i = 0; i < 6; i++) {
    try {
      await throttle(url);
      const r = await fetch(url, { headers: { Accept: 'application/json', ...nativeHdr() }, ...(opt || {}) });
      if (r.ok) return await r.json();
      err = new Error('HTTP ' + r.status);
      if (r.status === 404 || r.status === 400) break;
      if (r.status === 429) { const ra = +(r.headers.get('Retry-After') || 0); await sleep(Math.max(ra * 1000, 3000 * 2 ** i)); continue; }
    } catch (e) { err = e; }
    await sleep(1000 * (i + 1));
  }
  throw new Error('Rete: ' + (err && err.message) + (/429/.test(err && err.message) ? ' (il sito limita le richieste: riprova tra qualche minuto)' : ''));
}
async function getText(url) {
  let err;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: nativeHdr() }); if (r.ok) return await r.text(); err = new Error('HTTP ' + r.status); if (r.status === 404) break; }
    catch (e) { err = e; }
    await sleep(1200 * (i + 1));
  }
  throw new Error('Rete: ' + (err && err.message));
}
async function pool(items, n, fn) {
  let i = 0; const out = new Array(items.length);
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
const numSort = (s, v = 0) => {
  const m = String(s).match(/^([A-Za-z]*)0*(\d+)([A-Za-z]*)$/);
  return m ? `${m[1] ? 1 : 0}${m[1].padEnd(4)}${m[2].padStart(6, '0')}${m[3].padEnd(3)}${String(v).padStart(2, '0')}` : `9${String(s).padEnd(12)}${String(v).padStart(2, '0')}`;
};
const cap1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

const GAMES = {
  /* ======================= UNION ARENA ======================= */
  ua: {
    id: 'ua', name: 'Union Arena', short: 'UA', color: '#E62B2E', onAcc: '#fff', currency: 'EUR',
    regions: [{ r: 'na', label: 'NA' }, { r: 'en', label: 'EN Asia' }, { r: 'jp', label: 'JP' }],
    rarityOrder: ['C', 'U', 'R', 'SR', 'UR', 'SP', 'PcC', 'PcR', 'PcSR', 'PR', 'OBC', '-'],
    deck: { min: 50, max: 50, copies: 4, rule: '50 carte di una sola serie, massimo 4 per numero' },
    ct: 'union', priceSource: 'cardtrader', features: { advSearch: true, translate: true, apCards: true },
    codeHint: 'UA53BT/CSM-1-004',
    async products(reg) { return Scraper.products(reg); },
    async scanSet(reg, set_id, prog) { const cards = await Scraper.scanSet(reg, set_id, await rares(reg), prog); cards.forEach(c => { c.code = normCode(c.base_no); }); return cards; },
    details(reg, c) { return Scraper.details(reg, c.card_no); },
    officialUrl: c => `${BASE}/${c.region}/cardlist/detail.php?card_no=${encodeURIComponent(c.card_no)}`,
    series: c => ((c.base_no.split('/')[1] || '').split('-')[0] || '').toUpperCase(),
    num: c => c.card_no.includes('/') ? c.card_no.split('/')[1].replace(/^[^-]+-/, '').replace(/_p\d+$/, '') : c.card_no,
    coverScore: c => (/^(SR|UR|SP)/.test(c.rarity) ? 4 : 0) + (/^R/.test(c.rarity) ? 1 : 0),
    packSet: s => /BT|BOOSTER/i.test(s.code + s.name),
  },

  /* ======================= ONE PIECE ======================= */
  op: {
    id: 'op', name: 'One Piece Card Game', short: 'OP', color: '#1E8FE6', onAcc: '#fff', currency: 'EUR',
    regions: [{ r: 'op:en', label: 'EN' }, { r: 'op:jp', label: 'JP' }],
    rarityOrder: ['L', 'C', 'UC', 'R', 'SR', 'SEC', 'SP CARD', 'TR', 'P', 'DON!!'],
    deck: { min: 51, max: 51, copies: 4, rule: '1 Leader + 50 carte, massimo 4 per numero' },
    ct: 'one piece', priceSource: 'cardtrader', features: {},
    codeHint: 'OP01-001',
    base: reg => langOf(reg) === 'jp' ? 'https://www.onepiece-cardgame.com' : 'https://en.onepiece-cardgame.com',
    async products(reg) {
      const doc = Scraper.parse(await getText(this.base(reg) + '/cardlist/'));
      const sel = doc.querySelector('select[name="series"]'); const out = [];
      [...(sel ? sel.options : [])].forEach((o, i) => {
        const v = (o.value || '').trim(); if (!v) return;
        const label = o.textContent.replace(/<br[^>]*>/gi, ' ').replace(/\s+/g, ' ').trim();
        out.push({ set_id: v, name: cleanName(label).replace(/^-|-$/g, '').replace(/\s-\s*/g, ' – ').trim(), code: setCode(label), ord: i });
      });
      return { products: out };
    },
    async scanSet(reg, set_id, prog) {
      prog && prog(0.3);
      const base = this.base(reg);
      const doc = Scraper.parse(await getText(`${base}/cardlist/?series=${encodeURIComponent(set_id)}`));
      const out = [], seen = new Set();
      doc.querySelectorAll('dl.modalCol').forEach(dl => {
        const id = (dl.id || '').trim(); if (!id || seen.has(id)) return; seen.add(id);
        const info = [...dl.querySelectorAll('.infoCol span')].map(s => s.textContent.trim());
        const name = (dl.querySelector('.cardName') || {}).textContent || '';
        const img = dl.querySelector('.frontCol img');
        let src = img ? (img.getAttribute('data-src') || img.getAttribute('src') || '') : '';
        src = src.split('?')[0].replace(/^\.\.\//, '/'); if (!src.startsWith('http')) src = base + (src.startsWith('/') ? '' : '/cardlist/') + src;
        const [b, v] = splitVariant(id);
        const det = [];
        if (info[2]) det.push(['Tipo carta', cap1(info[2].toLowerCase())]);
        dl.querySelectorAll('.backCol > div, .backCol .col2 > div').forEach(d => {
          if (d.classList.contains('col2')) return;
          const h = d.querySelector('h3'); if (!h) return;
          const key = h.textContent.replace(/\s+/g, ' ').trim();
          const val = d.textContent.replace(h.textContent, '').replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
          if (val && val !== '-') det.push([key, val]);
        });
        const r = info[1] || '-';
        out.push({ k: `${reg}|${set_id}|${id}`, region: reg, set_id, card_no: id, base_no: b, variant: v, name: name.trim(),
          rarity: v ? r + '★'.repeat(v) : r, img: src, skey: numSort(b.split('-').pop(), v), code: normCode(b), details: det,
          leader: /leader/i.test(info[2] || '') });
      });
      return out;
    },
    async details() { return []; },
    officialUrl: c => `${GAMES.op.base(c.region)}/cardlist/?freewords=${encodeURIComponent(c.base_no)}`,
    series: () => '*', seriesName: () => 'One Piece',
    num: c => c.base_no,
    coverScore: c => (/^(SR|SEC|L)/.test(c.rarity) ? 4 : 0) + (c.variant ? 2 : 0),
    packSet: s => /OP|EB|PRB|BOOSTER/i.test(s.code + s.name),
  },

  /* ======================= POKÉMON (TCGdex) ======================= */
  pk: {
    id: 'pk', name: 'Pokémon', short: 'PKM', color: '#FFCB05', onAcc: '#1A1400', currency: 'EUR',
    regions: [{ r: 'pk:it', label: 'IT' }, { r: 'pk:en', label: 'EN' }, { r: 'pk:ja', label: 'JP' }],
    rarityOrder: ['Common', 'Uncommon', 'Rare', 'Rare Holo', 'Double rare', 'Illustration rare', 'Ultra Rare', 'Special illustration rare', 'Hyper rare', 'ACE SPEC Rare', 'Shiny rare', 'Shiny Ultra Rare', 'Secret Rare', 'Promo', 'None', '-'],
    deck: { min: 60, max: 60, copies: 4, rule: '60 carte, massimo 4 con lo stesso nome (energie base libere)' },
    priceSource: 'source', features: {},
    codeHint: '123/191',
    api: reg => `https://api.tcgdex.net/v2/${langOf(reg)}`,
    async products(reg) {
      const list = await getJSON(this.api(reg) + '/sets');
      const n = list.length;
      return { products: list.map((s, i) => ({ set_id: s.id, name: s.name, code: s.id.toUpperCase(), ord: n - i, total: (s.cardCount || {}).total, art: s.logo ? s.logo + '.webp' : null })) };
    },
    async scanSet(reg, set_id, prog) {
      const api = this.api(reg);
      const set = await getJSON(`${api}/sets/${encodeURIComponent(set_id)}`);
      const official = (set.cardCount || {}).official || (set.cardCount || {}).total || 0;
      const serie = (set.serie || {}).id || '';
      if (serie) S.set('pk_serie_' + set_id, serie);
      let done = 0;
      const full = await pool(set.cards || [], 8, async b => {
        let d = null;
        try { d = await getJSON(`${api}/cards/${encodeURIComponent(b.id)}`); } catch (e) { }
        prog && prog(++done / (set.cards.length + 1));
        return { b, d };
      });
      return full.map(({ b, d }) => {
        d = d || {};
        const det = [];
        if (d.category) det.push(['Categoria', d.category]);
        if (d.hp) det.push(['PS', String(d.hp)]);
        if (d.types) det.push(['Tipo', d.types.join(', ')]);
        if (d.stage) det.push(['Stadio', d.stage + (d.evolveFrom ? ` (da ${d.evolveFrom})` : '')]);
        (d.abilities || []).forEach(a => det.push([`Abilità: ${a.name}`, a.effect || '']));
        (d.attacks || []).forEach(a => det.push([`${(a.cost || []).map(x => x[0]).join('')} ${a.name}${a.damage ? ' — ' + a.damage : ''}`.trim(), a.effect || '']));
        if (d.effect) det.push(['Effetto', d.effect]);
        if (d.weaknesses) det.push(['Debolezza', d.weaknesses.map(w => `${w.type} ${w.value || ''}`).join(', ')]);
        if (d.retreat != null) det.push(['Ritirata', String(d.retreat)]);
        if (d.regulationMark) det.push(['Regolamento', d.regulationMark]);
        if (d.illustrator) det.push(['Illustratore', d.illustrator]);
        let price = null;
        const vd = (d.variants_detailed || []).find(v => v.pricing && v.pricing.cardmarket) || null;
        const cm = (vd && vd.pricing.cardmarket) || (d.pricing && d.pricing.cardmarket) || null;
        if (cm) { const p = cm.trend ?? cm.avg ?? cm.low ?? cm['trend-holo'] ?? cm['avg-holo']; if (p) price = { price: +p, currency: 'EUR', src: 'Cardmarket' }; }
        const img = (b.image || d.image) ? (b.image || d.image) : (serie ? `https://assets.tcgdex.net/en/${serie}/${set_id}/${b.localId}` : '');
        const loc = String(b.localId);
        return { k: `${reg}|${set_id}|${b.id}`, region: reg, set_id, card_no: b.id, base_no: b.name, variant: 0,
          name: b.name, rarity: d.rarity || '-', img: img ? img + '/low.webp' : '', imgHi: img ? img + '/high.webp' : '',
          skey: numSort(loc), code: normCode(`${loc.replace(/^0+(?=\d)/, '')}/${official}`), details: det, price,
          unlimited: d.category === 'Energy' && /basic|base/i.test(d.energyType || d.stage || '') };
      });
    },
    async details() { return []; },
    async repair(cards) {
      const miss = cards.filter(c => !c.img && c.card_no); if (!miss.length) return;
      const bySet = {}; miss.forEach(c => (bySet[c.set_id] ||= []).push(c));
      for (const [sid, cs] of Object.entries(bySet)) {
        let serie = S.get('pk_serie_' + sid);
        if (!serie) { try { serie = ((await getJSON(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(sid)}`)).serie || {}).id || ''; if (serie) S.set('pk_serie_' + sid, serie); } catch (e) { } }
        if (!serie) continue;
        cs.forEach(c => { const loc = c.card_no.slice(sid.length + 1); const u = `https://assets.tcgdex.net/en/${serie}/${sid}/${loc}`; c.img = u + '/low.webp'; c.imgHi = u + '/high.webp'; });
        try { await DB.putMany('cards', cs); } catch (e) { }
      }
    },
    officialUrl: c => `https://www.cardmarket.com/it/Pokemon/Products/Search?searchString=${encodeURIComponent(c.name)}`,
    series: () => '*', seriesName: () => 'Pokémon',
    num: c => c.card_no.split('-').pop(),
    coverScore: c => (/illustration|ultra|hyper|secret|special/i.test(c.rarity) ? 4 : 0) + (/rare/i.test(c.rarity) ? 1 : 0),
    packSet: () => true,
  },

  /* ======================= YU-GI-OH! (YGOPRODeck) ======================= */
  yg: {
    id: 'yg', name: 'Yu-Gi-Oh!', short: 'YGO', color: '#9B6BFF', onAcc: '#fff', currency: 'USD',
    regions: [{ r: 'yg:en', label: 'TCG' }],
    rarityOrder: ['Common', 'Short Print', 'Rare', 'Super Rare', 'Ultra Rare', 'Secret Rare', 'Ultimate Rare', 'Ghost Rare', 'Starlight Rare', "Quarter Century Secret Rare", 'Collector\'s Rare', 'Prismatic Secret Rare', '-'],
    deck: { min: 40, max: 60, copies: 3, rule: '40–60 carte nel Main Deck, massimo 3 copie per nome' },
    priceSource: 'source', features: {},
    codeHint: 'LOB-EN001',
    async products(reg) {
      const list = await getJSON('https://db.ygoprodeck.com/api/v7/cardsets.php');
      list.sort((a, b) => String(b.tcg_date || '').localeCompare(String(a.tcg_date || '')));
      return { products: list.map((s, i) => ({ set_id: s.set_name, name: s.set_name, code: s.set_code, ord: i, total: s.num_of_cards, date: s.tcg_date, art: s.set_image || null })) };
    },
    async scanSet(reg, set_id, prog) {
      prog && prog(0.3);
      let data = [];
      try { data = (await getJSON('https://db.ygoprodeck.com/api/v7/cardinfo.php?cardset=' + encodeURIComponent(set_id))).data || []; }
      catch (e) { if (!/404|400/.test(e.message)) throw e; }
      const out = [], perCode = {};
      const RO = this.rarityOrder;
      data.forEach(card => {
        (card.card_sets || []).filter(s => s.set_name === set_id).forEach(s => {
          const code = s.set_code;
          (perCode[code] ||= []).push({ card, s });
        });
      });
      Object.entries(perCode).forEach(([code, prints]) => {
        prints.sort((a, b) => { const ia = RO.indexOf(a.s.set_rarity), ib = RO.indexOf(b.s.set_rarity); return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib); });
        prints.forEach(({ card, s }, v) => {
          const im = (card.card_images || [])[0] || {};
          const det = [['Tipo', card.humanReadableCardType || card.type || '']];
          if (card.attribute) det.push(['Attributo', card.attribute]);
          if (card.race) det.push([/Spell|Trap/.test(card.type) ? 'Proprietà' : 'Tipo mostro', card.race]);
          if (card.level != null) det.push(['Livello/Rango', String(card.level)]);
          if (card.linkval != null) det.push(['Link', String(card.linkval)]);
          if (card.atk != null) det.push(['ATK/DEF', `${card.atk}${card.def != null ? ' / ' + card.def : ''}`]);
          if (card.archetype) det.push(['Archetipo', card.archetype]);
          if (card.desc) det.push(['Testo', card.desc]);
          det.push(['Rarità', s.set_rarity]);
          const p = parseFloat(s.set_price);
          const id = `${code}|${s.set_rarity_code || s.set_rarity}`;
          out.push({ k: `${reg}|${set_id}|${id}`, region: reg, set_id, card_no: id, base_no: card.name, variant: v,
            name: card.name, rarity: s.set_rarity || '-', img: im.image_url_small || im.image_url || '', imgHi: im.image_url || '',
            skey: numSort(code.split('-').pop(), v), code: normCode(code), details: det,
            price: p > 0 ? { price: p, currency: 'USD', src: 'TCGplayer' } : null, extra: /Fusion|Synchro|XYZ|Link/.test(card.type || '') });
        });
      });
      return out;
    },
    async details() { return []; },
    officialUrl: c => `https://ygoprodeck.com/card-database/?&name=${encodeURIComponent(c.name)}`,
    series: () => '*', seriesName: () => 'Yu-Gi-Oh!',
    num: c => c.card_no.split('|')[0],
    coverScore: c => (/Secret|Ultimate|Ghost|Starlight|Ultra/i.test(c.rarity) ? 4 : 0) + (/Super/i.test(c.rarity) ? 2 : 0),
    packSet: () => true,
  },

  /* ======================= MAGIC (Scryfall) ======================= */
  mt: {
    id: 'mt', name: 'Magic: The Gathering', short: 'MTG', color: '#F58A2C', onAcc: '#1E0E00', currency: 'EUR',
    regions: [{ r: 'mt:en', label: 'EN' }],
    rarityOrder: ['Common', 'Uncommon', 'Rare', 'Mythic', 'Special', 'Bonus', '-'],
    deck: { min: 60, max: 999, copies: 4, rule: 'Almeno 60 carte, massimo 4 copie per nome (terre base libere)' },
    priceSource: 'source', features: {},
    codeHint: 'MH3 123',
    types: ['core', 'expansion', 'masters', 'draft_innovation', 'commander', 'starter', 'funny', 'box', 'duel_deck', 'from_the_vault', 'premium_deck', 'spellbook', 'planechase', 'archenemy', 'arsenal'],
    async products(reg) {
      const data = (await getJSON('https://api.scryfall.com/sets')).data || [];
      const sets = data.filter(s => !s.digital && this.types.includes(s.set_type) && s.card_count > 0)
        .sort((a, b) => String(b.released_at || '').localeCompare(String(a.released_at || '')));
      return { products: sets.map((s, i) => ({ set_id: s.code, name: s.name, code: s.code.toUpperCase(), ord: i, total: s.card_count, printed: s.printed_size, date: s.released_at })) };
    },
    async scanSet(reg, set_id, prog) {
      let url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent('e:' + set_id)}&unique=prints&order=set&include_extras=false`;
      const all = []; let total = 0;
      while (url) {
        const j = await getJSON(url);
        total = j.total_cards || total; all.push(...(j.data || []));
        prog && prog(all.length / (total || all.length));
        url = j.has_more ? j.next_page : null;
      }
      return all.map(c => {
        const face = (c.card_faces && c.card_faces[0]) || {};
        const iu = c.image_uris || face.image_uris || {};
        const special = !!(c.full_art || c.border_color === 'borderless' || (c.frame_effects || []).some(f => /showcase|extendedart|inverted|etched/.test(f)) || (c.promo_types || []).length);
        const det = [];
        if (c.mana_cost || face.mana_cost) det.push(['Costo', c.mana_cost || (c.card_faces || []).map(f => f.mana_cost).join(' // ')]);
        det.push(['Tipo', c.type_line || '']);
        const text = c.oracle_text || (c.card_faces || []).map(f => `${f.name}\n${f.oracle_text || ''}`).join('\n\n');
        if (text) det.push(['Testo', text]);
        if (c.power != null) det.push(['Forza/Costituzione', `${c.power}/${c.toughness}`]);
        if (c.loyalty != null) det.push(['Fedeltà', c.loyalty]);
        if (c.artist) det.push(['Artista', c.artist]);
        const pr = c.prices || {};
        const eur = pr.eur || pr.eur_foil, usd = pr.usd || pr.usd_foil;
        const price = eur ? { price: +eur, currency: 'EUR', src: 'Cardmarket' } : (usd ? { price: +usd, currency: 'USD', src: 'TCGplayer' } : null);
        return { k: `${reg}|${set_id}|${c.collector_number}`, region: reg, set_id, card_no: `${set_id.toUpperCase()}-${c.collector_number}`, base_no: c.name,
          variant: special ? 1 : 0, name: c.printed_name || c.name, rarity: cap1(c.rarity || '-'), img: iu.normal || iu.large || iu.small || '', imgHi: iu.large || iu.normal || '',
          skey: numSort(c.collector_number), code: normCode(`${set_id}${String(c.collector_number).replace(/^0+(?=\d)/, '')}`), details: det, price,
          unlimited: /^Basic (Snow )?Land/.test(c.type_line || '') };
      });
    },
    async details() { return []; },
    officialUrl: c => `https://scryfall.com/search?q=${encodeURIComponent(`e:${c.set_id} cn:"${c.card_no.split('-').slice(1).join('-')}"`)}`,
    series: () => '*', seriesName: () => 'Magic',
    num: c => c.card_no.split('-').slice(1).join('-'),
    coverScore: c => (/Mythic/.test(c.rarity) ? 4 : 0) + (/Rare/.test(c.rarity) ? 2 : 0) + (c.variant ? 1 : 0),
    packSet: () => true,
  },
};

/* ---------- codici per lo scanner (testo OCR -> codici normalizzati) ---------- */
const fixDigits = s => s.replace(/[OQD]/g, '0').replace(/[IL|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
GAMES.op.codesIn = t => { const out = []; const re = /\b([A-Z]{2,3}[0-9OIL]{2})-([0-9OQDILSZB]{3})\b/g; let m; while ((m = re.exec(t))) out.push(`${m[1].slice(0, -2)}${fixDigits(m[1].slice(-2))}-${fixDigits(m[2])}`); return out; };
GAMES.pk.codesIn = t => { const out = []; const re = /([0-9OIL]{1,3})\s*\/\s*([0-9OIL]{2,3})/g; let m; while ((m = re.exec(t))) out.push(`${String(+fixDigits(m[1]))}/${+fixDigits(m[2])}`); return out; };
GAMES.yg.codesIn = t => { const out = []; const re = /\b([A-Z0-9]{2,4})-([A-Z]{0,2})([0-9OQDILSZB]{3})\b/g; let m; while ((m = re.exec(t))) out.push(`${m[1]}-${m[2]}${fixDigits(m[3])}`); return out; };
GAMES.mt.codesIn = (t, sets) => {
  const nums = [...t.matchAll(/\b([0-9OIL]{1,4})\b/g)].map(m => String(+fixDigits(m[1]))).filter(x => x !== 'NaN');
  const toks = [...t.matchAll(/\b([A-Z0-9]{3,5})\b/g)].map(m => m[1]).filter(x => sets.has(x));
  const out = []; toks.forEach(s => nums.forEach(n => out.push(`${s}${n}`))); return out;
};

/* ---------- CardTrader generico (UA e One Piece) ---------- */
CT.gameIdFor = async function (gid) {
  const key = 'ct_game_' + gid;
  if (gid === 'ua' && S.get('ct_game')) return +S.get('ct_game');
  if (S.get(key)) return +S.get(key);
  const data = await this.get('/games');
  const games = Array.isArray(data) ? data : (data.array || []);
  const g = games.find(g => ((g.name || '') + ' ' + (g.display_name || '')).toLowerCase().includes(GAMES[gid].ct));
  if (!g) throw new Error(`${GAMES[gid].name} non trovato su CardTrader`);
  S.set(key, g.id); return g.id;
};
CT.expansions = async function () {
  const gid = await this.gameIdFor(gameOf(st.region));
  return (await this.get('/expansions')).filter(e => e.game_id === gid);
};

/* ---------- immagini protette (One Piece: Cross-Origin-Resource-Policy) -> scaricate a mano e messe in cache ---------- */
const ImgLoader = {
  mem: new Map(), queue: [], running: 0,
  needs: u => typeof u === 'string' && /onepiece-cardgame\.com\//.test(u),
  load(url) {
    if (this.mem.has(url)) return this.mem.get(url);
    const p = new Promise((res, rej) => { this.queue.push({ url, res, rej }); this.pump(); });
    this.mem.set(url, p); p.catch(() => this.mem.delete(url));
    return p;
  },
  pump() {
    while (this.running < 6 && this.queue.length) {
      const j = this.queue.shift(); this.running++;
      this.fetchOne(j.url).then(j.res, j.rej).finally(() => { this.running--; this.pump(); });
    }
  },
  async fetchOne(url) {
    try {
      const b = await DB.req(DB.tx('imgs').get(url));
      if (b) return URL.createObjectURL(b);
    } catch (e) { }
    let blob;
    const H = plug('CapacitorHttp');
    if (H) {
      const r = await H.request({ url, method: 'GET', responseType: 'blob' });
      const bin = atob(String(r.data || '').replace(/^data:[^,]+,/, ''));
      const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      blob = new Blob([arr], { type: (r.headers && (r.headers['Content-Type'] || r.headers['content-type'])) || 'image/png' });
    } else {
      const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); blob = await r.blob();
    }
    try { await DB.req(DB.tx('imgs', 'readwrite').put(blob, url)); } catch (e) { }
    return URL.createObjectURL(blob);
  },
};
(function patchImgSrc() {
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true, enumerable: true,
    get() { return d.get.call(this); },
    set(v) {
      if (ImgLoader.needs(v)) {
        this.dataset.real = v;
        ImgLoader.load(v).then(u => { if (this.dataset.real === v) d.set.call(this, u); }).catch(() => { });
        return;
      }
      delete this.dataset.real; d.set.call(this, v);
    },
  });
})();

/* immagine non trovata: per TCGdex prova la versione inglese, altrimenti nascondi l'icona rotta */
document.addEventListener('error', e => {
  const t = e.target; if (!t || t.tagName !== 'IMG') return;
  const src = t.getAttribute('src') || '';
  const m = src.match(/^(https:\/\/assets\.tcgdex\.net\/)([a-z-]+)(\/.*)$/);
  if (m && m[2] !== 'en' && !t.dataset.fb) { t.dataset.fb = '1'; t.src = m[1] + 'en' + m[3]; return; }
  markNoImg(t);
}, true);
function markNoImg(img) {
  img.classList.add('noimg');
  const box = img.parentElement; if (!box || box.querySelector(':scope > .ph') || !(box.classList.contains('card') || box.id === 'scanResult')) return;
  const ph = document.createElement('div'); ph.className = 'ph';
  ph.innerHTML = `<b></b><span></span><i>Immagine non disponibile</i>`;
  ph.querySelector('b').textContent = img.dataset.num || ''; ph.querySelector('span').textContent = img.alt || '';
  box.insertBefore(ph, img.nextSibling);
}
function setCardImg(img, c, hi) {
  img.alt = c.name || ''; img.dataset.num = G(c.region).num(c);
  const u = hi ? (c.imgHi || c.img) : (c.img || c.imgHi);
  if (!u) { img.src = imgUrl(''); markNoImg(img); return; }
  img.src = imgUrl(u);
}

/* ---------- Magic: carte vecchie senza codice set -> nome stampato (qualsiasi lingua) + numero "75/165" via Scryfall ---------- */
GAMES.mt.remoteCache = new Map();
GAMES.mt.remoteFind = async function (text, onMsg) {
  const raw = String(text || '');
  const lines = raw.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const deacc = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ocrN = deacc(raw).replace(/[^a-z0-9]+/g, ' ');
  const ocrTok = new Set(ocrN.split(' ').filter(w => w.length >= 4));
  // numero: "75/165", oppure ultimo numero nella riga del copyright ("Inc. 75 Lod")
  let num = null, total = null;
  const nm = raw.match(/\b([0-9OIL]{1,3})\s*\/\s*([0-9OIL]{2,3})\b/);
  if (nm) { num = String(+fixDigits(nm[1].toUpperCase())); total = +fixDigits(nm[2].toUpperCase()); }
  const cl = lines.find(l => /wizards|inc\b|©|™/i.test(l));
  if (!num && cl) { const m = cl.match(/(?:inc|coast)\W+[a-z]*\W*(\d{1,3})\b/i) || cl.match(/\b(\d{1,3})\s*[\/|lI]\s*\S{2,3}\s*$/); if (m) num = String(+m[1]); }
  const ym = [...raw.matchAll(/(?:19|20)\d{2}\D{1,3}((?:19|20)\d{2})/g)].map(m => +m[1]);
  const year = ym.length ? Math.max(...ym) : null;
  // illustratore
  let artist = '';
  const ia = lines.findIndex(l => /^illus/i.test(l));
  if (ia >= 0) artist = lines[ia].replace(/^illus\.?\s*/i, '');
  else { const ic = lines.findIndex(l => /wizards|©|™/i.test(l)); if (ic > 0) artist = lines[ic - 1]; }
  artist = artist.replace(/[^\p{L}' \-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!/^\p{Lu}\p{L}+ \p{Lu}\p{L}+$/u.test(artist)) artist = '';
  // nomi candidati
  const STOP = /^(creatura|creature|stregoneria|sorcery|istantaneo|instant|incantesimo|enchantment|artefatto|artifact|terra|land|illus|wizards|planeswalker|leggendari|legendary|tribale|tribal|aura|equip|kreatur|hexerei|spontanzauber|criatura|conjuro|instantáneo|créature|rituel|éphémère|aggiungi|add)/i;
  const SMALL = new Set(['di', 'del', 'della', 'dei', 'degli', 'delle', 'da', 'of', 'the', 'de', 'des', 'du', 'der', 'die', 'das', 'von', 'el', 'los', 'las']);
  const clean = l => l.replace(/\b[0-9OIL]{1,3}\s*\/\s*[0-9OIL]{2,3}\b/g, ' ').replace(/[^\p{L}\p{N}' ,\-]/gu, ' ').replace(/\s+/g, ' ').trim();
  const cands = [];
  const push = s => { s = s.replace(/^[\d\s]+|[\d\s]+$/g, '').replace(/"/g, '').trim(); if (s.length >= 4 && s !== artist && !cands.includes(s)) cands.push(s); };
  lines.map(clean).filter(l => l.length >= 4 && l.length <= 32 && /\p{L}{3}/u.test(l) && !/\d{2}/.test(l) && !STOP.test(l)).slice(0, 2).forEach(push);
  const counts = {};
  lines.map(clean).forEach(l => {
    const w = l.split(' ');
    for (let i = 0; i < w.length; i++) {
      if (!/^\p{Lu}\p{Ll}{2,}/u.test(w[i])) continue;
      let j = i + 1; const parts = [w[i]];
      while (j < w.length && (/^\p{Lu}\p{Ll}+/u.test(w[j]) || (SMALL.has(w[j]) && j + 1 < w.length && /^\p{Lu}/u.test(w[j + 1])))) { parts.push(w[j]); j++; }
      if (parts.length >= 2) { const k = parts.join(' '); counts[k] = (counts[k] || 0) + 1; }
    }
  });
  Object.entries(counts).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 3).forEach(([k]) => push(k));
  const key = cands.slice(0, 3).join('|') + '|' + num + '|' + artist + '|' + year;
  if (this.remoteCache.has(key)) return this.remoteCache.get(key);
  this.remoteCache.set(key, null);
  const search = async q => { try { const j = await getJSON(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}&unique=prints&include_extras=true`); return (j.data || []).filter(c => !c.digital); } catch (e) { return []; } };
  // quanto il testo della carta coincide con quello letto
  const textScore = c => {
    const src = c.lang && c.lang !== 'en' ? (c.printed_text || (c.card_faces || []).map(f => f.printed_text || '').join(' ')) : (c.printed_text || c.oracle_text || (c.card_faces || []).map(f => f.oracle_text || '').join(' '));
    const t = deacc(src || '');
    const tok = [...new Set(t.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length >= 4))];
    if (!tok.length) return -1;
    return tok.filter(w => ocrTok.has(w)).length / tok.length;
  };
  const nameIn = c => { const n = deacc(c.printed_name || c.name).replace(/[^a-z0-9]+/g, ' ').trim(); return n.length > 3 && ocrN.includes(n); };
  const valid = (c, strong) => { const s = textScore(c); return s < 0 ? (strong || nameIn(c)) : (s >= 0.3 || (strong && s >= 0.15)); };
  let prints = [];
  for (const name of cands.slice(0, 4)) {
    let res = num ? await search(`lang:any "${name}" cn:${num}`) : [];
    if (!res.length) res = await search(`lang:any "${name}"`);
    res = res.filter(c => valid(c, false));
    if (res.length) { prints = res; break; }
  }
  if (!prints.length && artist && (num || year)) {
    const last = artist.split(' ').pop();
    for (const a of [`a:"${artist}"`, `a:${last}`]) {
      let res = await search(`lang:any ${a}${year ? ` year:${year}` : ''}${num ? ` cn:${num}` : ''}`);
      if (!res.length && year && num) res = await search(`lang:any ${a} cn:${num}`);
      res = res.filter(c => valid(c, !!num));
      if (res.length) { prints = res; break; }
    }
  }
  if (!prints.length) return null;
  // tieni la carta (oracle) con il testo più simile, poi scegli l'edizione
  const sc = c => { const s = textScore(c); return s < 0 ? (nameIn(c) ? 0.5 : 0) : s; };
  const best = prints.reduce((b, c) => (sc(c) > sc(b) ? c : b), prints[0]);
  let pick = prints.filter(c => c.oracle_id === best.oracle_id);
  if (num) { const p = pick.filter(c => String(c.collector_number).replace(/^0+/, '') === num); if (p.length) pick = p; }
  if (pick.length > 1 && total) {
    const sets = await DB.all('sets', 'region', 'mt:en'); const info = Object.fromEntries(sets.map(s => [s.set_id, s]));
    const p = pick.filter(c => info[c.set] && Math.abs((info[c.set].printed || info[c.set].total) - total) <= 1); if (p.length) pick = p;
  }
  if (pick.length > 1 && year) { const p = pick.filter(c => c.released_at && Math.abs(+c.released_at.slice(0, 4) - year) <= 1); if (p.length) pick = p; }
  // una sola edizione per set (preferisci la lingua stampata se non inglese)
  const lang = /[àèéìòù]|\b(il|della|una|alla)\b/i.test(raw) ? 'it' : null;
  const bySet = {};
  pick.forEach(c => { const cur = bySet[c.set]; if (!cur || (lang && c.lang === lang && cur.lang !== lang)) bySet[c.set] = c; });
  pick = Object.values(bySet).sort((a, b) => String(a.released_at).localeCompare(String(b.released_at)));
  let res;
  if (pick.length === 1) {
    const card = await this.resolveRemote(pick[0], onMsg);
    res = card ? { code: `${pick[0].set.toUpperCase()} ${pick[0].collector_number}`, cards: [card] } : null;
  } else {
    // più edizioni possibili: fai scegliere con le immagini
    res = { code: best.printed_name || best.name, choice: true, cards: pick.slice(0, 24).map(c => {
      const iu = c.image_uris || ((c.card_faces || [])[0] || {}).image_uris || {};
      return { remote: c, region: 'mt:en', set_id: c.set, card_no: `${c.set.toUpperCase()}-${c.collector_number}`, base_no: c.name, variant: 0,
        name: c.name, printedName: c.printed_name, rarity: `${c.set.toUpperCase()} · ${String(c.released_at || '').slice(0, 4)}`, img: iu.normal || iu.small || '', imgHi: iu.normal || '' };
    }) };
  }
  this.remoteCache.set(key, res);
  return res;
};
GAMES.mt.resolveRemote = async function (c, onMsg) {
  const sid = c.set;
  let set = await DB.get('sets', `mt:en|${sid}`);
  if (!set) { onMsg && onMsg('Aggiorno l\'elenco dei set…'); try { const { products } = await this.products('mt:en'); await DB.putMany('sets', products.map(p => ({ ...p, k: `mt:en|${p.set_id}`, region: 'mt:en' }))); } catch (e) { } set = await DB.get('sets', `mt:en|${sid}`); }
  if (!set) {
    const s = await getJSON(`https://api.scryfall.com/sets/${sid}`);
    set = { k: `mt:en|${sid}`, region: 'mt:en', set_id: sid, name: s.name, code: sid.toUpperCase(), ord: 9999, total: s.card_count, printed: s.printed_size, date: s.released_at };
    await DB.put('sets', set);
  }
  if (!set.scanned) {
    onMsg && onMsg(`Scarico il set ${set.name}…`);
    const cards = await this.scanSet('mt:en', sid);
    await DB.replaceSetCards('mt:en', sid, cards.map(x => { const { price, ...rest } = x; return rest; }));
    await savePrices('mt:en', cards.filter(x => x.price).map(x => ({ k: `mt:en|${x.card_no}`, card_no: x.card_no, ...x.price })));
    set.scanned = Date.now(); await DB.put('sets', set);
    if (window.Features) Features.onRegion && Features.onRegion();
  }
  const card = await DB.get('cards', `mt:en|${sid}|${c.collector_number}`);
  if (!card) return null;
  card.printedLang = c.lang; card.printedName = c.printed_name || c.name;
  return card;
};

/* ---------- prossime uscite per gioco (UA usa la pagina prodotti ufficiale in features2) ---------- */
const relDate = s => { const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? null : d.getTime(); };
const relTxt = ms => new Date(ms).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
GAMES.op.releases = async function (reg) {
  const base = this.base(reg);
  const doc = Scraper.parse(await getText(base + '/products/'));
  return [...doc.querySelectorAll('a.linkListColItem')].map(a => {
    const t = a.querySelector('.linkListColTitle'), time = a.querySelector('time'), img = a.querySelector('img'), pr = a.querySelector('.linkListColPrice .data'), cat = a.querySelector('.linkListColCat');
    let src = img ? (img.getAttribute('data-src') || img.getAttribute('src') || '') : '';
    if (src && !src.startsWith('http')) src = base + src;
    const date = time ? relDate(time.getAttribute('datetime')) : null;
    return { title: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', date, dateTxt: date ? relTxt(date) : '', price: pr ? pr.textContent.replace(/\s+/g, ' ').replace(/^(MSRP\s*)+$/i, '').trim() : '',
      img: src, url: a.href, note: cat ? cat.textContent.trim() : '' };
  }).filter(x => x.title);
};
GAMES.mt.releases = async function () {
  const keep = ['expansion', 'core', 'masters', 'draft_innovation', 'commander', 'funny', 'starter'];
  const data = (await getJSON('https://api.scryfall.com/sets')).data || [];
  return data.filter(s => !s.digital && keep.includes(s.set_type) && s.released_at).map(s => ({
    title: s.name, date: relDate(s.released_at), dateTxt: relTxt(relDate(s.released_at)), img: s.icon_svg_uri, url: s.scryfall_uri,
    price: s.card_count ? `${s.card_count} carte` : '', note: s.code.toUpperCase(), icon: true }));
};
GAMES.yg.releases = async function () {
  const list = await getJSON('https://db.ygoprodeck.com/api/v7/cardsets.php');
  return list.filter(s => s.tcg_date).map(s => ({ title: s.set_name, date: relDate(s.tcg_date), dateTxt: relTxt(relDate(s.tcg_date)), img: s.set_image || '',
    url: `https://ygoprodeck.com/card-database/?cardset=${encodeURIComponent(s.set_name)}`, price: s.num_of_cards ? `${s.num_of_cards} carte` : '', note: s.set_code }));
};
GAMES.pk.recentDays = 150;
GAMES.pk.releases = async function (reg) {
  const lang = langOf(reg), out = [];
  const take = async (l, n, note) => {
    const list = await getJSON(`https://api.tcgdex.net/v2/${l}/sets`);
    const det = await pool(list.slice(-n), 4, s => getJSON(`https://api.tcgdex.net/v2/${l}/sets/${encodeURIComponent(s.id)}`).catch(() => null));
    det.filter(Boolean).forEach(d => { const dt = relDate(d.releaseDate); if (dt) out.push({ title: d.name, date: dt, dateTxt: relTxt(dt), img: d.logo ? d.logo + '.webp' : '',
      url: `https://www.cardmarket.com/it/Pokemon/Products/Search?searchString=${encodeURIComponent(d.name)}`, price: (d.cardCount || {}).total ? `${d.cardCount.total} carte` : '', note }); });
  };
  await take(lang, 8, lang === 'ja' ? 'Giappone' : '');
  if (lang !== 'ja') { try { await take('ja', 6, 'Uscita giapponese — arriva in Europa qualche mese dopo'); } catch (e) { } }
  return out;
};

GAMES.mt.remoteDeckSearch = async function (q) {
  const key = 'rds|' + q; if (this.remoteCache.has(key)) return this.remoteCache.get(key);
  let out = [];
  try {
    const j = await getJSON(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(`(name:"${q}" OR (lang:any "${q}")) -is:digital`)}&unique=cards&order=name`);
    out = j.data || [];
  } catch (e) { out = []; }
  this.remoteCache.set(key, out); return out;
};
