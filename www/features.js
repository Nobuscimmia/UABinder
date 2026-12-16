/* UA Binder — funzioni extra: scanner, liste, storico/statistiche, mazzi, raccoglitore */
'use strict';
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const money = (v, cur) => v == null ? '—' : `${v.toFixed(2)} ${(cur || curSym()).replace(/^EUR.*/, '€').replace(/^USD.*/, '$')}`;
  const isAP = c => G(c.region).features.apCards && /^AP\d+$/i.test(c.base_no.split('-').pop());
  const seriesOf = c => G(c.region).series(c);
  const numOf = c => G(c.region).num(c);
  const curOf = c => { const a = auto(c); return manual(c) != null ? curSym(c.region) : (a ? a.currency : curSym(c.region)); };
  const vibrate = ms => { try { const H = plug('Haptics'); if (H) H.vibrate({ duration: ms }); else navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };

  async function regionCards() {
    if (F.cache && F.cache.region === st.region && F.cache.n === F.cacheGen) return F.cache.cards;
    const sets = await DB.all('sets', 'region', st.region);
    const ord = Object.fromEntries(sets.map(s => [s.set_id, s.ord]));
    const setName = Object.fromEntries(sets.map(s => [s.set_id, s]));
    const cards = (await DB.all('cards', 'region', st.region))
      .sort((a, b) => (ord[a.set_id] - ord[b.set_id]) || a.skey.localeCompare(b.skey));
    F.cache = { region: st.region, n: F.cacheGen, cards, sets: setName };
    return cards;
  }
  function invalidate() { F.cacheGen = (F.cacheGen || 0) + 1; }

  function row(c, right, sub) {
    const li = document.createElement('li');
    li.innerHTML = `<img loading="lazy" alt=""><div class="t"><div>${esc(c.name || c.card_no)}</div><div class="s">${esc(sub ?? `${c.card_no} · ${c.rarity}`)}</div></div><div class="p">${right || ''}</div>`;
    li.querySelector('img').src = imgUrl(c.img);
    li.onclick = () => openDetail(c);
    return li;
  }
  async function shareText(title, text) {
    const SH = plug('Share');
    try {
      if (SH) { await SH.share({ title, text }); return; }
      if (navigator.share) { await navigator.share({ title, text }); return; }
      await navigator.clipboard.writeText(text); toast('Copiato negli appunti');
    } catch (e) { /* annullato */ }
  }

  /* ================= SCANNER ================= */
  const Scan = {
    stream: null, timer: null, busy: false, ignoreCode: '', paused: false, miss: 0, log: [],
    auto: () => $('#scanAuto').checked,
    TR: () => plug('TextRecognition'),
    async start() {
      if (this.stream) return this.stop();
      if (!this.TR()) { $('#camMsg').textContent = 'Il riconoscimento testo funziona solo nell\'app Android. Usa il campo codice.'; }
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        const v = $('#camVideo'); v.srcObject = this.stream; await v.play();
        $('#camStart').textContent = 'Ferma scanner';
        try { const tr = this.stream.getVideoTracks()[0]; const cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.focusMode && cap.focusMode.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { }
        $('#camMsg').textContent = 'Cerco il codice…';
        this.timer = setInterval(() => this.tick(), 900);
      } catch (e) {
        $('#camMsg').textContent = 'Fotocamera non disponibile: ' + e.message + '. Usa «Foto».';
      }
    },
    stop() {
      clearInterval(this.timer); this.timer = null;
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      this.stream = null; $('#camVideo').srcObject = null; this.paused = false; this.ignoreCode = '';
      $('#camStart').textContent = 'Avvia scanner';
    },
    async ocrDataUrl(dataUrl) {
      const TR = this.TR(), FS = plug('Filesystem');
      if (!TR || !FS) return '';
      const name = 'scan_' + (this._n = ((this._n || 0) + 1) % 4) + '.jpg';
      const w = await FS.writeFile({ path: name, data: dataUrl.split(',')[1], directory: 'CACHE' });
      const r = await TR.processImage({ path: w.uri });
      return (r && r.text) || '';
    },
    frame(full) {
      const v = $('#camVideo'); if (!v.videoWidth) return null;
      const c = document.createElement('canvas');
      // ritaglio della zona del riquadro (in basso) per leggere meglio il codice; full = tutta l'immagine
      const vw = v.videoWidth, vh = v.videoHeight;
      const box = $('#camBox').getBoundingClientRect();
      const scale = Math.max(box.width / vw, box.height / vh);
      const dx = (vw * scale - box.width) / 2, dy = (vh * scale - box.height) / 2;
      const fr = $('#camFrame').getBoundingClientRect();
      let sx = (fr.left - box.left + dx) / scale, sy = (fr.top - box.top + dy) / scale, sw = fr.width / scale, sh = fr.height / scale;
      if (full) { sx = 0; sy = 0; sw = vw; sh = vh; }
      c.width = Math.round(sw); c.height = Math.round(sh);
      c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.9);
    },
    async tick() {
      if (this.busy || this.paused || !this.stream || !$('#scanPick').classList.contains('hidden')) return;
      this.busy = true;
      try {
        let text = await this.ocrDataUrl(this.frame(false));
        let hit = await this.find(text);
        if (!hit || !hit.cards.length) { text = await this.ocrDataUrl(this.frame(true)); const h2 = await this.find(text, true); if (h2 && (h2.cards.length || !hit)) hit = h2; }
        if (hit) { this.miss = 0; await this.found(hit); }
        else {
          $('#camMsg').textContent = 'Cerco il codice…';
          // carta tolta dall'inquadratura: la stessa carta potrà essere riproposta (solo in modalità "chiedi")
          if (++this.miss >= 3 && !this.auto()) this.ignoreCode = '';
        }
      } catch (e) { $('#camMsg').textContent = 'Errore OCR: ' + e.message; }
      finally { this.busy = false; }
    },
    async photo(file) {
      const dataUrl = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
      $('#camMsg').textContent = 'Analizzo la foto…';
      try {
        const hit = await this.find(await this.ocrDataUrl(dataUrl), true);
        if (hit) this.found(hit, true); else $('#camMsg').textContent = 'Codice non trovato nella foto. Avvicinati al numero in basso.';
      } catch (e) { $('#camMsg').textContent = 'Errore OCR: ' + e.message; }
    },
    /* testo OCR -> carte candidate */
    parse(text) {
      const t = String(text || '').toUpperCase().replace(/[ \t]+/g, '').replace(/[|\\]/g, '/');
      const fixNum = s => s.replace(/[OQD]/g, '0').replace(/[IL|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
      const out = [];
      const re = /(?:([A-Z]{2}X?\d{2}[A-Z]{2}(?:PRE)?)\/)?([A-Z]{2,4})-([0-9OIL])-((?:AP)?[0-9OQDILSZB]{2,3})/g;
      let m;
      while ((m = re.exec(t))) {
        const last = m[4].startsWith('AP') ? 'AP' + fixNum(m[4].slice(2)) : fixNum(m[4]);
        out.push({ set: m[1] || '', series: m[2], vol: fixNum(m[3]), num: last });
      }
      return out;
    },
    async find(text, full) {
      if (gameOf(st.region) !== 'ua') {
        const h = await this.findGeneric(text);
        if ((!h || !h.cards.length) && full && G().remoteFind) {
          const r = await G().remoteFind(text, m => { $('#camMsg').textContent = m; });
          if (r) { invalidate(); return r; }
        }
        return h;
      }
      const hits = this.parse(text); if (!hits.length) return null;
      const cards = await regionCards();
      for (const h of hits) {
        const key = `${h.series}-${h.vol}-${h.num}`;
        let cand = cards.filter(c => (c.base_no.split('/')[1] || '').toUpperCase() === key);
        if (!cand.length) continue;
        const withSet = h.set ? cand.filter(c => c.base_no.toUpperCase().startsWith(h.set + '/')) : [];
        if (withSet.length) cand = withSet;
        const base = cand[0].base_no;
        return { code: (h.set ? h.set + '/' : '') + key, cards: cand.filter(c => c.base_no === base) };
      }
      const h = hits[0];
      return { code: `${h.set ? h.set + '/' : ''}${h.series}-${h.vol}-${h.num}`, cards: [] };
    },
    async findGeneric(text) {
      const g = G(), cards = await regionCards();
      if (!this.idx || this.idxFor !== F.cacheGen + st.region) {
        this.idx = new Map(); this.idxFor = F.cacheGen + st.region;
        cards.forEach(c => { if (c.code) { const a = this.idx.get(c.code) || []; a.push(c); this.idx.set(c.code, a); } });
        this.setCodes = new Set(Object.values(F.cache.sets).map(s => normCode(s.code)));
      }
      const t = String(text || '').toUpperCase();
      const codes = g.codesIn(t, this.setCodes || new Set()).map(normCode);
      if (!codes.length) return null;
      // tutte le carte candidate; se il numero esiste in più set, conta quanto del nome compare nel testo letto
      const words = t.replace(/[^A-Z0-9À-Ü]+/g, ' ');
      const score = c => { const n = String(c.name || '').toUpperCase().replace(/[^A-Z0-9À-Ü]+/g, ' ').trim(); if (!n) return 0; if (words.includes(n)) return 10 + n.length; return n.split(' ').filter(w => w.length > 2 && words.includes(w)).length; };
      let best = null;
      codes.forEach((k, i) => {
        const cs = this.idx.get(k); if (!cs || !cs.length) return;
        const groups = {}; cs.forEach(c => (groups[c.set_id] ||= []).push(c));
        Object.values(groups).forEach(gr => { const sc = Math.max(...gr.map(score)) * 100 - i; if (!best || sc > best.sc) best = { sc, code: k, cards: gr, all: cs }; });
      });
      if (!best) return { code: codes[0], cards: [] };
      // nessun nome riconosciuto e più set possibili: mostra tutte le alternative
      if (best.sc < 100 && new Set(best.all.map(c => c.set_id)).size > 1) return { code: best.code, cards: best.all };
      return { code: best.code, cards: best.cards };
    },
    async found(hit, fromPhoto) {
      // la stessa carta non viene mai proposta/aggiunta due volte di fila dalla fotocamera
      if (!fromPhoto && hit.code === this.ignoreCode) { $('#camMsg').textContent = `${hit.code} già letta — inquadra un'altra carta`; return; }
      this.ignoreCode = hit.code;
      if (G().repair && hit.cards.length && !hit.choice) await G().repair(hit.cards);
      vibrate(40);
      if (!hit.cards.length) { $('#camMsg').textContent = `Letto ${hit.code}: non è nel database. Scansiona prima quel set in Collezione.`; return; }
      $('#camMsg').textContent = `Trovato ${hit.code}`;
      if (!hit.choice && hit.cards.length === 1) return this.choose(hit.cards[0]);
      if (!hit.choice && this.auto()) return this.choose(hit.cards.find(c => !c.variant) || hit.cards[0]);
      this.pick(hit);
    },
    /* carta individuata: la aggiunge solo se l'utente ha attivato l'aggiunta automatica, altrimenti chiede */
    choose(c) {
      if (this.auto()) return this.add(c);
      this.paused = true;
      this.showResult(c, 'ask');
    },
    resume() {
      this.paused = false; clearTimeout(this._rt);
      $('#scanResult').classList.add('hidden');
      if (this.stream) $('#camMsg').textContent = 'Cerco il codice…';
    },
    async pick(hit) {
      if (G().repair && !hit.choice) await G().repair(hit.cards);
      $('#spTitle').textContent = hit.cards[0].printedName && hit.cards[0].printedName !== hit.cards[0].name ? `${hit.cards[0].printedName} (${hit.cards[0].name})` : (hit.cards[0].name || hit.code);
      $('#spSub').textContent = hit.choice ? 'Più edizioni possibili — tocca quella che hai (guarda il simbolo del set)' : new Set(hit.cards.map(x => x.set_id)).size > 1 ? `${hit.code} esiste in più set — tocca quella che hai` : `${hit.code} — tocca la versione che hai`;
      const g = $('#spGrid'); g.innerHTML = '';
      hit.cards.forEach(c => {
        const d = document.createElement('div'); d.className = 'card own';
        d.innerHTML = `<img alt="">${c.variant ? `<span class="star">${'★'.repeat(c.variant)}</span>` : ''}<div class="cap"></div>`;
        setCardImg(d.querySelector('img'), c, true);
        const multi = new Set(hit.cards.map(x => x.set_id)).size > 1, sset = (F.cache && F.cache.sets[c.set_id]) || {};
        d.querySelector('.cap').textContent = c.remote ? c.rarity : multi ? `${sset.code || c.set_id} · ${qty(c)} in coll.` : `${c.rarity} · ${qty(c)} in collezione`;
        d.onclick = async () => {
          $('#scanPick').classList.add('hidden');
          if (c.remote) {
            const real = await G().resolveRemote(c.remote, m => { $('#camMsg').textContent = m; });
            if (!real) { toast('Carta non trovata nel set'); return; }
            invalidate(); this.choose(real); return;
          }
          this.choose(c);
        };
        g.appendChild(d);
      });
      $('#scanPick').classList.remove('hidden');
    },
    async add(c) {
      await setQty(c, qty(c) + 1);
      if (window.Features2) await Features2.onScanAdd(c);
      this.log.unshift(c);
      const li = row(c, `<b>${qty(c)}×</b>`, `${c.card_no} · ${c.rarity} · ${money(priceOf(c), curOf(c))}`);
      $('#scanLog').prepend(li);
      this.showResult(c, 'added', li);
      vibrate(80);
    },
    showResult(c, mode, li) {
      const box = $('#scanResult'), ask = mode === 'ask';
      const btns = ask
        ? `<button class="btn primary" data-a="add">Aggiungi</button><button class="btn" data-a="open">Dettagli</button><button class="btn" data-a="skip">Ignora</button>`
        : `<button class="btn" data-a="undo">Annulla</button><button class="btn" data-a="open">Dettagli</button><button class="btn primary" data-a="skip">Continua</button>`;
      box.innerHTML = `<img alt=""><div class="sr-t"><div class="sr-ok${ask ? ' ask' : ''}">${ask ? 'Carta trovata — vuoi aggiungerla?' : 'Aggiunta alla collezione'}</div><div class="sr-n"></div>
        <div class="sr-s"></div><div class="sr-q"></div><div class="sr-b">${btns}</div></div>`;
      setCardImg(box.querySelector('img'), c, true);
      box.querySelector('.sr-n').textContent = c.printedName && c.printedName !== c.name ? `${c.printedName} (${c.name})` : (c.en_name || c.name || c.card_no);
      box.querySelector('.sr-s').textContent = `${c.card_no} · ${c.rarity}`;
      box.querySelector('.sr-q').textContent = `Ne hai ${qty(c)}` + (priceOf(c) != null ? ` · ${money(priceOf(c), curOf(c))}` : '');
      const on = (a, f) => { const b = box.querySelector(`[data-a=${a}]`); if (b) b.onclick = e => { e.stopPropagation(); f(b); }; };
      on('open', () => openDetail(c));
      on('skip', () => this.resume());
      on('add', async b => {
        if (b.disabled) return; b.disabled = true;      // niente doppi tocchi
        this.paused = true; await this.add(c);
      });
      on('undo', async b => {
        if (b.disabled) return; b.disabled = true;
        await setQty(c, Math.max(0, qty(c) - 1));
        if (li) li.remove();
        toast('Annullato'); this.resume();
      });
      box.classList.remove('hidden', 'pop'); void box.offsetWidth; box.classList.add('pop');
      clearTimeout(this._rt);
      // solo dopo un'aggiunta automatica il riquadro sparisce da solo; le proposte restano finché decidi tu
      if (!ask && !this.paused) this._rt = setTimeout(() => box.classList.add('hidden'), 8000);
    },
    async manual() {
      const v = $('#manualCode').value.trim(); if (!v) return;
      const hit = await this.find(v);
      const h = hit && hit.cards.length ? hit : ((G().remoteFind && await G().remoteFind(v, m => { $('#camMsg').textContent = m; })) || hit);
      if (h) { invalidate(); this.ignoreCode = ''; this.found(h, true); } else toast(`Codice non riconosciuto (es. ${G().codeHint})`);
    },
  };

  /* ================= LISTE ================= */
  const Lists = {
    mode: 'wish', text: '',
    async render() {
      if (this.mode === 'fair' && window.Features2) { $('#listRows').innerHTML = ''; return Features2.renderFair(this); }
      $('#listRows').classList.remove('fair');
      const cards = await regionCards();
      const opts = $('#listOpts'), ul = $('#listRows'); ul.innerHTML = ''; opts.innerHTML = '';
      let rows = [], total = 0, title = '', lines = [];
      if (this.mode === 'wish') {
        title = 'Wishlist';
        rows = cards.filter(wished);
        rows.forEach(c => { const p = priceOf(c); if (p) total += p; ul.appendChild(row(c, money(p, curOf(c)))); });
        lines = rows.map(c => `${c.card_no} ${c.name} (${c.rarity})${priceOf(c) ? ' ~' + money(priceOf(c), curOf(c)) : ''}`);
        $('#listSum').innerHTML = rows.length ? `${rows.length} carte · costo stimato <b>${money(total)}</b>` : 'Wishlist vuota: aggiungi carte dal dettaglio (♡).';
      } else if (this.mode === 'miss') {
        const sets = Object.values(F.cache.sets).filter(s => s.scanned).sort((a, b) => a.ord - b.ord);
        const sel = document.createElement('select'); sel.id = 'missSet';
        sel.innerHTML = '<option value="">Scegli un set…</option>' + sets.map(s => `<option value="${esc(s.set_id)}">${esc(s.code + ' ' + s.name)}</option>`).join('');
        sel.value = this.missSet || (st.set || '');
        const v = document.createElement('select'); v.id = 'missVar';
        v.innerHTML = '<option value="base">Solo versioni base</option><option value="all">Anche alt-art</option>';
        v.value = this.missVar || 'base';
        sel.onchange = () => { this.missSet = sel.value; this.render(); }; v.onchange = () => { this.missVar = v.value; this.render(); };
        const r = document.createElement('div'); r.className = 'row'; r.append(sel, v); opts.appendChild(r);
        if (!sel.value) { $('#listSum').textContent = 'Scegli il set da completare.'; this.text = ''; return; }
        const s = F.cache.sets[sel.value]; title = `Mancanti ${s.code}`;
        rows = cards.filter(c => c.set_id === sel.value && !qty(c) && (v.value === 'all' || !c.variant));
        let priced = 0;
        rows.forEach(c => { const p = priceOf(c); if (p) { total += p; priced++; } ul.appendChild(row(c, money(p, curOf(c)))); });
        lines = rows.map(c => `${numOf(c)} ${c.name} (${c.rarity})`);
        $('#listSum').innerHTML = rows.length ? `${rows.length} carte mancanti · costo stimato <b>${money(total)}</b>${priced < rows.length ? ` <span class="muted">(${rows.length - priced} senza prezzo)</span>` : ''}` : 'Set completo! 🎉';
      } else {
        const thr = +S.get('dup_thr', '4'); title = `Doppioni (oltre ${thr})`;
        rows = cards.filter(c => qty(c) > thr);
        rows.forEach(c => { const extra = qty(c) - thr, p = priceOf(c); if (p) total += p * extra; ul.appendChild(row(c, `<b>+${extra}</b><br>${money(p ? p * extra : null, curOf(c))}`, `${c.card_no} · ${c.rarity} · ne hai ${qty(c)}`)); });
        lines = rows.map(c => `${qty(c) - thr}× ${c.card_no} ${c.name} (${c.rarity})`);
        $('#listSum').innerHTML = rows.length ? `${rows.reduce((a, c) => a + qty(c) - thr, 0)} copie in più · valore <b>${money(total)}</b> <span class="muted">(soglia in ⋮)</span>` : `Nessun doppione oltre ${thr} copie (cambia soglia in ⋮).`;
      }
      this.text = rows.length ? `UA Binder — ${title}\n` + lines.join('\n') + (total ? `\nTotale stimato: ${money(total)}` : '') : '';
    },
  };

  /* ================= STORICO / STATISTICHE ================= */
  function chart(points, cur) {
    if (points.length < 2) return '<p class="muted small">Lo storico si crea a ogni aggiornamento prezzi: torna dopo il prossimo.</p>';
    const W = 320, H = 130, P = 6;
    const ys = points.map(p => p[1]), min = Math.min(...ys), max = Math.max(...ys), span = (max - min) || 1;
    const xy = points.map((p, i) => [P + i * (W - 2 * P) / (points.length - 1), H - P - 18 - (p[1] - min) / span * (H - 2 * P - 26)]);
    const first = ys[0], last = ys[ys.length - 1], d = last - first, pct = first ? d / first * 100 : 0;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <polyline fill="none" stroke="#e0a030" stroke-width="2" points="${xy.map(p => p.join(',')).join(' ')}"/>
      ${xy.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="2.2" fill="#e0a030"/>`).join('')}
      <text x="${P}" y="${H - 3}" fill="#888" font-size="10">${esc(points[0][0])}</text>
      <text x="${W - P}" y="${H - 3}" fill="#888" font-size="10" text-anchor="end">${esc(points[points.length - 1][0])}</text>
      <text x="${P}" y="12" fill="#888" font-size="10">max ${max.toFixed(2)}</text></svg>
      <div class="small">Da ${money(first, cur)} a <b>${money(last, cur)}</b> <span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}%</span></div>`;
  }
  async function cardHistory(c) {
    return (await DB.all('hist', 'card', [c.region, c.card_no])).sort((a, b) => a.day.localeCompare(b.day));
  }
  const Stats = {
    async render() {
      const body = $('#statsBody'); body.innerHTML = '<p class="muted">Calcolo…</p>';
      const cards = await regionCards();
      const owned = cards.filter(qty);
      let value = 0, copies = 0;
      let paid = 0;
      owned.forEach(c => { copies += qty(c); value += valueOf(c); paid += paidOf(c); });
      const packCost = (await DB.all('packs')).filter(p => p.region === st.region).reduce((a, p) => a + (p.cost || 0), 0);
      const spent = paid + packCost;
      const uniq = new Set(owned.map(c => c.card_no)).size;
      // storico valore collezione (con le quantità attuali)
      const hist = await DB.all('hist', 'region', st.region);
      const ownedSet = new Map(owned.map(c => [c.card_no, qty(c)]));
      const byDay = {};
      hist.forEach(h => { const n = ownedSet.get(h.card_no); if (n) byDay[h.day] = (byDay[h.day] || 0) + h.price * n; });
      const valPts = Object.keys(byDay).sort().map(d => [d.slice(5), byDay[d]]);
      // movimenti: primo vs ultimo snapshot per carta posseduta
      const perCard = {};
      hist.forEach(h => { if (!ownedSet.has(h.card_no)) return; const x = perCard[h.card_no] ||= { first: h, last: h }; if (h.day < x.first.day) x.first = h; if (h.day > x.last.day) x.last = h; });
      const byNo = new Map(cards.map(c => [c.card_no, c]));
      const moves = Object.entries(perCard).filter(([, x]) => x.first.day !== x.last.day && x.first.price > 0)
        .map(([no, x]) => ({ c: byNo.get(no), d: x.last.price - x.first.price, pct: (x.last.price - x.first.price) / x.first.price * 100 }))
        .filter(m => m.c).sort((a, b) => b.pct - a.pct);
      // top valore
      const top = owned.filter(priceOf).sort((a, b) => priceOf(b) - priceOf(a)).slice(0, 10);
      // valore per serie
      const ser = {};
      const byKey = c => G(c.region).seriesName ? c.set_id : seriesOf(c);
      owned.forEach(c => { const k = byKey(c); const x = ser[k] ||= { v: 0, n: 0, name: '' }; const p = priceOf(c); if (p) x.v += p * qty(c); x.n += qty(c); });
      Object.keys(ser).forEach(k => { const c = owned.find(c => byKey(c) === k); const s = F.cache.sets[c.set_id]; ser[k].name = s ? s.name.replace(/\s*Vol\.\s*\d+/i, '') : k; });
      const serArr = Object.entries(ser).sort((a, b) => b[1].v - a[1].v);
      const maxV = Math.max(1, ...serArr.map(x => x[1].v));
      // completamento per rarità (carte dei set scansionati)
      const rar = {};
      cards.forEach(c => { if (c.rarity === '-') return; const x = rar[c.rarity] ||= { t: 0, o: 0 }; x.t++; if (qty(c)) x.o++; });
      const rarArr = Object.entries(rar).sort((a, b) => {
        const ia = G().rarityOrder.indexOf(a[0].replace(/★/g, '')), ib = G().rarityOrder.indexOf(b[0].replace(/★/g, ''));
        return (a[0].split('★').length - b[0].split('★').length) || ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib));
      });
      body.innerHTML = `
        <div class="statBox"><div class="muted small">Valore collezione ${esc(G().short)}</div><div class="big">${money(value)}</div>
          <div class="small">${uniq} carte diverse · ${copies} copie · ${cards.length} nel database</div>
          ${spent ? `<div class="small">Speso ${money(spent)} (singole ${money(paid)} + buste ${money(packCost)}) · <span class="${value - spent >= 0 ? 'up' : 'down'}">${value - spent >= 0 ? '+' : ''}${(value - spent).toFixed(2)} ${curSym()}</span></div>` : '<div class="muted small">Segna i prezzi pagati nelle copie della carta per vedere guadagni e perdite.</div>'}</div>
        <div class="statBox"><h3>Andamento valore</h3>${chart(valPts, '€')}</div>
        <div class="statBox"><h3>Carte più preziose</h3><ul class="rows" id="stTop"></ul></div>
        <div class="statBox"><h3>Variazioni di prezzo</h3>${moves.length ? '<ul class="rows" id="stMoves"></ul>' : '<p class="muted small">Servono almeno due aggiornamenti prezzi in giorni diversi.</p>'}</div>
        <div class="statBox"><h3>${G().seriesName ? 'Valore per espansione' : 'Valore per serie'}</h3><div class="bars">${serArr.map(([k, x]) => `<div class="b"><span class="l">${esc(x.name)}</span><span class="bar"><div style="width:${(x.v / maxV * 100).toFixed(1)}%"></div></span><span class="v">${money(x.v)}</span></div>`).join('') || '<p class="muted small">Nessuna carta.</p>'}</div></div>
        <div class="statBox"><h3>Completamento per rarità</h3><div class="bars">${rarArr.map(([r, x]) => `<div class="b"><span class="l">${esc(r)}</span><span class="bar"><div style="width:${(x.o / x.t * 100).toFixed(1)}%;background:var(--own)"></div></span><span class="v">${x.o}/${x.t}</span></div>`).join('')}</div></div>`;
      const tu = $('#stTop'); top.forEach(c => tu.appendChild(row(c, `<b>${money(priceOf(c), curOf(c))}</b>${qty(c) > 1 ? `<br>×${qty(c)}` : ''}`)));
      if (!top.length) tu.outerHTML = '<p class="muted small">Aggiorna i prezzi da ⋮ per vedere i valori.</p>';
      const mu = $('#stMoves');
      if (mu) [...moves.slice(0, 5), ...moves.slice(-5).filter(m => m.pct < 0 && !moves.slice(0, 5).includes(m))]
        .forEach(m => mu.appendChild(row(m.c, `<span class="${m.d >= 0 ? 'up' : 'down'}">${m.d >= 0 ? '▲' : '▼'} ${Math.abs(m.pct).toFixed(0)}%</span><br>${money(priceOf(m.c), curOf(m.c))}`)));
    },
  };

  /* ================= MAZZI ================= */
  const Decks = {
    cur: null,
    owned(cards, base_no) { return cards.filter(c => c.base_no === base_no).reduce((a, c) => a + qty(c), 0); },
    count(d) { return Object.values(d.cards || {}).reduce((a, n) => a + n, 0); },
    async list() {
      const ul = $('#deckList'); ul.innerHTML = '';
      const decks = (await DB.all('decks')).filter(d => d.region === st.region).sort((a, b) => b.updated - a.updated);
      const cards = await regionCards();
      const R = G().deck;
      if (!decks.length) { ul.innerHTML = `<p class="muted">Nessun mazzo. Regole ${esc(G().name)}: ${esc(R.rule)}.</p>`; return; }
      decks.forEach(d => {
        const n = this.count(d);
        const miss = Object.entries(d.cards).reduce((a, [b, k]) => a + Math.max(0, k - this.owned(cards, b)), 0);
        const cover = cards.find(c => d.cards[c.base_no] && !c.variant) || cards.find(c => seriesOf(c) === d.series);
        const li = document.createElement('li');
        li.innerHTML = `<img alt=""><div class="t"><div>${esc(d.name)}</div><div class="s">${esc(d.seriesName || d.series)} · ${n}/${R.min} ${n >= R.min && n <= R.max ? '✓' : ''}</div></div><div class="p">${miss ? `<span class="down">mancano ${miss}</span>` : (n ? '<span class="up">completo</span>' : '')}</div>`;
        if (cover) li.querySelector('img').src = imgUrl(cover.img);
        li.onclick = () => this.open(d.id);
        const del = document.createElement('button'); del.className = 'icon delDeck'; del.setAttribute('aria-label', 'Elimina mazzo'); del.textContent = '✕';
        del.onclick = async e => { e.stopPropagation(); if (!confirm(`Eliminare il mazzo «${d.name}»${n ? ` (${n} carte)` : ''}?`)) return; await DB.del('decks', d.id); this.list(); };
        li.appendChild(del);
        ul.appendChild(li);
      });
    },
    async newDeck() {
      const cards = await regionCards();
      const ser = {};
      if (G().seriesName) { if (!cards.length && !G().remoteDeckSearch) { toast('Scansiona prima qualche set'); return; } ser['*'] = G().seriesName(cards[0]); }
      else cards.forEach(c => { const k = seriesOf(c); if (!k || ser[k]) return; const s = F.cache.sets[c.set_id]; ser[k] = s ? s.name.replace(/\s*Vol\.\s*\d+/i, '').replace(/^(UNION ARENA )?STARTER DECK\s*/i, '').replace(/^NEW CARD SELECTION\s*/i, '') : k; });
      const opts = Object.entries(ser).sort((a, b) => a[1].localeCompare(b[1]));
      if (!opts.length) { toast('Scansiona prima qualche set'); return; }
      $('#dnSeries').innerHTML = opts.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}${k === '*' ? '' : ` (${esc(k)})`}</option>`).join('');
      $('#dnSeries').closest('.sheetInner').querySelectorAll('.lbl')[1].classList.toggle('hidden', !!G().seriesName);
      $('#dnSeries').classList.toggle('hidden', !!G().seriesName);
      $('#dnName').value = '';
      $('#dnOk').disabled = false;
      $('#deckNew').classList.remove('hidden');
      setTimeout(() => $('#dnName').focus(), 250);
      let creating = false;
      const create = async () => {
        if (creating) return; creating = true; $('#dnOk').disabled = true;
        $('#dnName').blur();
        const k = $('#dnSeries').value, name = $('#dnName').value.trim() || ser[k];
        const d = { id: 'd' + Date.now(), name, region: st.region, series: k, seriesName: ser[k], cards: {}, updated: Date.now() };
        await DB.put('decks', d); $('#deckNew').classList.add('hidden'); this.open(d.id);
      };
      $('#dnOk').onclick = create;
      $('#dnName').onkeydown = e => { if (e.key === 'Enter') create(); };
    },
    async open(id) {
      this.cur = await DB.get('decks', id); if (!this.cur) return;
      showView('deck'); $('#title').textContent = this.cur.name;
      $('#deckSearch').value = ''; $('#deckOnly').checked = false;
      this.render();
    },
    pool(cards) {
      // una carta per nome/numero: la versione base se c'è, altrimenti la prima disponibile
      const pick = new Map();
      cards.forEach(c => {
        if ((this.cur.series !== '*' && seriesOf(c) !== this.cur.series) || isAP(c)) return;
        const cur = pick.get(c.base_no);
        if (!cur || (cur.variant && !c.variant)) pick.set(c.base_no, c);
      });
      return [...pick.values()];
    },
    async render() {
      const tok = this.rtok = (this.rtok || 0) + 1;
      const d = this.cur, cards = await regionCards();
      if (tok !== this.rtok) return;
      const n = this.count(d), R = G().deck, ok = n >= R.min && n <= R.max;
      let miss = 0, cost = 0;
      Object.entries(d.cards).forEach(([b, k]) => {
        const m = Math.max(0, k - this.owned(cards, b)); miss += m;
        if (m) { const c = cards.find(c => c.base_no === b && !c.variant); const p = c && priceOf(c); if (p) cost += p * m; }
      });
      $('#deckHead').innerHTML = `<div class="statBox"><div class="big ${ok ? 'up' : ''}">${n}/${R.min}${R.max > R.min && R.max < 999 ? '–' + R.max : (R.max >= 999 ? '+' : '')}</div>
        <div class="small">${esc(d.seriesName)} · ${Object.keys(d.cards).length} carte diverse${miss ? ` · <span class="down">ti mancano ${miss} copie (~${money(cost)})</span>` : (n ? ' · <span class="up">hai tutto</span>' : '')}</div>
        <div class="muted small">${esc(R.rule)}</div>
        ${n > R.max ? `<div class="down small">Troppe carte: massimo ${R.max}.</div>` : ''}</div>`;
      const norm2 = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const q = norm2($('#deckSearch').value.trim()), only = $('#deckOnly').checked;
      const g = $('#deckGrid'); g.innerHTML = '';
      const hay = c => norm2([c.name, c.en_name, c.printedName, c.card_no, c.code].filter(Boolean).join(' '));
      const words = q.split(/\s+/).filter(Boolean);
      const list = this.pool(cards).filter(c => (!only || d.cards[c.base_no]) && (!words.length || words.every(w => hay(c).includes(w))));
      list.sort((a, b) => (d.cards[b.base_no] ? 1 : 0) - (d.cards[a.base_no] ? 1 : 0));
      const LIM = 150;
      list.slice(0, (q || only) ? 400 : LIM).forEach(c => {
          const k = d.cards[c.base_no] || 0, own = this.owned(cards, c.base_no);
          const el = document.createElement('div');
          el.className = 'card deckTile' + (own ? ' own' : '');
          el.innerHTML = `<img loading="lazy" alt="">${k ? `<span class="n">${k}</span>` : ''}${k > own ? `<span class="miss">−${k - own}</span>` : ''}
            <div class="dc"><button data-d="-1">−</button><button data-d="1">+</button></div><div class="cap"></div>`;
          el.querySelector('img').src = imgUrl(c.img);
          el.querySelector('.cap').textContent = `${numOf(c)} ${c.rarity} · ${c.name} · ne hai ${own}`;
          el.onclick = e => {
            const b = e.target.closest('button[data-d]');
            if (!b) { openDetail(c); return; }
            e.stopPropagation(); this.change(c, +b.dataset.d);
          };
          g.appendChild(el);
        });
      if (!g.children.length) g.innerHTML = `<p class="muted" style="grid-column:1/-1">${q ? 'Nessuna carta trovata nei set scaricati.' : 'Nessuna carta: scansiona i set in Collezione.'}</p>`;
      if (q.length >= 3 && !only && G().remoteDeckSearch) this.remote(q, tok, new Set(list.map(c => c.base_no)));
      else if (!q && !only && list.length > LIM) g.insertAdjacentHTML('beforeend', `<p class="muted small" style="grid-column:1/-1">Mostro ${LIM} carte su ${list.length}: usa la ricerca per trovarne altre.</p>`);
    },
    /* Magic: cerca il nome (anche in italiano) su tutte le carte, oltre ai set scaricati */
    async remote(q, tok, have) {
      const g = $('#deckGrid');
      const box = document.createElement('div'); box.style.gridColumn = '1/-1'; box.className = 'muted small'; box.textContent = 'Cerco su tutte le carte Magic…';
      g.appendChild(box);
      await sleep(350); if (tok !== this.rtok) return;
      let res = [];
      try { res = await G().remoteDeckSearch(q); } catch (e) { }
      if (tok !== this.rtok) return;
      res = res.filter(c => !have.has(c.name));
      box.textContent = res.length ? 'Da tutte le carte Magic (tocca + per aggiungere: scarica il set)' : 'Nessun\'altra carta trovata.';
      res.slice(0, 40).forEach(c => {
        const iu = c.image_uris || ((c.card_faces || [])[0] || {}).image_uris || {};
        const el = document.createElement('div'); el.className = 'card deckTile';
        el.innerHTML = `<img loading="lazy" alt=""><div class="dc"><button data-d="1">+</button></div><div class="cap"></div>`;
        el.querySelector('img').src = iu.normal || iu.small || '';
        el.querySelector('.cap').textContent = `${c.printed_name && c.printed_name !== c.name ? c.printed_name + ' · ' : ''}${c.name} · ${c.set.toUpperCase()}`;
        el.onclick = async e => {
          if (el.dataset.busy) return; el.dataset.busy = '1';
          status(`Scarico il set ${c.set_name}…`, 0.4);
          let card = null; try { card = await G().resolveRemote(c, m => status(m, 0.6)); } catch (x) { toast('Errore: ' + x.message); }
          status(null); delete el.dataset.busy;
          if (!card) return;
          invalidate();
          if (e.target.closest('button[data-d]')) await this.change(card, 1); else openDetail(card);
        };
        g.appendChild(el);
      });
    },
    async change(c, delta) {
      const d = this.cur, k = (d.cards[c.base_no] || 0) + delta, R = G().deck;
      const lim = c.unlimited ? 99 : (c.leader ? 1 : R.copies);
      if (k > lim) { toast(c.leader ? 'Un solo Leader per mazzo' : `Massimo ${lim} copie`); return; }
      if (delta > 0 && this.count(d) >= R.max) { toast(`Il mazzo ha già ${R.max} carte`); return; }
      if (k <= 0) delete d.cards[c.base_no]; else d.cards[c.base_no] = k;
      d.updated = Date.now(); await DB.put('decks', d); this.render();
    },
    async share(onlyMissing) {
      const d = this.cur, cards = await regionCards();
      const lines = [];
      Object.entries(d.cards).sort().forEach(([b, k]) => {
        const c = cards.find(c => c.base_no === b && !c.variant) || { name: '' };
        const m = onlyMissing ? Math.max(0, k - this.owned(cards, b)) : k;
        if (m) lines.push(gameOf(st.region) === 'ua' ? `${m}x ${b} ${c.name}` : `${m}x ${b}`);
      });
      if (!lines.length) { toast(onlyMissing ? 'Non ti manca niente' : 'Mazzo vuoto'); return; }
      shareText(d.name, `${d.name} (${d.seriesName})${onlyMissing ? ' — carte mancanti' : ` — ${this.count(d)} carte`}\n` + lines.join('\n'));
    },
    async remove() {
      if (!confirm(`Eliminare «${this.cur.name}»?`)) return;
      await DB.del('decks', this.cur.id); showView('decks');
    },
  };

  /* ================= RACCOGLITORE ================= */
  const Binder = {
    page: 0, on: false,
    items() { return st.shown.filter(c => $('#bAlts').checked || !c.variant); },
    render() {
      if (!this.on) return;
      const items = this.items(), pages = Math.max(1, Math.ceil(items.length / 9));
      this.page = Math.min(this.page, pages - 1);
      $('#bPage').textContent = `Pagina ${this.page + 1} / ${pages}`;
      const box = $('#binderPage'); box.innerHTML = '';
      for (let i = this.page * 9; i < this.page * 9 + 9; i++) {
        const c = items[i], el = document.createElement('div');
        if (!c) { el.className = 'slot'; box.appendChild(el); continue; }
        const n = qty(c);
        el.className = 'slot' + (n ? ' own' : '');
        if (n) { el.innerHTML = `<img alt="">${n > 1 ? `<span class="q">${n}</span>` : ''}`; el.querySelector('img').src = imgUrl(c.img); }
        else el.innerHTML = `<b>${esc(numOf(c))}</b><div>${esc(c.name)}</div><div>${esc(c.rarity)}</div>`;
        el.onclick = () => openDetail(c);
        box.appendChild(el);
      }
    },
    setMode(m) {
      this.on = m === 'binder';
      document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
      $('#grid').classList.toggle('hidden', this.on); $('#sentinel').classList.toggle('hidden', this.on);
      $('#binder').classList.toggle('hidden', !this.on);
      S.set('mode', m); this.render();
    },
    go(d) { const pages = Math.max(1, Math.ceil(this.items().length / 9)); this.page = Math.max(0, Math.min(pages - 1, this.page + d)); this.render(); },
  };

  function rarityChips() {
    const box = $('#rarStats'); if (!box) return;
    const rar = {};
    st.cards.forEach(c => { if (c.rarity === '-') return; const x = rar[c.rarity] ||= { t: 0, o: 0 }; x.t++; if (qty(c)) x.o++; });
    box.innerHTML = Object.entries(rar).sort((a, b) => {
      const ia = G().rarityOrder.indexOf(a[0].replace(/★/g, '')), ib = G().rarityOrder.indexOf(b[0].replace(/★/g, ''));
      return (a[0].split('★').length - b[0].split('★').length) || ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib));
    }).map(([r, x]) => `<span class="chip ${x.o === x.t ? 'done' : ''}">${esc(r)} ${x.o}/${x.t}</span>`).join('');
  }

  /* ================= hook pubblici ================= */
  const F = window.Features = {
    cacheGen: 0, Scan, Lists, Stats, Decks, Binder,
    async init() {
      document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { closeTopSheet(); showView(b.dataset.tab); });
      let kbT = null;
      const isText = el => el && ((el.tagName === 'INPUT' && !['checkbox', 'radio', 'file', 'button'].includes(el.type)) || el.tagName === 'TEXTAREA');
      document.addEventListener('focusin', e => {
        if (!isText(e.target)) return;
        clearTimeout(kbT); document.body.classList.add('kb');
        setTimeout(() => { try { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { } }, 350);
      });
      document.addEventListener('focusout', e => { if (isText(e.target)) kbT = setTimeout(() => document.body.classList.remove('kb'), 250); });
      $('#camStart').onclick = () => Scan.start();
      $('#camPhoto').onchange = e => { if (e.target.files[0]) Scan.photo(e.target.files[0]); e.target.value = ''; };
      $('#manualGo').onclick = () => Scan.manual();
      $('#manualCode').onkeydown = e => { if (e.key === 'Enter') Scan.manual(); };
      $('#scanAuto').checked = S.get('scan_auto2') === '1';
      $('#scanAuto').onchange = () => S.set('scan_auto2', $('#scanAuto').checked ? '1' : '0');
      document.querySelectorAll('#listSeg button').forEach(b => b.onclick = () => {
        Lists.mode = b.dataset.l; document.querySelectorAll('#listSeg button').forEach(x => x.classList.toggle('on', x === b)); Lists.render();
      });
      $('#listShare').onclick = () => Lists.text ? shareText('UA Binder', Lists.text) : toast('Elenco vuoto');
      $('#deckAdd').onclick = () => Decks.newDeck();
      let dsT = null;
      $('#deckSearch').oninput = () => { clearTimeout(dsT); dsT = setTimeout(() => Decks.render(), 300); };
      $('#deckSearch').onkeydown = e => { if (e.key === 'Enter') { clearTimeout(dsT); e.target.blur(); Decks.render(); } };
      $('#deckOnly').onchange = () => Decks.render();
      $('#deckShare').onclick = () => Decks.share(false); $('#deckMissing').onclick = () => Decks.share(true);
      $('#deckDel').onclick = () => Decks.remove();
      $('#deckAdv').onclick = () => { if (window.Features2) Features2.DeckMode.enter(Decks.cur); };
      document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => Binder.setMode(b.dataset.m));
      $('#bPrev').onclick = () => Binder.go(-1); $('#bNext').onclick = () => Binder.go(1);
      $('#bAlts').onchange = () => { Binder.page = 0; Binder.render(); };
      let tx = null;
      $('#binderPage').addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
      $('#binderPage').addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) Binder.go(dx < 0 ? 1 : -1); tx = null; });
      $('#dWish').onclick = async () => {
        const c = st.sel; if (!c) return;
        const k = `${c.region}|${c.card_no}`;
        const rec = { ...(st.coll[k] || { k, region: c.region, card_no: c.card_no, qty: 0, price: null }) };
        rec.wish = !rec.wish; st.coll[k] = rec; await DB.put('coll', rec);
        this.onDetail(c); if (window.Features2) Features2.onDetail(c); refreshTile(c); toast(rec.wish ? 'Aggiunta alla wishlist' : 'Tolta dalla wishlist');
        if (st.view === 'lists') Lists.render();
      };
      $('#dupThr').value = S.get('dup_thr', '4');
      $('#dupThr').onchange = () => { S.set('dup_thr', $('#dupThr').value); if (st.view === 'lists') Lists.render(); };
      document.querySelectorAll('#regionSeg button').forEach(b => b.addEventListener('click', invalidate));
      Binder.setMode(S.get('mode', 'grid'));
    },
    onView(v, prev) {
      invalidate();
      if (prev === 'scan' && v !== 'scan') Scan.stop();
      if (v === 'lists') { invalidate(); Lists.render(); }
      if (v === 'stats') { invalidate(); Stats.render(); }
      if (v === 'decks') { invalidate(); Decks.list(); }
    },
    onFilter() { Binder.page = 0; Binder.render(); rarityChips(); invalidate(); },
    onRegion() { invalidate(); Scan.idx = null; $('#manualCode').placeholder = `Oppure scrivi il codice (es. ${G().codeHint})`; $('#scanLog').innerHTML = ''; },
    onQty(c) {
      Binder.render(); rarityChips();
      if (st.view === 'deck') Decks.render();
      if (st.view === 'lists') Lists.render();
    },
    async onDetail(c) {
      $('#dWish').textContent = wished(c) ? '♥ Nella wishlist (tocca per togliere)' : '♡ Aggiungi alla wishlist';
      $('#dWish').classList.toggle('primary', wished(c));
      const h = await cardHistory(c);
      if (st.sel !== c) return;
      $('#dHist').innerHTML = h.length ? `<div class="statBox"><h3>Storico prezzo</h3>${chart(h.map(x => [x.day.slice(5), x.price]), h[h.length - 1].currency)}</div>` : '';
    },
  };
})();
