/* UA Binder — esportazione mazzi: Excel (.xlsx) e PDF A4 con 9 carte per foglio a grandezza reale */
'use strict';
(function () {
  const CARD_W = 63, CARD_H = 88;                 // mm, formato standard
  const PAGE_W = 210, PAGE_H = 297;               // A4
  const X0 = (PAGE_W - CARD_W * 3) / 2, Y0 = (PAGE_H - CARD_H * 3) / 2;
  const safeName = s => String(s || 'mazzo').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 60) || 'mazzo';

  async function blobFrom(url) {
    const H = plug('CapacitorHttp');
    if (H) {
      const r = await H.request({ url, method: 'GET', responseType: 'blob', headers: { 'User-Agent': APP_UA } });
      if (r.status && r.status >= 400) throw new Error('HTTP ' + r.status);
      const bin = atob(String(r.data || '').replace(/^data:[^,]+,/, ''));
      const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr]);
    }
    if (ImgLoader.needs(url)) { const u = await ImgLoader.load(url); return (await fetch(u)).blob(); }
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob();
  }
  /* immagine -> JPEG 300 dpi (744×1039 px), così il PDF accetta anche webp/png */
  async function cardJpeg(url) {
    const blob = await blobFrom(url);
    let bmp;
    try { bmp = await createImageBitmap(blob); }
    catch (e) { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(blob); }); }
    const c = document.createElement('canvas'); c.width = 744; c.height = 1039;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    // riempie il formato carta mantenendo le proporzioni (taglia i bordi in eccesso)
    const r = Math.max(c.width / bmp.width, c.height / bmp.height), w = bmp.width * r, h = bmp.height * r;
    x.drawImage(bmp, (c.width - w) / 2, (c.height - h) / 2, w, h);
    return c.toDataURL('image/jpeg', 0.9);
  }
  async function saveFile(name, base64, mime) {
    const FS = plug('Filesystem'), SH = plug('Share');
    if (FS && SH) {
      const w = await FS.writeFile({ path: name, data: base64, directory: 'CACHE' });
      await SH.share({ title: name, url: w.uri, dialogTitle: 'Salva o invia il file' });
      return;
    }
    const bin = atob(base64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([arr], { type: mime })); a.download = name; a.click();
  }

  async function deckRows() {
    const D = Features.Decks, d = D.cur; if (!d) return null;
    const cards = await DB.all('cards', 'region', d.region);
    const sets = Object.fromEntries((await DB.all('sets', 'region', d.region)).map(s => [s.set_id, s]));
    const rows = Object.entries(d.cards).map(([b, n]) => {
      const prints = cards.filter(c => c.base_no === b);
      const c = prints.find(c => !c.variant) || prints[0];
      const own = prints.reduce((a, x) => a + qty(x), 0);
      return { b, n, c, own, miss: Math.max(0, n - own), set: c ? (sets[c.set_id] || {}) : {} };
    }).filter(r => r.c);
    rows.sort((a, b) => (a.c.leader ? -1 : 0) - (b.c.leader ? -1 : 0) || a.c.name.localeCompare(b.c.name));
    return { d, rows };
  }

  /* ---------------- Excel ---------------- */
  async function exportXlsx() {
    const x = await deckRows(); if (!x || !x.rows.length) { toast('Il mazzo è vuoto'); return; }
    const { d, rows } = x, g = G(d.region), cur = curSym(d.region);
    const head = ['Quantità', 'Nome', 'Codice', 'Espansione', 'Rarità', 'Ne hai', 'Ti mancano', `Prezzo unitario (${cur})`, `Totale (${cur})`];
    const aoa = [[`${d.name} — ${g.name}`], [`Esportato il ${new Date().toLocaleDateString('it-IT')} · ${rows.reduce((a, r) => a + r.n, 0)} carte`], [], head];
    let tot = 0, totMiss = 0;
    rows.forEach(r => {
      const p = priceOf(r.c); const t = p != null ? +(p * r.n).toFixed(2) : null;
      if (t) tot += t; if (p && r.miss) totMiss += p * r.miss;
      aoa.push([r.n, r.c.en_name || r.c.name, g.num(r.c), r.set.name || r.c.set_id, r.c.rarity, r.own, r.miss, p != null ? +p.toFixed(2) : '', t ?? '']);
    });
    aoa.push([], ['', 'Totale mazzo', '', '', '', '', '', '', +tot.toFixed(2)], ['', 'Costo delle carte mancanti', '', '', '', '', '', '', +totMiss.toFixed(2)]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 9 }, { wch: 34 }, { wch: 18 }, { wch: 30 }, { wch: 12 }, { wch: 8 }, { wch: 11 }, { wch: 18 }, { wch: 12 }];
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Mazzo');
    const b64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
    await saveFile(safeName(d.name) + '.xlsx', b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  /* ---------------- PDF 3×3 su A4 ---------------- */
  async function exportPdf(opt) {
    const x = await deckRows(); if (!x || !x.rows.length) { toast('Il mazzo è vuoto'); return; }
    const { d, rows } = x;
    const list = [];
    rows.forEach(r => { const n = opt.only === 'miss' ? r.miss : (opt.all ? r.n : 1); for (let i = 0; i < n; i++) list.push(r.c); });
    if (!list.length) { toast(opt.only === 'miss' ? 'Non ti manca nessuna carta' : 'Il mazzo è vuoto'); return; }
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const cache = new Map(); let failed = 0;
    const uniq = [...new Set(list.map(c => c.card_no))];
    for (let i = 0; i < uniq.length; i++) {
      const c = list.find(z => z.card_no === uniq[i]);
      status(`Preparo le immagini ${i + 1}/${uniq.length}…`, i / uniq.length);
      const url = imgUrl(c.imgHi || c.img || '');
      try { cache.set(c.card_no, c.imgHi || c.img ? await cardJpeg(url) : null); } catch (e) { cache.set(c.card_no, null); failed++; }
    }
    status('Creo il PDF…', 0.95);
    const pages = Math.ceil(list.length / 9);
    for (let p = 0; p < pages; p++) {
      if (p) pdf.addPage();
      for (let k = 0; k < 9; k++) {
        const c = list[p * 9 + k]; if (!c) break;
        const col = k % 3, row = Math.floor(k / 3), xx = X0 + col * CARD_W, yy = Y0 + row * CARD_H;
        const img = cache.get(c.card_no);
        if (img) pdf.addImage(img, 'JPEG', xx, yy, CARD_W, CARD_H, c.card_no, 'FAST');
        else {
          pdf.setDrawColor(150); pdf.setLineWidth(0.3); pdf.rect(xx + 1, yy + 1, CARD_W - 2, CARD_H - 2);
          pdf.setFontSize(11); pdf.text(pdf.splitTextToSize(c.en_name || c.name, CARD_W - 10), xx + 5, yy + 12);
          pdf.setFontSize(8); pdf.text(`${G(c.region).num(c)} · ${c.rarity}`, xx + 5, yy + CARD_H - 6);
        }
      }
      if (opt.cut) {
        // segni di taglio fuori dalla griglia
        pdf.setDrawColor(120); pdf.setLineWidth(0.15);
        for (let i = 0; i <= 3; i++) {
          const vx = X0 + i * CARD_W, hy = Y0 + i * CARD_H;
          pdf.line(vx, 3, vx, Y0 - 1.5); pdf.line(vx, Y0 + 3 * CARD_H + 1.5, vx, PAGE_H - 3);
          pdf.line(3, hy, X0 - 1.5, hy); pdf.line(X0 + 3 * CARD_W + 1.5, hy, PAGE_W - 3, hy);
        }
      }
      pdf.setFontSize(7); pdf.setTextColor(140);
      pdf.text(`${d.name} — pagina ${p + 1}/${pages}`, PAGE_W / 2, PAGE_H - 4, { align: 'center' });
      pdf.setTextColor(0);
    }
    const b64 = pdf.output('datauristring').split(',')[1];
    status(null);
    await saveFile(safeName(d.name) + (opt.only === 'miss' ? ' - mancanti' : '') + '.pdf', b64, 'application/pdf');
    if (failed) toast(`${failed} immagini non scaricate: al loro posto c'è il nome della carta`, 4000);
  }

  window.DeckExport = {
    init() {
      $('#deckXlsx').onclick = () => busy(exportXlsx);
      $('#deckPdf').onclick = () => {
        $('#pdfOpt').classList.remove('hidden');
        $('#pdfGo').onclick = () => {
          $('#pdfOpt').classList.add('hidden');
          busy(() => exportPdf({ all: $('#pdfAll').checked, cut: $('#pdfCut').checked, only: $('#pdfWhich').value }));
        };
      };
    },
  };
})();
