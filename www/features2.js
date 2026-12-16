/* UA Binder 3.0 — copie/acquisti, ricerca avanzata, aperture buste, uscite, avvisi, traduzioni JP, analisi mazzo, fiera */
'use strict';
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const money = v => v == null ? '—' : `${(+v).toFixed(2)} ${curSym()}`;
  const seriesKey = c => (c.base_no.split('/')[1] || '').toUpperCase();          // es. CSM-1-004
  const numOf = c => c.card_no.includes('/') ? c.card_no.split('/')[1].replace(/^[^-]+-/, '') : c.card_no;
  const F = () => window.Features;
  const detailVal = (c, key) => { const d = (c.details || []).find(([k]) => k.toLowerCase().startsWith(key)); return d ? d[1] : ''; };
  function row(c, right, sub) {
    const li = document.createElement('li');
    li.innerHTML = `<img loading="lazy" alt=""><div class="t"><div>${esc(c.name || c.card_no)}</div><div class="s">${esc(sub ?? `${c.card_no} · ${c.rarity}`)}</div></div><div class="p">${right || ''}</div>`;
    li.querySelector('img').src = imgUrl(c.img);
    li.onclick = () => openDetail(c);
    return li;
  }
  async function shareText(title, text) {
    const SH = plug('Share');
    try { if (SH) await SH.share({ title, text }); else if (navigator.share) await navigator.share({ title, text }); else { await navigator.clipboard.writeText(text); toast('Copiato negli appunti'); } } catch (e) { }
  }
  async function saveRec(c, patch) {
    const k = `${c.region}|${c.card_no}`;
    const rec = { ...(st.coll[k] || { k, region: c.region, card_no: c.card_no, qty: 0, price: null }), ...patch };
    st.coll[k] = rec; await DB.put('coll', rec); return rec;
  }
  /* scelta generica da elenco (riusa il foglio di CardTrader) */
  function pickFrom(title, text, items, label) {
    return new Promise(res => {
      $('#ctPick h2').textContent = title; $('#ctPickTxt').textContent = text;
      const fill = () => {
        const q = $('#ctPickFilter').value.trim().toLowerCase(), sel = $('#ctPickSel'); sel.innerHTML = '';
        items.forEach((it, i) => { const l = label(it); if (q && !l.toLowerCase().includes(q)) return; const o = document.createElement('option'); o.value = i; o.textContent = l; sel.appendChild(o); });
        if (sel.options.length) sel.selectedIndex = 0;
      };
      $('#ctPickFilter').value = ''; $('#ctPickFilter').oninput = fill; fill();
      $('#ctPick').classList.remove('hidden');
      $('#ctPickOk').onclick = () => { const v = $('#ctPickSel').value; if (v === '') { toast('Scegli una voce'); return; } $('#ctPick').classList.add('hidden'); res(items[+v]); };
      document.querySelector('#ctPick [data-close]').onclick = () => { $('#ctPick').classList.add('hidden'); res(null); };
    });
  }

  /* ================= COPIE: condizione, lingua, prezzo pagato ================= */
  const Copies = {
    render(c) {
      const box = $('#dCopies'), cps = copiesOf(c);
      if (!cps.length) { box.innerHTML = ''; return; }
      const val = valueOf(c), paid = paidOf(c);
      box.innerHTML = `<div class="statBox"><h3>Le tue copie</h3><div id="cpRows"></div>
        <div class="small">Valore stimato <b>${money(val)}</b>${paid ? ` · pagato ${money(paid)} · <span class="${val - paid >= 0 ? 'up' : 'down'}">${val - paid >= 0 ? '+' : ''}${(val - paid).toFixed(2)} ${curSym()}</span>` : ''}</div>
        <div class="muted small">M Mint · NM Near Mint · SP −15% · MP −30% · PL −50% · PO −70%</div></div>`;
      const rows = box.querySelector('#cpRows');
      cps.forEach((cp, i) => {
        const r = document.createElement('div'); r.className = 'copy';
        r.innerHTML = `<select data-f="cond">${Object.entries(COND_NAMES).map(([k, n]) => `<option value="${k}">${k}</option>`).join('')}</select>
          <select data-f="lang"><option value="en">EN</option><option value="it">IT</option><option value="jp">JP</option><option value="fr">FR</option><option value="de">DE</option><option value="es">ES</option><option value="pt">PT</option></select>
          <input data-f="paid" inputmode="decimal" placeholder="Pagato">
          <span class="x">${money(copyPrice(c, cp))}</span>`;
        r.querySelector('[data-f=cond]').value = cp.cond; r.querySelector('[data-f=lang]').value = cp.lang;
        r.querySelector('[data-f=paid]').value = cp.paid != null ? cp.paid : '';
        r.querySelectorAll('select,input').forEach(el => el.onchange = async () => {
          const arr = copiesOf(c), f = el.dataset.f;
          arr[i] = { ...arr[i], [f]: f === 'paid' ? (el.value.trim() ? parseFloat(el.value.replace(',', '.')) || 0 : null) : el.value };
          await saveRec(c, { copies: arr }); this.render(c); updateStats();
        });
        rows.appendChild(r);
      });
    },
  };

  /* ================= AVVISI PREZZO + NOTIFICHE ================= */
  const Alerts = {
    render(c) {
      const rec = st.coll[`${c.region}|${c.card_no}`] || {};
      $('#dAlertBox').classList.toggle('hidden', !rec.wish);
      $('#dAlert').value = rec.alert != null ? rec.alert : '';
    },
    async save() {
      const c = st.sel; if (!c) return;
      const t = $('#dAlert').value.trim().replace(',', '.'), v = t ? parseFloat(t) : null;
      if (t && isNaN(v)) { toast('Valore non valido'); return; }
      await saveRec(c, { alert: v, alertHit: null });
      toast(v ? `Ti avviso sotto ${money(v)}` : 'Avviso tolto');
      if (v && S.get('notif') !== '1') toast('Attiva le notifiche in ⋮ per ricevere l\'avviso', 3500);
    },
    async notify(title, body) {
      const LN = plug('LocalNotifications');
      if (!LN) { toast(`${title}: ${body}`, 5000); return; }
      try { await LN.schedule({ notifications: [{ id: Math.floor(Math.random() * 2e9), title, body, schedule: { at: new Date(Date.now() + 1000) } }] }); } catch (e) { toast(body, 5000); }
    },
    async enable(on) {
      S.set('notif', on ? '1' : '0');
      const LN = plug('LocalNotifications');
      if (on && LN) { try { const p = await LN.requestPermissions(); if (p.display !== 'granted') toast('Permesso notifiche negato'); } catch (e) { } }
      if (on) this.check(true);
    },
    async check(force) {
      if (S.get('notif') !== '1' || st.busy) return;
      const last = +S.get('notif_last', '0');
      if (!force && Date.now() - last < 6 * 3600e3) return;
      S.set('notif_last', String(Date.now()));
      const reg = st.region;
      // 1) nuovi set nella card list
      try {
        const { products } = await G(reg).products(reg);
        const old = new Set((await DB.all('sets', 'region', reg)).map(s => s.set_id));
        if (old.size) {
          const fresh = products.filter(p => !old.has(p.set_id));
          if (fresh.length) {
            await DB.putMany('sets', fresh.map(p => ({ ...p, k: `${reg}|${p.set_id}`, region: reg })));
            this.notify('Nuova card list Union Arena', fresh.map(p => `${p.code} ${p.name}`).join(', '));
            if (st.view === 'sets') renderSets();
          }
        }
      } catch (e) { }
      // 2) avvisi prezzo wishlist
      const watched = Object.values(st.coll).filter(r => r.region === reg && r.wish && r.alert);
      if (!watched.length) return;
      const cards = await DB.all('cards', 'region', reg);
      const sets = Object.fromEntries((await DB.all('sets', 'region', reg)).map(s => [s.set_id, s]));
      const need = new Set(watched.map(r => (cards.find(c => c.card_no === r.card_no) || {}).set_id).filter(Boolean));
      for (const sid of need) {
        const s = sets[sid]; if (!s) continue;
        try {
          if (G(reg).priceSource === 'source') { const cs = await G(reg).scanSet(reg, sid); await savePrices(reg, cs.filter(c => c.price).map(c => ({ k: `${reg}|${c.card_no}`, card_no: c.card_no, ...c.price }))); }
          else if (s.ct_exp && S.get('ct_token')) await priceJob(s, s.ct_exp, true);
        } catch (e) { }
      }
      const hits = [];
      for (const r of watched) {
        const c = cards.find(x => x.card_no === r.card_no); if (!c) continue;
        const p = auto(c); if (!p || p.price > r.alert) continue;
        if (r.alertHit && Date.now() - r.alertHit < 3 * 86400e3) continue;
        hits.push(`${c.name} ${money(p.price)}`); await saveRec(c, { alertHit: Date.now() });
      }
      if (hits.length) this.notify('Prezzo sceso!', hits.join(' · '));
    },
  };

  /* ================= RICERCA AVANZATA ================= */
  /* ---------- ricerca avanzata usata per aggiungere carte a un mazzo ---------- */
  const DeckMode = {
    deck: null,
    enter(deck) { this.deck = deck; showView('search'); this.bar(); },
    exit() { this.deck = null; this.bar(); },
    bar() {
      const b = $('#sDeckBar'); if (!b) return;
      b.classList.toggle('hidden', !this.deck);
      if (this.deck) {
        const n = Features.Decks.count(this.deck);
        b.innerHTML = `<div><b></b><div class="small muted">Il + aggiunge al mazzo · ${n} carte</div></div><button class="btn">Torna al mazzo</button>`;
        b.querySelector('b').textContent = `Aggiungi a «${this.deck.name}»`;
        b.querySelector('button').onclick = () => this.back();
        $('#back').classList.remove('hidden'); $('#title').textContent = 'Cerca carte';
      }
    },
    back() { const id = this.deck && this.deck.id; this.exit(); if (id) Features.Decks.open(id); },
    async add(card, el) {
      const D = Features.Decks, d = this.deck;
      if (D.cur !== d) D.cur = d;
      const ser = G(card.region).series(card);
      if (d.series !== '*' && ser !== d.series) { toast(`Questa carta non è della serie del mazzo (${d.seriesName})`); return; }
      const before = d.cards[card.base_no] || 0;
      await D.change(card, 1);
      const now = d.cards[card.base_no] || 0;
      if (now > before && el) { let b = el.querySelector('.q'); if (!b) { b = document.createElement('span'); b.className = 'q'; el.prepend(b); } b.textContent = now; el.classList.add('own'); toast(`+1 ${card.name} nel mazzo`); }
      this.bar();
    },
    wrap(c) {
      const el = cardEl(c);
      if (!this.deck) return el;
      const n = this.deck.cards[c.base_no] || 0;
      el.classList.toggle('own', !!n);
      const q = el.querySelector('.q'); if (q) q.remove();
      if (n) { const b = document.createElement('span'); b.className = 'q'; b.textContent = n; el.prepend(b); }
      el.onclick = async e => {
        if (e.target.classList.contains('plus')) { e.stopPropagation(); if (c.temp) { toast('Scansiona prima il set di questa carta'); return; } await this.add(c, el); return; }
        openDetail(c);
      };
      return el;
    },
  };

  /* ---------- ricerca Magic su tutto il database Scryfall ---------- */
  const MtSearch = {
    built: false, next: null, colors: new Set(),
    KEYS: [['flying', 'Volare'], ['trample', 'Travolgere'], ['haste', 'Rapidità'], ['vigilance', 'Cautela'], ['lifelink', 'Legame vitale'], ['deathtouch', 'Tocco letale'],
      ['first strike', 'Attacco improvviso'], ['double strike', 'Doppio attacco'], ['reach', 'Raggiungere'], ['menace', 'Minacciare'], ['defender', 'Difensore'], ['flash', 'Lampo'],
      ['hexproof', 'Anti-malocchio'], ['indestructible', 'Indistruttibile'], ['ward', 'Protezione (ward)'], ['protection', 'Protezione da'], ['prowess', 'Prodezza'], ['flashback', 'Flashback'],
      ['cycling', 'Ciclo'], ['kicker', 'Addizionale'], ['equip', 'Equipaggiare'], ['convoke', 'Convocare'], ['cascade', 'Cascata'], ['landfall', 'Approdo'], ['scry', 'Profetizzare'],
      ['mill', 'Macinare'], ['sacrifice', 'Sacrificare'], ['token', 'Pedine']],
    build() {
      if (this.built) return; this.built = true;
      $('#mKey').innerHTML = '<option value="">Parola chiave</option>' + this.KEYS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
      const C = [['w', '⚪ Bianco'], ['u', '🔵 Blu'], ['b', '⚫ Nero'], ['r', '🔴 Rosso'], ['g', '🟢 Verde'], ['c', '◇ Incolore']];
      const box = $('#mColors'); box.innerHTML = '';
      C.forEach(([k, l]) => { const b = document.createElement('span'); b.className = 'chip'; b.textContent = l; b.onclick = () => { this.colors.has(k) ? this.colors.delete(k) : this.colors.add(k); b.classList.toggle('on'); }; box.appendChild(b); });
      $('#mGo').onclick = () => this.go();
      $('#mReset').onclick = () => { document.querySelectorAll('#mtSearch input[type=text], #mtSearch input:not([type])').forEach(i => { i.value = ''; }); document.querySelectorAll('#mtSearch select').forEach(s => { s.selectedIndex = 0; }); this.colors.clear(); box.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); $('#sGrid').innerHTML = ''; $('#sSum').textContent = ''; $('#mMore').classList.add('hidden'); };
      $('#mMore').onclick = () => this.more();
      document.querySelectorAll('#mtSearch input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') this.go(); }));
    },
    query() {
      const v = id => $('#' + id).value.trim(), q = [];
      const name = v('mName');
      if (name) q.push(/[^\x00-\x7F]/.test(name) || !/^[a-z0-9 ,'\-]+$/i.test(name) ? `lang:any "${name.replace(/"/g, '')}"` : `(name:"${name.replace(/"/g, '')}" OR (lang:any "${name.replace(/"/g, '')}"))`);
      const txt = v('mText'); if (txt) q.push(`o:"${txt.replace(/"/g, '')}"`);
      const key = v('mKey'); if (key) q.push(['token', 'sacrifice', 'scry', 'mill', 'landfall'].includes(key) ? `o:${key.split(' ')[0]}` : `keyword:"${key}"`);
      const rar = v('mRar'); if (rar) q.push(`r:${rar}`);
      if (this.colors.size) { const cs = [...this.colors]; q.push(cs.includes('c') && cs.length === 1 ? 'c=c' : `c${$('#mColMode').value}${cs.filter(x => x !== 'c').join('')}`); }
      const ty = v('mType'); if (ty) q.push(`(t:${ty})`);
      const sub = v('mSub'); if (sub) sub.split(/\s+/).forEach(s => q.push(`t:${s}`));
      const mn = v('mMvMin'), mx = v('mMvMax');
      if (mn !== '') q.push(`mv>=${+mn}`); if (mx !== '') q.push(`mv<=${+mx}`);
      const cost = v('mCost'); if (cost) q.push(`m:${cost.replace(/\s+/g, '')}`);
      const set = v('mSet'); if (set) q.push(`e:${set.toLowerCase()}`);
      const num = v('mNum'); if (num) q.push(`cn:${num}`);
      const art = v('mArtist'); if (art) q.push(`a:"${art.replace(/"/g, '')}"`);
      const raw = v('mRaw'); if (raw) q.push(raw);
      return q.join(' ');
    },
    async go() {
      const q = this.query();
      if (!q) { toast('Imposta almeno un campo'); return; }
      const order = $('#mOrder').value, uniq = $('#mPrints').checked ? 'prints' : 'cards';
      const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(q + ' -is:digital')}&unique=${uniq}&order=${order}${order === 'eur' || order === 'released' ? '&dir=desc' : ''}&include_extras=false`;
      $('#sGrid').innerHTML = ''; $('#mMore').classList.add('hidden');
      $('#sSum').textContent = 'Cerco su Scryfall…';
      await this.page(url, true);
    },
    async more() { if (this.next) { $('#mMore').disabled = true; await this.page(this.next, false); $('#mMore').disabled = false; } },
    async page(url, first) {
      let j;
      try { j = await getJSON(url); }
      catch (e) { $('#sSum').textContent = /404|400/.test(e.message) ? 'Nessuna carta trovata con questi filtri.' : 'Errore: ' + e.message; return; }
      this.next = j.has_more ? j.next_page : null;
      if (first) this.total = j.total_cards || 0;
      const owned = new Map((await DB.all('cards', 'region', 'mt:en')).map(c => [`${c.set_id}|${c.k.split('|').pop()}`, c]));
      const g = $('#sGrid'), frag = document.createDocumentFragment();
      (j.data || []).forEach(c => {
        const iu = c.image_uris || ((c.card_faces || [])[0] || {}).image_uris || {};
        const local = owned.get(`${c.set}|${c.collector_number}`);
        const n = DeckMode.deck ? (local ? (DeckMode.deck.cards[local.base_no] || 0) : 0) : (local ? qty(local) : 0);
        const el = document.createElement('div');
        el.className = 'card' + (n ? ' own' : '');
        el.innerHTML = `<img loading="lazy" alt="">${n ? `<span class="q">${n}</span>` : ''}<button class="plus" aria-label="+1">+</button><div class="cap"></div>`;
        el.querySelector('img').src = iu.normal || iu.small || '';
        const pr = (c.prices || {}).eur;
        el.querySelector('.cap').textContent = `${c.set.toUpperCase()} ${c.collector_number} · ${c.printed_name || c.name}${pr ? ' · ' + pr + ' €' : ''}`;
        const resolve = async () => { status(`Scarico il set ${c.set_name}…`, 0.3); try { const r = await G('mt:en').resolveRemote(c, m => status(m, 0.5)); status(null); if (r) Features.cacheGen++; return r; } catch (e) { status(null); toast('Errore: ' + e.message); return null; } };
        el.onclick = async e => {
          const card = local || await resolve(); if (!card) return;
          if (e.target.classList.contains('plus') && DeckMode.deck) { await DeckMode.add(card, el); return; }
          if (e.target.classList.contains('plus')) { await setQty(card, qty(card) + 1); const q2 = qty(card); el.classList.add('own'); let b = el.querySelector('.q'); if (!b) { b = document.createElement('span'); b.className = 'q'; el.prepend(b); } b.textContent = q2; toast(`+1 ${card.name}`); return; }
          openDetail(card);
        };
        frag.appendChild(el);
      });
      g.appendChild(frag);
      const shown = g.children.length;
      $('#sSum').textContent = `${this.total} carte trovate${this.total > shown ? ` · mostrate ${shown}` : ''} · tocca per i dettagli, + per aggiungere`;
      $('#mMore').classList.toggle('hidden', !this.next);
    },
  };

  const Search = {
    sel: { 'color[]': new Set(), 'categories[]': new Set(), 'rare[]': new Set(), 'ap[]': new Set() },
    async opts() {
      let o = S.get('opts_' + st.region);
      if (!o) { try { await Scraper.products(st.region); o = S.get('opts_' + st.region); } catch (e) { } }
      return o ? JSON.parse(o) : null;
    },
    async build() {
      const ua = !!G().features.advSearch, mt = gameOf(st.region) === 'mt';
      document.querySelectorAll('#viewSearch > *').forEach(el => { if (!['sText', 'sGo', 'sReset', 'sSum', 'sGrid', 'mtSearch', 'mMore'].includes(el.id) && !el.querySelector('#sGo,#sOwn')) el.classList.toggle('hidden', !ua); });
      $('#mtSearch').classList.toggle('hidden', !mt);
      ['sText'].forEach(id => $('#' + id).classList.toggle('hidden', mt));
      document.querySelectorAll('#viewSearch > .row').forEach(r => { if (r.querySelector('#sGo,#sOwn')) r.classList.toggle('hidden', mt); });
      if (mt) { MtSearch.build(); return; }
      $('#mMore').classList.add('hidden');
      $('#sText').placeholder = ua ? 'Nome o testo dell\'effetto…' : `Cerca nei set di ${G().name} già scaricati…`;
      if (!ua) { this.builtFor = null; return; }
      const o = await this.opts();
      if (!o) { $('#sSum').textContent = 'Serve la connessione per caricare i filtri.'; return; }
      if (this.builtFor === st.region) return; this.builtFor = st.region;
      const chips = (id, name, vals, lab) => {
        const box = $('#' + id); box.innerHTML = '';
        vals.forEach(v => {
          const b = document.createElement('span'); b.className = 'chip' + (this.sel[name].has(v) ? ' on' : ''); b.textContent = lab ? lab(v) : v;
          b.onclick = () => { this.sel[name].has(v) ? this.sel[name].delete(v) : this.sel[name].add(v); b.classList.toggle('on'); };
          box.appendChild(b);
        });
      };
      const COLORS = { Red: '🔴 Rosso', Blue: '🔵 Blu', Yellow: '🟡 Giallo', Green: '🟢 Verde', Purple: '🟣 Viola' };
      chips('sColors', 'color[]', o.colors, v => COLORS[v] || v);
      chips('sTypes', 'categories[]', o.categories);
      chips('sRares', 'rare[]', o.rares);
      chips('sAp', 'ap[]', o.ap);
      const fillSel = (id, first, arr) => { $('#' + id).innerHTML = `<option value="">${first}</option>` + arr.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); };
      fillSel('sTitle', 'Tutte le serie', o.titles);
      fillSel('sKey', 'Effetto chiave', o.keyeffect);
      fillSel('sTrig', 'Trigger', o.trigger);
      fillSel('sAttr', 'Affinità (tutte)', o.attribute);
    },
    reset() {
      Object.values(this.sel).forEach(s => s.clear()); this.builtFor = null;
      ['sText', 'sEmin', 'sEmax', 'sBmin', 'sBmax'].forEach(id => { $('#' + id).value = ''; });
      $('#sGrid').innerHTML = ''; $('#sSum').textContent = ''; this.build();
    },
    async goLocal() {
      const q = $('#sText').value.trim().toLowerCase();
      if (!q) { toast('Scrivi cosa cercare'); return; }
      const sets = await DB.all('sets', 'region', st.region);
      const ord = Object.fromEntries(sets.map(s => [s.set_id, s.ord]));
      let list = (await DB.all('cards', 'region', st.region)).filter(c => c.name.toLowerCase().includes(q) || normCode(c.code).toLowerCase().includes(q) ||
        ((c.details || []).some(([k, v]) => String(v).toLowerCase().includes(q))));
      const own = $('#sOwn').value;
      if (own === 'own') list = list.filter(qty); else if (own === 'miss') list = list.filter(c => !qty(c));
      list.sort((a, b) => (ord[a.set_id] - ord[b.set_id]) || a.skey.localeCompare(b.skey));
      $('#sSum').textContent = `${list.length} carte${list.length > 300 ? ' (mostro le prime 300)' : ''} · cerca solo nei set già scaricati`;
      const g = $('#sGrid'); g.innerHTML = ''; const frag = document.createDocumentFragment();
      list.slice(0, 300).forEach(c => frag.appendChild(DeckMode.wrap(c))); g.appendChild(frag);
    },
    async go() {
      if (!G().features.advSearch) return this.goLocal();
      const p = { freewords: $('#sText').value.trim(), selectTitle: $('#sTitle').value, keyeffect: $('#sKey').value, triggerEffectType: $('#sTrig').value, attribute: $('#sAttr').value };
      if ($('#sNameOnly').checked) p.cardnameFlag = 'on';
      const n = id => $('#' + id).value.trim();
      if (n('sEmin') || n('sEmax')) { p.needEnergy_min = n('sEmin') || '0'; p.needEnergy_max = n('sEmax') || '15'; }
      if (n('sBmin') || n('sBmax')) { p.bp_min = n('sBmin') || '0'; p.bp_max = n('sBmax') || '10000'; }
      Object.entries(this.sel).forEach(([k, s]) => { if (s.size) p[k] = [...s]; });
      if (Object.values(p).every(v => !v || (Array.isArray(v) && !v.length))) { toast('Imposta almeno un filtro'); return; }
      $('#sSum').textContent = 'Cerco sul sito ufficiale…'; $('#sGrid').innerHTML = '';
      try {
        const res = await Scraper.search(st.region, p);
        const db = new Map((await DB.all('cards', 'region', st.region)).map(c => [c.card_no, c]));
        const seen = new Set(); let list = [];
        res.forEach(r => {
          if (seen.has(r.card_no)) return; seen.add(r.card_no);
          const [base, v] = splitVariant(r.card_no);
          list.push(db.get(r.card_no) || { temp: true, k: '', region: st.region, card_no: r.card_no, base_no: base, variant: v, name: r.name, img: r.img, rarity: v ? '★'.repeat(v) : '', skey: sortKey(r.card_no) });
        });
        const own = $('#sOwn').value;
        if (own === 'own') list = list.filter(qty); else if (own === 'miss') list = list.filter(c => !qty(c));
        const notInDb = list.filter(c => c.temp).length;
        $('#sSum').innerHTML = `${list.length} carte${list.length > 300 ? ' (mostro le prime 300)' : ''}${notInDb ? ` · ${notInDb} di set non ancora scansionati` : ''}`;
        const g = $('#sGrid'), frag = document.createDocumentFragment();
        list.slice(0, 300).forEach(c => frag.appendChild(DeckMode.wrap(c)));
        g.appendChild(frag);
        st.searchShown = list;
      } catch (e) { $('#sSum').textContent = 'Errore: ' + e.message; }
    },
  };

  /* ================= PROSSIME USCITE ================= */
  const Releases = {
    parseDate(t) {
      t = t.replace(/Release Date|発売日|発売予定日|予定/g, '').trim();
      let m = t.match(/(\d{4})[.\/年-](\d{1,2})[.\/月-](\d{1,2})/);
      if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
      const d = Date.parse(t.replace(/(\d+)(st|nd|rd|th)/, '$1'));
      return isNaN(d) ? null : new Date(d);
    },
    async load(force) {
      const reg = st.region, key = 'rel_' + reg, cached = S.get(key);
      if (cached && !force) { const c = JSON.parse(cached); if (Date.now() - c.at < 12 * 3600e3) return c.items; }
      if (G().releases) { const items = await G().releases(reg); S.set(key, JSON.stringify({ at: Date.now(), items })); return items; }
      const doc = Scraper.parse(await Scraper.get(`/${reg}/products/`));
      const txt = el => { if (!el) return ''; let s = ''; const w = n => n.childNodes.forEach(x => { if (x.nodeType === 3) s += x.textContent; else if (x.nodeName === 'BR') s += ' '; else w(x); }); w(el); return s.replace(/\s+/g, ' ').trim(); };
      const items = [...doc.querySelectorAll('li.productsDetail')].map(li => {
        const a = li.querySelector('a'), img = li.querySelector('img'), t = li.querySelector('.productsTit'), d = li.querySelector('.productsDate'), pr = li.querySelector('.productsPrice');
        const fix = u => { u = u || ''; if (u.startsWith('http')) return u; if (u.startsWith('/')) return BASE + u; return `${BASE}/${reg}/` + u.replace(/^\.\.\//, '').replace(/^\.\//, 'products/'); };
        const date = d ? this.parseDate(d.textContent.replace(/\s+/g, ' ')) : null;
        return { title: txt(t), date: date ? date.getTime() : null, dateTxt: d ? d.textContent.replace(/\s+/g, ' ').replace(/Release Date|発売日/g, '').trim() : '',
          price: pr ? pr.textContent.replace(/\s+/g, ' ').replace(/MSRP|希望小売価格/g, '').trim() : '', img: fix(img && img.getAttribute('src')), url: fix(a && a.getAttribute('href')), tags: li.getAttribute('data-tags') || '' };
      }).filter(x => x.title);
      S.set(key, JSON.stringify({ at: Date.now(), items }));
      return items;
    },
    async render() {
      $('#relSum').textContent = 'Carico dal sito ufficiale…'; $('#relList').innerHTML = '';
      try {
        const items = await this.load();
        const t0 = new Date(); t0.setHours(0, 0, 0, 0);
        const up = items.filter(x => x.date && x.date >= t0.getTime()).sort((a, b) => a.date - b.date);
        const recent = items.filter(x => x.date && x.date < t0.getTime() && x.date > t0.getTime() - (G().recentDays || 60) * 86400e3).sort((a, b) => b.date - a.date);
        $('#relSum').textContent = up.length ? `${up.length} in arrivo · ${G().name}` : `Nessuna uscita annunciata nella fonte dati di ${G().name}: sotto le più recenti.`;
        const ul = $('#relList');
        const add = (x, label) => {
          const li = document.createElement('li'); li.className = 'rel';
          const days = Math.round((x.date - t0.getTime()) / 86400e3);
          li.innerHTML = `<img alt="" class="${x.icon ? 'icon' : ''}" style="aspect-ratio:auto;object-fit:contain"><div class="t"><div>${esc(x.title)}</div><div class="s"><b>${esc(x.dateTxt)}</b>${label ? '' : (days <= 0 ? ' · <span class="up">oggi</span>' : days === 1 ? ' · domani' : ` · tra ${days} giorni`)}${x.price ? ' · ' + esc(x.price) : ''}</div>${x.note ? `<div class="s">${esc(x.note)}</div>` : ''}</div>`;
          if (x.img) li.querySelector('img').src = x.img; else li.querySelector('img').style.visibility = 'hidden';
          li.onclick = () => { const B = plug('Browser'); B ? B.open({ url: x.url }) : window.open(x.url, '_blank'); };
          ul.appendChild(li);
        };
        up.forEach(x => add(x));
        if (recent.length) { const h = document.createElement('h3'); h.className = 'sub'; h.textContent = 'Usciti di recente'; ul.appendChild(h); recent.forEach(x => add(x, true)); }
        if (!up.length && !recent.length) ul.innerHTML = '<p class="muted">Nessuna data trovata.</p>';
      } catch (e) { $('#relSum').textContent = 'Errore: ' + e.message; }
    },
  };

  /* ================= APERTURE BUSTE ================= */
  const Packs = {
    cur: null, active: null,
    async list() {
      const packs = (await DB.all('packs')).filter(p => p.region === st.region).sort((a, b) => b.date - a.date);
      const cards = new Map((await DB.all('cards', 'region', st.region)).map(c => [c.card_no, c]));
      const sets = Object.fromEntries((await DB.all('sets', 'region', st.region)).map(s => [s.set_id, s]));
      let spent = 0, value = 0, n = 0, alts = 0, packsN = 0;
      const ul = $('#packList'); ul.innerHTML = '';
      packs.forEach(p => {
        const cs = p.cards.map(no => cards.get(no)).filter(Boolean);
        const v = cs.reduce((a, c) => a + (priceOf(c) || 0), 0);
        spent += p.cost || 0; value += v; n += cs.length; alts += cs.filter(c => c.variant).length; packsN += p.packs || 0;
        const s = sets[p.set_id];
        const roi = p.cost ? (v - p.cost) : null;
        const li = document.createElement('li');
        li.innerHTML = `<img alt=""><div class="t"><div>${esc(s ? s.code + ' ' + s.name : p.set_id)}</div><div class="s">${new Date(p.date).toLocaleDateString('it-IT')} · ${p.packs} buste · ${cs.length} carte</div></div>
          <div class="p">${money(v)}${roi != null ? `<br><span class="${roi >= 0 ? 'up' : 'down'}">${roi >= 0 ? '+' : ''}${roi.toFixed(2)}</span>` : ''}</div>`;
        const top = cs.slice().sort((a, b) => (priceOf(b) || 0) - (priceOf(a) || 0))[0];
        if (top) li.querySelector('img').src = imgUrl(top.img);
        li.onclick = () => this.open(p.id);
        ul.appendChild(li);
      });
      if (!packs.length) ul.innerHTML = '<p class="muted">Registra cosa trovi nelle buste: saprai se ti conviene aprirle o comprare le singole.</p>';
      $('#packTot').innerHTML = packs.length ? `<div class="statBox"><div class="small muted">Totale ${packsN} buste</div>
        <div>Speso <b>${money(spent)}</b> · Valore carte <b>${money(value)}</b> · <span class="${value - spent >= 0 ? 'up' : 'down'}">${value - spent >= 0 ? '+' : ''}${(value - spent).toFixed(2)} ${curSym()}</span></div>
        <div class="small">Alt-art trovate: ${alts} su ${n} carte (${n ? (alts / n * 100).toFixed(1) : 0}%)${packsN ? ` · 1 ogni ${alts ? (packsN / alts).toFixed(1) : '—'} buste` : ''}</div></div>` : '';
    },
    async newPack() {
      const sets = (await DB.all('sets', 'region', st.region)).filter(s => s.scanned && G().packSet(s)).sort((a, b) => a.ord - b.ord);
      if (!sets.length) { toast('Scansiona prima il set delle buste'); return; }
      $('#pnSet').innerHTML = sets.map(s => `<option value="${esc(s.set_id)}">${esc(s.code + ' ' + s.name)}</option>`).join('');
      if (st.set && sets.find(s => s.set_id === st.set)) $('#pnSet').value = st.set;
      $('#pnPacks').value = '1'; $('#pnCost').value = '';
      $('#packNew').classList.remove('hidden');
      $('#pnOk').onclick = async () => {
        const p = { id: 'p' + Date.now(), region: st.region, set_id: $('#pnSet').value, packs: Math.max(1, parseInt($('#pnPacks').value) || 1),
          cost: parseFloat(($('#pnCost').value || '').replace(',', '.')) || 0, addColl: $('#pnColl').checked, cards: [], date: Date.now() };
        await DB.put('packs', p); $('#packNew').classList.add('hidden'); this.open(p.id);
      };
    },
    async open(id) {
      this.cur = await DB.get('packs', id); if (!this.cur) return;
      showView('pack'); $('#packSearch').value = '';
      const s = await DB.get('sets', `${st.region}|${this.cur.set_id}`);
      $('#title').textContent = s ? `Busta ${s.code}` : 'Apertura';
      this.setCards = (await DB.all('cards', 'rs', [st.region, this.cur.set_id])).sort((a, b) => a.skey.localeCompare(b.skey));
      this.render();
    },
    render() {
      const p = this.cur, map = new Map(this.setCards.map(c => [c.card_no, c]));
      const cs = p.cards.map(no => map.get(no)).filter(Boolean);
      const v = cs.reduce((a, c) => a + (priceOf(c) || 0), 0);
      $('#packHead').innerHTML = `<div class="statBox"><div>${p.packs} buste · speso <b>${money(p.cost)}</b> · valore <b>${money(v)}</b>
        ${p.cost ? `<span class="${v - p.cost >= 0 ? 'up' : 'down'}">${v - p.cost >= 0 ? '+' : ''}${money(v - p.cost)}</span>` : ''}</div>
        <div class="small">${cs.length} carte · ${cs.filter(c => c.variant).length} alt-art${p.addColl ? ' · aggiunte anche alla collezione' : ''}</div></div>`;
      const ul = $('#packCards'); ul.innerHTML = '';
      cs.forEach((c, i) => {
        const li = row(c, `${money(priceOf(c))}<br><span class="muted small">tocca ✕</span>`);
        li.onclick = async () => { if (!confirm(`Togliere ${c.name} da questa apertura?`)) return; p.cards.splice(i, 1); await DB.put('packs', p); if (p.addColl) await setQty(c, qty(c) - 1); this.render(); };
        ul.appendChild(li);
      });
      const q = $('#packSearch').value.trim().toLowerCase();
      const g = $('#packPick'); g.innerHTML = '';
      if (q) this.setCards.filter(c => c.name.toLowerCase().includes(q) || numOf(c).toLowerCase().includes(q)).slice(0, 30).forEach(c => {
        const d = document.createElement('div'); d.className = 'card own';
        d.innerHTML = `<img alt="">${c.variant ? `<span class="star">${'★'.repeat(c.variant)}</span>` : ''}<div class="cap"></div>`;
        d.querySelector('img').src = imgUrl(c.img); d.querySelector('.cap').textContent = `${numOf(c)} ${c.rarity} · ${c.name}`;
        d.onclick = () => this.add(c, true);
        g.appendChild(d);
      });
    },
    async add(c, fromPicker) {
      const p = this.cur || (this.active && await DB.get('packs', this.active)); if (!p) return;
      p.cards.push(c.card_no); await DB.put('packs', p);
      if (fromPicker && p.addColl) await setQty(c, qty(c) + 1);
      if (this.cur && this.cur.id === p.id) { this.cur = p; if (fromPicker) { $('#packSearch').value = ''; this.render(); } }
      if (fromPicker) toast(`+ ${c.name} (${c.rarity})`);
    },
    async remove() {
      if (!confirm('Eliminare questa apertura? (le carte restano in collezione)')) return;
      await DB.del('packs', this.cur.id); this.cur = null; showView('packs');
    },
  };

  /* ================= TRADUZIONE JP -> EN ================= */
  const Trans = {
    async link() {
      if (st.region !== 'jp' || !st.set) return;
      const jpSet = await DB.get('sets', `jp|${st.set}`);
      let naSets = await DB.all('sets', 'region', 'na');
      if (!naSets.length) {
        status('Carico l\'elenco dei set inglesi…', 0.2);
        const { products } = await Scraper.products('na');
        await DB.putMany('sets', products.map(p => ({ ...p, k: `na|${p.set_id}`, region: 'na' })));
        naSets = await DB.all('sets', 'region', 'na'); status(null);
      }
      // candidato automatico: stessa espansione CardTrader già abbinata
      let target = null;
      if (jpSet.en_set) target = naSets.find(s => s.set_id === jpSet.en_set);
      if (!target && jpSet.ct_exp) {
        try { const exps = await CT.expansions(); const e = exps.find(x => x.id === jpSet.ct_exp); if (e) target = naSets.find(s => norm(s.code) === norm(e.code)); } catch (e) { }
      }
      if (!target) {
        target = await pickFrom('Set inglese corrispondente', `Quale set NA corrisponde a ${jpSet.code} ${jpSet.name}? (cerca il nome in inglese)`,
          naSets.sort((a, b) => a.ord - b.ord), s => `${s.code} ${s.name}`);
        if (!target) return;
      }
      await busy(async () => {
        if (!target.scanned) {
          status(`Scarico le carte di ${target.code}…`, 0.3);
          const cards = await Scraper.scanSet('na', target.set_id, await rares('na'), f => status(`Scarico le carte di ${target.code}…`, 0.3 + f * 0.6));
          await DB.replaceSetCards('na', target.set_id, cards);
          target.scanned = Date.now(); await DB.put('sets', target);
        }
        const na = await DB.all('cards', 'rs', ['na', target.set_id]);
        const byKey = new Map(na.map(c => [seriesKey(c) + '|' + c.variant, c]));
        const jp = await DB.all('cards', 'rs', ['jp', st.set]);
        let n = 0;
        jp.forEach(c => { const e = byKey.get(seriesKey(c) + '|' + c.variant) || byKey.get(seriesKey(c) + '|0'); if (e) { c.en_name = e.name; c.en_no = e.card_no; n++; } });
        if (!n) throw new Error('Nessuna corrispondenza: il set inglese scelto non sembra quello giusto');
        await DB.putMany('cards', jp);
        jpSet.en_set = target.set_id; await DB.put('sets', jpSet);
        status(`Traduzioni: ${n}/${jp.length} carte`, 1);
        await openSet(st.set, true);
      });
    },
    async detail(c) {
      const box = $('#dTrans');
      if (c.region !== 'jp' || !c.en_no) { box.innerHTML = ''; return; }
      const show = d => {
        const pick = k => (d.find(([x]) => x.toLowerCase().startsWith(k)) || [])[1];
        const eff = pick('effect'), trg = pick('trigger');
        box.innerHTML = `<div class="trans"><b>${esc(c.en_name)}</b> <span class="muted">(${esc(c.en_no)})</span>${eff ? `\n\n<b>Effect</b>\n${esc(eff)}` : ''}${trg ? `\n\n<b>Trigger</b>\n${esc(trg)}` : ''}</div>`;
      };
      if (c.en_details) { show(c.en_details); return; }
      box.innerHTML = `<div class="trans"><b>${esc(c.en_name)}</b> <span class="muted">carico testo inglese…</span></div>`;
      try { const d = await Scraper.details('na', c.en_no); c.en_details = d; await DB.put('cards', c); if (st.sel === c) show(d); } catch (e) { }
    },
  };

  /* ================= ANALISI MAZZO + MANO DI PROVA ================= */
  const DeckAna = {
    async ensureDetails(list) {
      const miss = list.filter(c => !c.details);
      for (let i = 0; i < miss.length; i++) {
        status(`Carico dettagli carte ${i + 1}/${miss.length}…`, i / miss.length);
        try { miss[i].details = await Scraper.details(miss[i].region, miss[i].card_no); await DB.put('cards', miss[i]); } catch (e) { }
      }
      if (miss.length) status('Dettagli caricati', 1);
    },
    parse(c) {
      const need = detailVal(c, 'required'), m = need.match(/\[([A-Za-z]+?)(\d+|-)?\]/);
      return { color: m ? m[1] : 'Nessuno', energy: m && m[2] && m[2] !== '-' ? +m[2] : 0, type: detailVal(c, 'card type') || '—', ap: +detailVal(c, 'ap cost') || 0, trigger: !!detailVal(c, 'trigger') };
    },
    async deckCards() {
      const d = F().Decks.cur; if (!d) return [];
      const all = await DB.all('cards', 'region', d.region);
      return Object.entries(d.cards).map(([b, n]) => ({ c: all.find(x => x.base_no === b && !x.variant), n })).filter(x => x.c);
    },
    async showGeneric() {
      const items = await this.deckCards(); if (!items.length) { toast('Mazzo vuoto'); return; }
      const types = {}, rar = {}; let tot = 0;
      items.forEach(({ c, n }) => {
        const d = c.details || [];
        const t = (d.find(([k]) => /^(Tipo carta|Categoria|Tipo)$/.test(k)) || [, '—'])[1].split(/[—\-]/)[0].trim();
        types[t] = (types[t] || 0) + n; rar[c.rarity] = (rar[c.rarity] || 0) + n; tot += n;
      });
      const bars = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="b"><span class="l">${esc(k)}</span><span class="bar"><div style="width:${v / tot * 100}%"></div></span><span class="v">${v}</span></div>`).join('');
      $('#deckAnaBox').innerHTML = `<div class="statBox"><h3>Tipi</h3><div class="bars">${bars(types)}</div><h3 style="margin-top:12px">Rarità</h3><div class="bars">${bars(rar)}</div></div>`;
    },
    async show() {
      if (gameOf(st.region) !== 'ua') return this.showGeneric();
      const items = await this.deckCards();
      if (!items.length) { toast('Mazzo vuoto'); return; }
      await this.ensureDetails(items.map(x => x.c));
      const curve = {}, colors = {}, types = {}; let trig = 0, tot = 0;
      items.forEach(({ c, n }) => { const p = this.parse(c); const e = Math.min(p.energy, 7); curve[e] = (curve[e] || 0) + n; colors[p.color] = (colors[p.color] || 0) + n; types[p.type] = (types[p.type] || 0) + n; if (p.trigger) trig += n; tot += n; });
      const mx = Math.max(1, ...Object.values(curve));
      const COL = { Red: '#e55', Blue: '#59f', Yellow: '#ec3', Green: '#5c6', Purple: '#a6e' };
      const bars = (obj, colorMap) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="b"><span class="l">${esc(k)}</span><span class="bar"><div style="width:${v / tot * 100}%;${colorMap && colorMap[k] ? 'background:' + colorMap[k] : ''}"></div></span><span class="v">${v}</span></div>`).join('');
      $('#deckAnaBox').innerHTML = `<div class="statBox"><h3>Curva energia richiesta</h3>
        <div class="curve">${[0, 1, 2, 3, 4, 5, 6, 7].map(e => `<div style="height:${(curve[e] || 0) / mx * 100}%"><span>${curve[e] || ''}</span></div>`).join('')}</div>
        <div class="curveL">${[0, 1, 2, 3, 4, 5, 6, '7+'].map(e => `<span>${e}</span>`).join('')}</div>
        <h3 style="margin-top:12px">Colori</h3><div class="bars">${bars(colors, COL)}</div>
        <h3 style="margin-top:12px">Tipi</h3><div class="bars">${bars(types)}</div>
        <div class="small" style="margin-top:8px">Carte con Trigger: <b>${trig}</b>/${tot} (${(trig / tot * 100).toFixed(0)}%)</div></div>`;
    },
    deck: [], hand: [],
    async hand0() {
      const items = await this.deckCards();
      if (!items.length) { toast('Mazzo vuoto'); return; }
      this.deck = []; items.forEach(({ c, n }) => { for (let i = 0; i < n; i++) this.deck.push(c); });
      for (let i = this.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; }
      this.hand = this.deck.splice(0, 7); this.renderHand();
      $('#handSheet').classList.remove('hidden');
    },
    draw() { if (!this.deck.length) { toast('Mazzo finito'); return; } this.hand.push(this.deck.shift()); this.renderHand(); },
    renderHand() {
      $('#handInfo').textContent = `${this.hand.length} in mano · ${this.deck.length} nel mazzo`;
      const g = $('#handGrid'); g.innerHTML = '';
      this.hand.forEach(c => { const d = document.createElement('div'); d.className = 'card own'; d.innerHTML = '<img alt=""><div class="cap"></div>'; d.querySelector('img').src = imgUrl(c.img); d.querySelector('.cap').textContent = c.name; g.appendChild(d); });
    },
  };

  /* ================= MODALITÀ FIERA ================= */
  async function renderFair(L) {
    const cards = await (async () => { const sets = await DB.all('sets', 'region', st.region); const ord = Object.fromEntries(sets.map(s => [s.set_id, s.ord])); L._sets = sets; return (await DB.all('cards', 'region', st.region)).sort((a, b) => (ord[a.set_id] - ord[b.set_id]) || a.skey.localeCompare(b.skey)); })();
    const chosen = new Set(JSON.parse(S.get('fair_sets', '[]')));
    const opts = $('#listOpts'); opts.innerHTML = '<div class="lbl">Cerco anche le mancanti di questi set:</div>';
    const box = document.createElement('div'); box.className = 'chips sel';
    L._sets.filter(s => s.scanned).sort((a, b) => a.ord - b.ord).forEach(s => {
      const b = document.createElement('span'); b.className = 'chip' + (chosen.has(s.set_id) ? ' on' : ''); b.textContent = s.code || s.name;
      b.onclick = () => { chosen.has(s.set_id) ? chosen.delete(s.set_id) : chosen.add(s.set_id); S.set('fair_sets', JSON.stringify([...chosen])); renderFair(L); };
      box.appendChild(b);
    });
    opts.appendChild(box);
    const thr = +S.get('dup_thr', '4');
    const want = cards.filter(c => !qty(c) && (wished(c) || (chosen.has(c.set_id) && !c.variant)));
    const seen = new Set(), wantU = want.filter(c => !seen.has(c.card_no) && seen.add(c.card_no));
    const have = cards.filter(c => qty(c) > thr);
    const ul = $('#listRows'); ul.innerHTML = ''; ul.classList.add('fair');
    const head = t => { const h = document.createElement('div'); h.className = 'fairH'; h.textContent = t; ul.appendChild(h); };
    let wv = 0, hv = 0;
    head(`🔍 CERCO (${wantU.length})`);
    wantU.forEach(c => { const p = priceOf(c); if (p) wv += p; ul.appendChild(row(c, money(p), `${c.card_no} · ${c.rarity}${wished(c) ? ' · ♥' : ''}`)); });
    head(`🤝 OFFRO (${have.reduce((a, c) => a + qty(c) - thr, 0)} copie)`);
    have.forEach(c => { const p = priceOf(c), x = qty(c) - thr; if (p) hv += p * x; ul.appendChild(row(c, `${x}× ${money(p)}`, `${c.card_no} · ${c.rarity}`)); });
    $('#listSum').innerHTML = `Cerco ~<b>${money(wv)}</b> · Offro ~<b>${money(hv)}</b> <span class="muted">(funziona anche offline)</span>`;
    L.text = `UA Binder — Fiera\n\nCERCO:\n` + wantU.map(c => `${c.card_no} ${c.name} (${c.rarity})`).join('\n') +
      `\n\nOFFRO:\n` + have.map(c => `${qty(c) - thr}x ${c.card_no} ${c.name} (${c.rarity})${priceOf(c) ? ' ~' + money(priceOf(c)) : ''}`).join('\n');
  }

  /* ================= hook ================= */
  window.Features2 = {
    Copies, Alerts, Search, DeckMode, Releases, Packs, Trans, DeckAna, renderFair,
    async init() {
      $('#dAlertSave').onclick = () => Alerts.save();
      $('#notifOn').checked = S.get('notif') === '1';
      $('#notifOn').onchange = () => Alerts.enable($('#notifOn').checked);
      $('#sGo').onclick = () => Search.go(); $('#sReset').onclick = () => Search.reset();
      $('#sText').onkeydown = e => { if (e.key === 'Enter') Search.go(); };
      $('#btnReleases').onclick = () => showView('releases');
      $('#btnPacks').onclick = () => showView('packs');
      $('#packNewBtn').onclick = () => Packs.newPack();
      $('#packSearch').oninput = () => Packs.render();
      $('#packDel').onclick = () => Packs.remove();
      $('#packScan').onclick = () => { Packs.active = Packs.cur.id; showView('scan'); toast('Le carte scansionate vanno anche in questa apertura'); };
      $('#transBtn').onclick = () => Trans.link();
      $('#deckAna').onclick = () => DeckAna.show();
      $('#deckHand').onclick = () => DeckAna.hand0();
      $('#handNew').onclick = () => DeckAna.hand0(); $('#handDraw').onclick = () => DeckAna.draw();
      const App = plug('App');
      if (App) App.addListener('resume', () => Alerts.check());
      setTimeout(() => Alerts.check(), 4000);
    },
    onView(v, prev) {
      if (v === 'search') DeckMode.bar();
      else if (prev === 'search' && DeckMode.deck && v !== 'deck') DeckMode.exit();
      if (v === 'sets') $('#btnReleases').classList.remove('hidden');
      if (v === 'search') Search.build();
      if (v === 'releases') Releases.render();
      if (v === 'packs') Packs.list();
      if (v === 'deck') $('#deckAnaBox').innerHTML = '';
      if (v === 'scan') {
        const msg = $('#camMsg');
        if (Packs.active) msg.textContent = 'Modalità busta: le carte vanno anche nell\'apertura';
      }
      if (prev === 'scan' && v !== 'scan' && v !== 'pack') Packs.active = null;
      if (v !== 'lists') $('#listRows').classList.remove('fair');
    },
    onFilter() { $('#transBtn').classList.toggle('hidden', !(st.region === 'jp' && st.set)); },
    onQty(c) { if (st.sel && st.sel.card_no === c.card_no) Copies.render(c); },
    onDetail(c) { Copies.render(c); Alerts.render(c); Trans.detail(c); },
    async onScanAdd(c) { if (Packs.active) { await Packs.add(c, false); } },
  };
})();
