// Askesis: interprete del testo dei pasti. Gira tutto sul dispositivo, nessuna rete.
// Riceve una frase ("80 grammi di riso, 150 di pollo e una mela") e restituisce
// un elenco di alimenti con i grammi stimati.
'use strict';
const NUTRI = (() => {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'");

  // parole da ignorare quando si cerca un alimento
  const FILLER = new Set(('ho hai abbiamo mangiato mangiata mangiati mangiate bevuto bevuta bevuti preso presa presi ' +
    'oggi stamattina stasera ieri circa tipo quasi pure anche solo poi dopo prima per a colazione pranzo cena merenda spuntino ' +
    'di del dello della dei degli delle d da dal dalla il lo la i gli le l al allo alla ai agli alle all nel nella nei nelle nell ' +
    'qualche po poco pochino ancora sopra condito condita conditi condite mio mia mi sono stato fatto fatta fatti un uno una ' +
    'insieme accompagnato accompagnata a parte').split(' '));
  const SEP = new Set(['e', 'ed', 'con', 'piu', 'poi', 'oppure', 'o', 'anche', ',', ';', '.']);

  // numeri scritti in lettere, anche composti ("centocinquanta", "duecentottanta")
  const UNITS = { zero: 0, un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9 };
  const TEENS = { dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18, diciannove: 19 };
  const TENS = { venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70, ottanta: 80, novanta: 90 };
  function below100(w) {
    if (w === '') return 0;
    if (w in UNITS) return UNITS[w];
    if (w in TEENS) return TEENS[w];
    for (const t in TENS) {
      if (w === t) return TENS[t];
      const stem = t.slice(0, -1); // vent, trent, ... (elisione: ventuno, trentotto)
      if (w.startsWith(t) && w.slice(t.length) in UNITS) return TENS[t] + UNITS[w.slice(t.length)];
      if (w.startsWith(stem) && (w.slice(stem.length) === 'uno' || w.slice(stem.length) === 'otto')) return TENS[t] + UNITS[w.slice(stem.length)];
    }
    return null;
  }
  function below1000(w) {
    const i = w.indexOf('cent');
    if (i < 0) return below100(w);
    const head = w.slice(0, i), tail = w.slice(i).replace(/^cento?/, '');
    const h = head === '' ? 1 : below100(head); const t = below100(tail);
    return h == null || t == null ? null : h * 100 + t;
  }
  function wordNum(w) {
    if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
    if (w === 'mezzo' || w === 'mezza') return 0.5;
    if (w === 'paio') return 2;
    if (w === 'mille') return 1000;
    const m = w.match(/^(.*?)mila(.*)$/);
    if (m) { const a = below1000(m[1]), b = below1000(m[2]); return a == null || b == null ? null : a * 1000 + b; }
    if (w.startsWith('mille')) { const b = below1000(w.slice(5)); return b == null ? null : 1000 + b; }
    return below1000(w);
  }

  // unità di misura: restituiscono i grammi dato il numero e l'alimento
  const U = {
    g: (n) => n, gr: (n) => n, grammo: (n) => n, grammi: (n) => n, grammy: (n) => n,
    kg: (n) => n * 1000, chilo: (n) => n * 1000, chili: (n) => n * 1000, kilo: (n) => n * 1000,
    etto: (n) => n * 100, etti: (n) => n * 100,
    ml: (n) => n, millilitri: (n) => n, cl: (n) => n * 10, centilitri: (n) => n * 10, litro: (n) => n * 1000, litri: (n) => n * 1000,
    cucchiaio: (n, f) => n * (f.t || 10), cucchiai: (n, f) => n * (f.t || 10), cucchiaiata: (n, f) => n * (f.t || 10),
    cucchiaino: (n, f) => n * Math.max(2, (f.t || 12) / 2.5), cucchiaini: (n, f) => n * Math.max(2, (f.t || 12) / 2.5),
    tazza: (n) => n * 200, tazze: (n) => n * 200, tazzina: (n) => n * 30, tazzine: (n) => n * 30,
    bicchiere: (n, f) => n * (f.p >= 100 && f.p <= 250 ? f.p : 200), bicchieri: (n, f) => n * (f.p >= 100 && f.p <= 250 ? f.p : 200),
    fetta: (n, f) => n * (f.s || f.u || 30), fette: (n, f) => n * (f.s || f.u || 30), fettina: (n, f) => n * (f.s || f.u || 25), fettine: (n, f) => n * (f.s || f.u || 25),
    vasetto: (n, f) => n * (f.u || 125), vasetti: (n, f) => n * (f.u || 125),
    scatoletta: (n, f) => n * (f.u || 80), scatolette: (n, f) => n * (f.u || 80),
    lattina: (n, f) => n * (f.liq && f.u ? f.u : 330), lattine: (n, f) => n * (f.liq && f.u ? f.u : 330), bottiglietta: (n, f) => n * (f.liq && f.u ? f.u : 500),
    confezione: (n, f) => n * (f.u || f.p), confezioni: (n, f) => n * (f.u || f.p), pacchetto: (n, f) => n * (f.u || f.p), pacchetti: (n, f) => n * (f.u || f.p),
    barretta: (n, f) => n * (f.u || 25), barrette: (n, f) => n * (f.u || 25),
    bustina: (n, f) => n * (f.u || 5), bustine: (n, f) => n * (f.u || 5),
    piatto: (n, f) => n * f.p, piatti: (n, f) => n * f.p, porzione: (n, f) => n * f.p, porzioni: (n, f) => n * f.p, piattino: (n, f) => n * f.p * 0.6,
    manciata: (n) => n * 30, manciate: (n) => n * 30, pugno: (n) => n * 30,
    pezzo: (n, f) => n * (f.u || f.p), pezzi: (n, f) => n * (f.u || f.p), spicchio: (n, f) => n * (f.u || 5), spicchi: (n, f) => n * (f.u || 5),
    misurino: (n, f) => n * (f.u || 30), misurini: (n, f) => n * (f.u || 30), scoop: (n, f) => n * (f.u || 30),
    filo: (n) => n * 5, goccio: (n) => n * 20, goccino: (n) => n * 20, spolverata: (n) => n * 5, pizzico: (n) => n * 1,
    quadratino: (n, f) => n * (f.u || 5), quadratini: (n, f) => n * (f.u || 5), cubetto: (n) => n * 10, cubetti: (n) => n * 10
  };

  const stem = t => t.length > 3 ? t.replace(/[aeiou]+$/, '').replace(/([cg])h$/, '$1') : t;

  function tokenize(text) {
    let s = norm(text)
      .replace(/(\d+)[,.](\d+)/g, '$1#$2')          // 1,5 -> 1#5 (decimale protetto)
      .replace(/(\d)\s*(g|gr|kg|ml|cl)\b/g, '$1 $2') // 80g -> 80 g
      .replace(/'/g, ' ')
      .replace(/[,;.:!?()\[\]"]/g, m => ' ' + (m === ';' || m === ',' ? ',' : '.') + ' ');
    return s.split(/\s+/).filter(Boolean).map(t => t.replace('#', '.'));
  }

  // prepara l'indice degli alimenti (la tabella e quelli creati da te)
  function buildIndex(foods, extra) {
    const idx = [];
    foods.forEach((f, fi) => {
      (f.aliases || [f.name]).forEach(a => {
        const toks = tokenize(a).filter(t => !FILLER.has(t) || SEP.has(t));
        if (toks.length) idx.push({ fi, toks, stems: toks.map(stem), len: toks.join('').length, bonus: f.b ? 1 : 0 });
      });
    });
    if (extra) for (const e of extra) idx.push(e);
    // per la ricerca veloce: le voci raggruppate per prima parola (e per la sua radice)
    const by = new Map();
    const put = (k, e) => { const l = by.get(k); if (l) l.push(e); else by.set(k, [e]); };
    idx.forEach(e => { put(e.toks[0], e); if (e.toks[0].length > 3 && e.stems[0] !== e.toks[0]) put('~' + e.stems[0], e); });
    idx.by = by;
    return idx;
  }

  // prova a far combaciare un sinonimo a partire dalla posizione i
  function tryMatch(tokens, i, entry) {
    let j = i, k = 0, exact = 0;
    const used = [];
    while (k < entry.toks.length) {
      while (j < tokens.length && FILLER.has(tokens[j]) && !SEP.has(tokens[j]) && j > i) j++;
      if (j >= tokens.length) return null;
      const t = tokens[j];
      if (t === entry.toks[k]) exact++;
      else if (!(t.length > 3 && entry.toks[k].length > 3 && stem(t) === entry.stems[k])) return null;
      used.push(j); j++; k++;
    }
    return { end: j, score: entry.toks.length * 100 + exact * 10 + entry.len / 100 + (entry.bonus || 0), used };
  }

  function parse(text, foods, index) {
    const tokens = tokenize(text);
    const kind = new Array(tokens.length).fill('w'); // w parola, f alimento, q quantità, s separatore
    const foodsFound = [];
    // 1. alimenti, il più lungo possibile, da sinistra a destra
    for (let i = 0; i < tokens.length; i++) {
      if (FILLER.has(tokens[i]) || SEP.has(tokens[i])) continue;
      let best = null;
      const ti = tokens[i], si = ti.length > 3 ? stem(ti) : null;
      const cand = index.by ? (index.by.get(ti) || []).concat(si ? (index.by.get('~' + si) || []) : [], si && si !== ti ? (index.by.get(si) || []) : [])
        : index;
      for (const e of cand) {
        if (e.toks[0] !== ti && !(si && e.toks[0].length > 3 && si === e.stems[0])) continue;
        const m = tryMatch(tokens, i, e);
        if (m && (!best || m.score > best.score)) best = Object.assign(m, { fi: e.fi });
      }
      if (best) {
        best.used.forEach(u => (kind[u] = 'f'));
        foodsFound.push({ fi: best.fi, start: i, end: best.end - 1 });
        i = best.end - 1;
      }
    }
    // 2. quantità ("80 grammi", "un etto e mezzo", "due fette")
    const qty = [];
    for (let i = 0; i < tokens.length; i++) {
      if (kind[i] !== 'w') continue;
      const n = wordNum(tokens[i]);
      if (n == null) {
        if (tokens[i] in U && (i === 0 || kind[i - 1] !== 'q')) { qty.push({ n: 1, unit: tokens[i], start: i, end: i }); kind[i] = 'q'; }
        continue;
      }
      let end = i, unit = null, val = n;
      if (i + 1 < tokens.length && kind[i + 1] === 'w' && tokens[i + 1] in U) { unit = tokens[i + 1]; end = i + 1; }
      if (tokens[end + 1] === 'e' && (tokens[end + 2] === 'mezzo' || tokens[end + 2] === 'mezza')) { val += 0.5; end += 2; }
      const isArticle = (tokens[i] === 'un' || tokens[i] === 'uno' || tokens[i] === 'una') && !unit;
      for (let k = i; k <= end; k++) kind[k] = 'q';
      qty.push({ n: val, unit, start: i, end, article: isArticle });
      i = end;
    }
    for (let i = 0; i < tokens.length; i++) if (kind[i] === 'w' && SEP.has(tokens[i])) kind[i] = 's';
    // 3. abbina ogni quantità all'alimento vicino nello stesso tratto di frase
    const between = (a, b, type) => { for (let k = a + 1; k < b; k++) if (kind[k] === type) return true; return false; };
    const items = foodsFound.map(f => ({ fi: f.fi, start: f.start, end: f.end, q: null }));
    const usedQ = new Set();
    items.forEach(it => { // prima: quantità subito prima dell'alimento
      let best = -1;
      qty.forEach((q, qi) => { if (!usedQ.has(qi) && q.end < it.start && !between(q.end, it.start, 's') && !between(q.end, it.start, 'f')) best = qi; });
      if (best >= 0) { it.q = qty[best]; usedQ.add(best); }
    });
    items.forEach(it => { // poi: quantità subito dopo ("riso 80 grammi")
      if (it.q) return;
      const qi = qty.findIndex((q, k) => !usedQ.has(k) && q.start > it.end && !q.article && !between(it.end, q.start, 's') && !between(it.end, q.start, 'f'));
      if (qi >= 0) { it.q = qty[qi]; usedQ.add(qi); }
    });
    // 4. grammi
    const out = items.map(it => {
      const f = foods[it.fi]; let g, est = false;
      const q = it.q;
      if (q && q.unit) g = U[q.unit](q.n, f);
      else if (q) {
        if (f.u && (q.n < 15 || (f.u < 5 && q.n <= 60))) g = q.n * f.u;
        else if (q.n < 15) { g = q.n * f.p; est = true; }
        else g = q.n;
      } else { g = f.u || f.p; est = true; }
      if (q && q.unit && /piatt|porzion/.test(q.unit)) est = true;
      return { fi: it.fi, g: Math.round(g), est, pos: it.start, unit: q && q.unit ? q.unit : null, n: q ? q.n : null };
    });
    // 5. parole rimaste senza alimento
    let cur = [], start = -1;
    const flush = () => { if (cur.length) out.push({ fi: null, label: cur.join(' '), g: 0, est: true, pos: start }); cur = []; start = -1; };
    for (let i = 0; i < tokens.length; i++) {
      if (kind[i] === 'w' && !FILLER.has(tokens[i]) && !/^\d/.test(tokens[i])) { if (start < 0) start = i; cur.push(tokens[i]); }
      else if (kind[i] !== 'w' || SEP.has(tokens[i])) flush();
    }
    flush();
    return out.sort((a, b) => a.pos - b.pos);
  }

  function macros(f, g) {
    const r = g / 100;
    return { kcal: Math.round(f.kcal * r), p: Math.round(f.pr * r * 10) / 10, c: Math.round(f.c * r * 10) / 10, f: Math.round(f.f * r * 10) / 10 };
  }

  function search(q, foods, limit) {
    const n = norm(q).trim(); if (!n) return [];
    const res = [];
    foods.forEach((f, fi) => {
      let best = 0;
      if (!f._s) f._s = (f.aliases || [f.name]).concat([f.name], f.brand ? [f.name + ' ' + f.brand, f.brand + ' ' + f.name] : []).map(a => norm(a).trim());
      f._s.forEach(an => {
        if (an === n) best = Math.max(best, 3); else if (an.startsWith(n)) best = Math.max(best, 2); else if (an.includes(n)) best = Math.max(best, 1);
      });
      if (best) res.push({ fi, best });
    });
    return res.sort((a, b) => b.best - a.best || (foods[a.fi].b ? 1 : 0) - (foods[b.fi].b ? 1 : 0) ||
      (foods[a.fi].b ? a.fi - b.fi : foods[a.fi].name.localeCompare(foods[b.fi].name, 'it'))).slice(0, limit || 30).map(r => r.fi);
  }

  return { parse, buildIndex, macros, search, norm, wordNum, tokenize, U, FILLER, SEP, stem };
})();
if (typeof module !== 'undefined') module.exports = NUTRI;
