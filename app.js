(function () {
  'use strict';
  const { Linea, STAZIONI } = window.PennyFab;
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const fmt = (v, d) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

  // --- tabella dei tempi medi
  const nominali = {};
  STAZIONI.forEach(s => s.macchine.forEach(m => { nominali[m] = s.media; }));
  const tab = $('tempi');
  STAZIONI.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<th>' + s.nome + '</th>' + s.macchine.map(m => '<td>' + m + ' <input type="number" step="0.1" min="0.1" data-m="' + m + '" value="' + s.media + '"></td>').join('');
    tab.appendChild(tr);
  });
  const leggiMedie = () => { const o = {}; tab.querySelectorAll('input').forEach(i => { o[i.dataset.m] = Math.max(0.1, parseFloat(i.value) || nominali[i.dataset.m]); }); return o; };
  const segnaDegradate = () => tab.querySelectorAll('input').forEach(i => i.parentElement.classList.toggle('degradata', parseFloat(i.value) !== nominali[i.dataset.m]));

  // --- disegno della linea
  const svg = $('linea');
  const el = (tag, attr, parent) => { const e = document.createElementNS(NS, tag); for (const k in attr) e.setAttribute(k, attr[k]); (parent || svg).appendChild(e); return e; };
  const colB = [20, 250, 480, 730], colM = [125, 355, 585, 835], cy = 200, mw = 100, mh = 34;
  const posM = {};
  STAZIONI.forEach((s, si) => { const n = s.macchine.length, gap = 52; s.macchine.forEach((m, k) => { posM[m] = { x: colM[si], y: cy - (n - 1) * gap / 2 + k * gap - mh / 2 }; }); });
  const defs = el('defs', {});
  const mk = el('marker', { id: 'f', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
  el('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#555' }, mk);
  STAZIONI.forEach((s, si) => {
    el('text', { x: colB[si] + 40 + (colM[si] - colB[si] + mw - 80) / 2, y: 20, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }).textContent = s.nome;
    s.macchine.forEach(m => {
      const p = posM[m];
      el('line', { x1: colB[si] + 80, y1: cy, x2: p.x, y2: p.y + mh / 2, stroke: '#999', 'marker-end': 'url(#f)' });
      const nx = colB[(si + 1) % 4];
      if (si < 3) el('line', { x1: p.x + mw, y1: p.y + mh / 2, x2: nx, y2: cy, stroke: '#999', 'marker-end': 'url(#f)' });
      else el('polyline', { points: (p.x + mw) + ',' + (p.y + mh / 2) + ' 950,' + (p.y + mh / 2) + ' 950,385 60,385 60,' + (cy + 30), fill: 'none', stroke: '#999', 'stroke-dasharray': '4 4', 'marker-end': 'url(#f)' });
    });
  });
  const vistaB = colB.map((x, i) => {
    el('rect', { x, y: cy - 30, width: 80, height: 60, fill: '#fff', stroke: '#444' });
    el('text', { x: x + 6, y: cy - 16, 'font-size': 12, fill: '#555' }).textContent = 'B' + (i + 1);
    const n = el('text', { x: x + 40, y: cy + 14, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 600, fill: '#222' });
    return n;
  });
  const vistaM = {};
  Object.entries(posM).forEach(([m, p]) => {
    const r = el('rect', { x: p.x, y: p.y, width: mw, height: mh, fill: '#fff', stroke: '#444' });
    const bar = el('rect', { x: p.x, y: p.y + mh - 5, width: 0, height: 5, fill: '#222' });
    const t = el('text', { x: p.x + 8, y: p.y + 22, 'font-size': 13, fill: '#222' });
    t.textContent = m;
    const tm = el('text', { x: p.x + mw - 6, y: p.y + 22, 'font-size': 11, 'text-anchor': 'end', fill: '#666' });
    vistaM[m] = { r, bar, tm };
  });
  el('text', { x: 500, y: 378, 'text-anchor': 'middle', 'font-size': 12, fill: '#777' }).textContent = 'il pezzo finito rientra nella coda B1';

  // --- grafico
  const cv = $('grafico'), g = cv.getContext('2d');
  function grafico(l) {
    const W = cv.width, H = cv.height, pad = 36;
    g.clearRect(0, 0, W, H);
    const f = l.fotografie.slice(-2000), n = f.length;
    const ymax = Math.max(0.5, Math.ceil(l.capacita() * 10 + 1) / 10);
    g.strokeStyle = '#ddd'; g.fillStyle = '#666'; g.font = '11px Arial'; g.lineWidth = 1;
    for (let v = 0; v <= ymax + 1e-9; v += 0.1) { const y = H - pad - v / ymax * (H - 2 * pad); g.beginPath(); g.moveTo(pad, y); g.lineTo(W - 10, y); g.stroke(); g.fillText(fmt(v, 1), 4, y + 4); }
    if (n < 2) return;
    const cap = l.capacita(), yc = H - pad - cap / ymax * (H - 2 * pad);
    g.setLineDash([5, 4]); g.strokeStyle = '#999'; g.beginPath(); g.moveTo(pad, yc); g.lineTo(W - 10, yc); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#777'; g.fillText('capacità ' + fmt(cap, 3), W - 110, yc - 5);
    const k = 24, pts = [];
    let s = 0; for (let i = 0; i < n; i++) { s += f[i].throughput; if (i >= k) s -= f[i - k].throughput; if (i >= k - 1) pts.push([l.fotografie.length - n + i + 1, s / k]); }
    if (!pts.length) return;
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    g.strokeStyle = '#1f4e8c'; g.lineWidth = 1.5; g.beginPath();
    pts.forEach(([t, v], i) => { const x = pad + (t - t0) / Math.max(1, t1 - t0) * (W - pad - 10), y = H - pad - v / ymax * (H - 2 * pad); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
    g.fillStyle = '#666'; g.fillText(fmt(t0, 0) + ' h', pad, H - 12); g.fillText(fmt(t1, 0) + ' h', W - 60, H - 12);
  }

  // --- simulazione
  let linea, attiva = false, statAvviate = false, ultimo = null;
  function nuova() {
    segnaDegradate();
    linea = new Linea({ wip: Math.max(1, parseInt($('wip').value) || 1), cv: parseFloat($('cv').value), seme: parseInt($('seme').value) || 1, medie: leggiMedie() });
    statAvviate = false; disegna();
  }
  function disegna() {
    const l = linea;
    l.code.forEach((c, i) => { vistaB[i].textContent = c.length; });
    l.macchine.forEach(m => {
      const v = vistaM[m.nome];
      v.r.setAttribute('fill', m.occupata ? '#d9d9d9' : '#fff');
      const fr = m.occupata ? Math.min(1, (l.t - m.inizio) / (m.fine - m.inizio)) : 0;
      v.bar.setAttribute('width', fr * mw);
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
    } else { ['s-th', 's-lt', 's-little'].forEach(id => { $(id).textContent = statAvviate ? '–' : 'in riscaldamento'; }); }
    grafico(l);
  }
  function passo(ts) {
    if (attiva) {
      const dt = ultimo === null ? 0 : Math.min(0.1, (ts - ultimo) / 1000);
      const risc = Math.max(0, parseFloat($('riscaldamento').value) || 0);
      let tNuovo = linea.t + dt * parseFloat($('velocita').value);
      if (!statAvviate && tNuovo >= risc) { linea.avanza(risc); linea.iniziaStatistiche(); statAvviate = true; }
      linea.avanza(tNuovo);
      disegna();
    }
    ultimo = ts;
    requestAnimationFrame(passo);
  }

  $('avvia').onclick = () => { attiva = !attiva; $('avvia').textContent = attiva ? 'Pausa' : 'Avvia'; };
  $('reimposta').onclick = () => { attiva = false; $('avvia').textContent = 'Avvia'; nuova(); };
  $('nominali').onclick = () => { tab.querySelectorAll('input').forEach(i => { i.value = nominali[i.dataset.m]; }); segnaDegradate(); };
  $('degrada').onclick = () => {
    const inp = [...tab.querySelectorAll('input')];
    inp.forEach(i => { i.value = nominali[i.dataset.m]; });
    const n = 1 + Math.floor(Math.random() * 3);
    inp.sort(() => Math.random() - 0.5).slice(0, n).forEach(i => { i.value = (nominali[i.dataset.m] * (1.3 + Math.random() * 0.7)).toFixed(1); });
    segnaDegradate();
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
  tab.addEventListener('input', segnaDegradate);
  nuova();
  requestAnimationFrame(passo);
})();
