(function () {
  'use strict';
  const { Linea, STAZIONI } = window.PennyFab;
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const ACC = '#ff9f1c', BIANCO = '#f2f2f2', GRIGIO = '#6b6b6b';
  const fmt = (v, d) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

  // tempi medi
  const nominali = {};
  STAZIONI.forEach(s => s.macchine.forEach(m => { nominali[m] = s.media; }));
  const tab = $('tempi');
  STAZIONI.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<th>' + s.nome + '</th>' + s.macchine.map(m => '<td>' + m + '<input type="number" step="0.1" min="0.1" data-m="' + m + '" value="' + s.media + '"></td>').join('');
    tab.appendChild(tr);
  });
  const ingressi = () => [...tab.querySelectorAll('input')];
  const leggiMedie = () => { const o = {}; ingressi().forEach(i => { o[i.dataset.m] = Math.max(0.1, parseFloat(i.value) || nominali[i.dataset.m]); }); return o; };
  const segnaDegradate = () => ingressi().forEach(i => i.parentElement.classList.toggle('degradata', parseFloat(i.value) !== nominali[i.dataset.m]));

  // schema
  const svg = $('linea');
  const el = (tag, attr, parent) => { const e = document.createElementNS(NS, tag); for (const k in attr) e.setAttribute(k, attr[k]); (parent || svg).appendChild(e); return e; };
  const colB = [24, 252, 480, 728], colM = [128, 356, 584, 832], cy = 205, bw = 80, bh = 80, mw = 96, mh = 32, xr = 944, yr = 400;
  const posM = {};
  STAZIONI.forEach((s, si) => { const n = s.macchine.length, gap = 50; s.macchine.forEach((m, k) => { posM[m] = { x: colM[si], y: cy - (n - 1) * gap / 2 + k * gap - mh / 2 }; }); });
  const defs = el('defs', {});
  const mk = el('marker', { id: 'f', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
  el('path', { d: 'M0 0 L10 5 L0 10 z', fill: GRIGIO }, mk);

  const percorsi = {};
  const ingressoB = si => si === 0 ? [colB[0] + bw / 2, cy + bh / 2] : [colB[si], cy];
  STAZIONI.forEach((s, si) => {
    el('text', { x: (colB[si] + colM[si] + mw) / 2, y: 26, 'text-anchor': 'middle', 'font-size': 13, fill: GRIGIO }).textContent = s.nome;
    s.macchine.forEach(m => {
      const p = posM[m], ym = p.y + mh / 2;
      const a = [[colB[si] + bw, cy], [p.x, ym]];
      let b;
      if (si < 3) b = [[p.x + mw, ym], [colB[si + 1], cy]];
      else b = [[p.x + mw, ym], [xr, ym], [xr, yr], [colB[0] + bw / 2, yr], ingressoB(0)];
      percorsi[m] = { a, b };
      el('polyline', { points: a.map(q => q.join(',')).join(' '), fill: 'none', stroke: GRIGIO, 'stroke-width': 1, 'marker-end': 'url(#f)' });
      el('polyline', { points: b.map(q => q.join(',')).join(' '), fill: 'none', stroke: GRIGIO, 'stroke-width': 1, 'stroke-dasharray': si < 3 ? 'none' : '3 4', 'marker-end': 'url(#f)' });
    });
  });

  const vistaB = colB.map((x, i) => {
    el('rect', { x, y: cy - bh / 2, width: bw, height: bh, fill: '#000', stroke: BIANCO, 'stroke-width': 1.2 });
    el('text', { x: x + 6, y: cy - bh / 2 + 15, 'font-size': 11, fill: GRIGIO }).textContent = 'B' + (i + 1);
    const n = el('text', { x: x + bw - 6, y: cy - bh / 2 + 15, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'end', fill: BIANCO });
    const g = el('g', {});
    const punti = [];
    for (let k = 0; k < 20; k++) punti.push(el('circle', { cx: x + 12 + (k % 5) * 14, cy: cy - bh / 2 + 30 + Math.floor(k / 5) * 13, r: 4.5, fill: ACC, visibility: 'hidden' }, g));
    return { n, punti };
  });
  const vistaM = {};
  Object.entries(posM).forEach(([m, p]) => {
    const r = el('rect', { x: p.x, y: p.y, width: mw, height: mh, fill: '#000', stroke: BIANCO, 'stroke-width': 1.2 });
    const bar = el('rect', { x: p.x, y: p.y + mh - 3, width: 0, height: 3, fill: ACC });
    el('text', { x: p.x + 8, y: p.y + 21, 'font-size': 13, fill: BIANCO }).textContent = m;
    const tm = el('text', { x: p.x + mw - 22, y: p.y + 21, 'font-size': 10, 'text-anchor': 'end', fill: ACC });
    const dot = el('circle', { cx: p.x + mw - 12, cy: p.y + mh / 2 - 1, r: 5, fill: ACC, visibility: 'hidden' });
    vistaM[m] = { r, bar, tm, dot };
  });

  // pezzi in movimento
  const strato = el('g', {});
  let voli = [];
  const lunghezza = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  function punto(pts, f) {
    let d = f * lunghezza(pts);
    for (let i = 1; i < pts.length; i++) {
      const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= s || i === pts.length - 1) { const u = s ? Math.min(1, d / s) : 1; return [pts[i - 1][0] + u * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + u * (pts[i][1] - pts[i - 1][1])]; }
      d -= s;
    }
  }
  function aggiungiVolo(pts, inizio) {
    if (voli.length > 120) return;
    const dur = Math.min(1100, 160 + lunghezza(pts) * 0.9);
    voli.push({ pts, inizio, dur, c: el('circle', { r: 5, fill: ACC, visibility: 'hidden' }, strato) });
  }
  function muoviVoli(ora) {
    voli = voli.filter(v => {
      const f = (ora - v.inizio) / v.dur;
      if (f >= 1) { v.c.remove(); return false; }
      if (f < 0) return true;
      const [x, y] = punto(v.pts, f);
      v.c.setAttribute('cx', x); v.c.setAttribute('cy', y); v.c.setAttribute('visibility', 'visible');
      return true;
    });
  }
  function svuotaVoli() { voli.forEach(v => v.c.remove()); voli = []; }

  // grafico
  const cv = $('grafico'), g = cv.getContext('2d');
  function grafico(l) {
    const W = cv.width, H = cv.height, pad = 36;
    g.clearRect(0, 0, W, H);
    const tutte = l.fotografie, f = tutte.slice(-2000), n = f.length;
    const cap = l.capacita(), ymax = Math.max(0.5, Math.ceil(cap * 10 + 1) / 10);
    const Y = v => H - pad - v / ymax * (H - 2 * pad);
    g.font = '11px -apple-system, Helvetica Neue, Arial'; g.lineWidth = 1;
    for (let v = 0; v <= ymax + 1e-9; v += 0.1) { g.strokeStyle = '#1e1e1e'; g.beginPath(); g.moveTo(pad, Y(v)); g.lineTo(W - 10, Y(v)); g.stroke(); g.fillStyle = '#777'; g.fillText(fmt(v, 1), 6, Y(v) + 4); }
    g.setLineDash([4, 4]); g.strokeStyle = '#bbb'; g.beginPath(); g.moveTo(pad, Y(cap)); g.lineTo(W - 10, Y(cap)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#bbb'; g.fillText('capacità ' + fmt(cap, 3), W - 98, Y(cap) - 6);
    const k = 24, pts = [];
    let s = 0; for (let i = 0; i < n; i++) { s += f[i].throughput; if (i >= k) s -= f[i - k].throughput; if (i >= k - 1) pts.push([tutte.length - n + i + 1, s / k]); }
    if (pts.length < 2) return;
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    g.strokeStyle = ACC; g.lineWidth = 1.6; g.beginPath();
    pts.forEach(([t, v], i) => { const x = pad + (t - t0) / Math.max(1, t1 - t0) * (W - pad - 10); i ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v)); });
    g.stroke();
    g.fillStyle = '#777'; g.fillText(fmt(t0, 0) + ' h', pad, H - 12); g.fillText(fmt(t1, 0) + ' h', W - 60, H - 12);
  }

  // simulazione
  let linea, attiva = false, statAvviate = false, ultimo = null, tPrima = 0, oraFrame = 0;
  function nuova() {
    segnaDegradate(); svuotaVoli();
    linea = new Linea({ wip: Math.max(1, parseInt($('wip').value) || 1), cv: parseFloat($('cv').value), seme: parseInt($('seme').value) || 1, medie: leggiMedie() });
    linea.onMove = ev => {
      if (!attiva) return;
      const vel = parseFloat($('velocita').value);
      if (vel > 200) return;
      const inizio = oraFrame + (ev.t - tPrima) / vel * 1000;
      aggiungiVolo(ev.tipo === 'inizio' ? percorsi[ev.m.nome].a : percorsi[ev.m.nome].b, inizio);
    };
    statAvviate = false; disegna();
  }
  function disegna() {
    const l = linea;
    l.code.forEach((c, i) => {
      vistaB[i].n.textContent = c.length;
      vistaB[i].punti.forEach((p, k) => p.setAttribute('visibility', k < c.length ? 'visible' : 'hidden'));
    });
    l.macchine.forEach(m => {
      const v = vistaM[m.nome];
      v.dot.setAttribute('visibility', m.occupata ? 'visible' : 'hidden');
      v.bar.setAttribute('width', m.occupata ? Math.min(1, (l.t - m.inizio) / (m.fine - m.inizio)) * mw : 0);
      v.tm.textContent = m.media !== nominali[m.nome] ? fmt(m.media, 1) + ' h' : '';
    });
    $('s-tempo').textContent = fmt(l.t, 0) + ' h';
    $('s-completati').textContent = fmt(l.completati, 0);
    $('s-cap').textContent = fmt(l.capacita(), 3) + ' pezzi/h';
    $('s-pezzi').textContent = l.pezziInLinea();
    if (statAvviate && l.completatiStat > 0) {
      const th = l.throughput(), lt = l.leadTime();
      $('s-th').textContent = fmt(th, 3) + ' pezzi/h';
      $('s-lt').textContent = fmt(lt, 1) + ' h';
      $('s-little').textContent = fmt(th * lt, 2) + ' pezzi';
    } else ['s-th', 's-lt', 's-little'].forEach(id => { $(id).textContent = statAvviate ? '–' : 'riscaldamento'; });
    grafico(l);
  }
  function passo(ts) {
    if (attiva) {
      const dt = ultimo === null ? 0 : Math.min(0.1, (ts - ultimo) / 1000);
      const risc = Math.max(0, parseFloat($('riscaldamento').value) || 0);
      const tNuovo = linea.t + dt * parseFloat($('velocita').value);
      tPrima = linea.t; oraFrame = ts;
      if (!statAvviate && tNuovo >= risc) { linea.avanza(risc); linea.iniziaStatistiche(); statAvviate = true; }
      linea.avanza(tNuovo);
      disegna();
    }
    muoviVoli(ts);
    ultimo = ts;
    requestAnimationFrame(passo);
  }

  const ferma = () => { attiva = false; $('avvia').textContent = 'Avvia'; };
  $('avvia').onclick = () => { attiva = !attiva; $('avvia').textContent = attiva ? 'Pausa' : 'Avvia'; };
  $('reimposta').onclick = () => { ferma(); nuova(); };
  $('nominali').onclick = () => { ingressi().forEach(i => { i.value = nominali[i.dataset.m]; }); ferma(); nuova(); };
  $('degrada').onclick = () => {
    const inp = ingressi();
    inp.forEach(i => { i.value = nominali[i.dataset.m]; });
    const n = 1 + Math.floor(Math.random() * 3);
    inp.sort(() => Math.random() - 0.5).slice(0, n).forEach(i => { i.value = (nominali[i.dataset.m] * (1.3 + Math.random() * 0.7)).toFixed(1); });
    ferma(); nuova();
  };
  $('csv').onclick = () => {
    const f = linea.fotografie; if (!f.length) return;
    const cols = Object.keys(f[0]);
    const testo = [cols.join(',')].concat(f.map(r => cols.map(c => r[c]).join(','))).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([testo], { type: 'text/csv' }));
    a.download = 'penny_fab_wip' + linea.wip + '_cv' + linea.cv + '.csv';
    a.click();
  };
  ['wip', 'cv', 'seme', 'riscaldamento'].forEach(id => $(id).addEventListener('change', () => { ferma(); nuova(); }));
  tab.addEventListener('change', () => { ferma(); nuova(); });
  nuova();
  requestAnimationFrame(passo);
})();
