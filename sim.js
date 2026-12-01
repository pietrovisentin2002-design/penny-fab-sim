// Penny Fab Two - simulazione a eventi discreti di una linea CONWIP
// 4 stazioni, 11 macchine, tempi di lavorazione gamma con media e CV scelti.

(function (root) {
  'use strict';

  // generatore casuale con seme (mulberry32)
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function normale(r) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // gamma(k, theta) con il metodo di Marsaglia e Tsang
  function gamma(r, k, theta) {
    if (k < 1) return gamma(r, k + 1, theta) * Math.pow(r(), 1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v;
      do { x = normale(r); v = 1 + c * x; } while (v <= 0);
      v = v * v * v;
      const u = r();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v * theta;
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * theta;
    }
  }

  // durata di una lavorazione: media m, coefficiente di variazione cv
  function durata(r, m, cv) {
    if (cv <= 0) return m;
    const k = 1 / (cv * cv);
    return gamma(r, k, m / k);
  }

  // coda con priorità per gli eventi (min-heap sul tempo)
  class Eventi {
    constructor() { this.h = []; }
    get size() { return this.h.length; }
    push(e) {
      const h = this.h; h.push(e); let i = h.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (h[p].t <= h[i].t) break; [h[p], h[i]] = [h[i], h[p]]; i = p; }
    }
    pop() {
      const h = this.h, top = h[0], last = h.pop();
      if (h.length) {
        h[0] = last; let i = 0;
        for (;;) {
          const l = 2 * i + 1, rr = l + 1; let m = i;
          if (l < h.length && h[l].t < h[m].t) m = l;
          if (rr < h.length && h[rr].t < h[m].t) m = rr;
          if (m === i) break;
          [h[m], h[i]] = [h[i], h[m]]; i = m;
        }
      }
      return top;
    }
    peek() { return this.h[0]; }
  }

  const STAZIONI = [
    { nome: 'Stazione 1', macchine: ['M11'], media: 2 },
    { nome: 'Stazione 2', macchine: ['M21', 'M22'], media: 5 },
    { nome: 'Stazione 3', macchine: ['M31', 'M32', 'M33', 'M34', 'M35', 'M36'], media: 10 },
    { nome: 'Stazione 4', macchine: ['M41', 'M42'], media: 3 },
  ];

  class Linea {
    // opzioni: wip, cv, seme, medie {M11: 2, ...}
    constructor(o) {
      this.wip = o.wip; this.cv = o.cv; this.r = rng(o.seme || 1);
      this.t = 0; this.eventi = new Eventi();
      this.code = STAZIONI.map(() => []);
      this.macchine = [];
      STAZIONI.forEach((s, si) => s.macchine.forEach(nome => this.macchine.push({
        nome, stazione: si, media: (o.medie && o.medie[nome]) || s.media,
        occupata: false, pezzo: null, inizio: 0, fine: 0, entrati: 0, usciti: 0, lavorati: 0,
      })));
      this.completati = 0; this.sommaLead = 0;
      this.completatiStat = 0; this.sommaLeadStat = 0; this.tStat = 0;
      this.oraRegistrata = 0; this.fotografie = []; this.onMove = null;
      for (let i = 0; i < this.wip; i++) this.code[0].push({ id: i, partenza: 0 });
      this.assegna(0);
    }

    libere(si) { return this.macchine.filter(m => m.stazione === si && !m.occupata); }

    // finché ci sono pezzi in coda e macchine libere, una macchina libera a caso prende il primo pezzo
    assegna(si) {
      for (;;) {
        const lib = this.libere(si);
        if (!lib.length || !this.code[si].length) return;
        const m = lib[Math.floor(this.r() * lib.length)];
        const p = this.code[si].shift();
        m.occupata = true; m.pezzo = p; m.inizio = this.t;
        m.fine = this.t + durata(this.r, m.media, this.cv);
        m.entrati++;
        if (this.onMove) this.onMove({ tipo: 'inizio', stazione: si, m, t: this.t });
        this.eventi.push({ t: m.fine, m });
      }
    }

    fine(m) {
      const si = m.stazione, p = m.pezzo;
      m.occupata = false; m.pezzo = null; m.usciti++; m.lavorati++;
      const dopo = (si + 1) % STAZIONI.length;
      if (si === STAZIONI.length - 1) {
        // il pezzo finito rientra subito alla stazione 1: il WIP resta costante
        const lead = this.t - p.partenza;
        this.completati++; this.sommaLead += lead;
        if (this.t >= this.tStat) { this.completatiStat++; this.sommaLeadStat += lead; }
        p.partenza = this.t;
      }
      this.code[dopo].push(p);
      if (this.onMove) this.onMove({ tipo: 'fine', stazione: dopo, m, t: this.t });
      this.assegna(dopo);
      this.assegna(si);
    }

    // fotografia oraria della linea, con i pezzi entrati e usciti nell'ultima ora
    fotografa(ora) {
      const riga = { ora, wip: this.wip };
      this.code.forEach((c, i) => { riga['coda_' + (i + 1)] = c.length; });
      this.macchine.forEach(m => {
        riga['occupata_' + m.nome] = m.occupata ? 1 : 0;
        riga['trascorso_' + m.nome] = m.occupata ? +(ora - m.inizio).toFixed(3) : 0;
      });
      let th = 0;
      this.macchine.forEach(m => {
        riga['entra_' + m.nome] = m.entrati; riga['esce_' + m.nome] = m.usciti;
        if (m.stazione === STAZIONI.length - 1) th += m.usciti;
        m.entrati = 0; m.usciti = 0;
      });
      riga.throughput = th;
      this.fotografie.push(riga);
    }

    // avanza la simulazione fino al tempo tFine
    avanza(tFine) {
      while (this.eventi.size && this.eventi.peek().t <= tFine) {
        const e = this.eventi.pop();
        while (this.oraRegistrata + 1 <= e.t) { this.oraRegistrata++; this.t = this.oraRegistrata; this.fotografa(this.oraRegistrata); }
        this.t = e.t;
        this.fine(e.m);
      }
      while (this.oraRegistrata + 1 <= tFine) { this.oraRegistrata++; this.fotografa(this.oraRegistrata); }
      this.t = tFine;
    }

    // statistiche dal tempo di riscaldamento in poi
    iniziaStatistiche() { this.tStat = this.t; this.completatiStat = 0; this.sommaLeadStat = 0; this.macchine.forEach(m => { m.lavorati = 0; }); }
    throughput() { const d = this.t - this.tStat; return d > 0 ? this.completatiStat / d : 0; }
    leadTime() { return this.completatiStat ? this.sommaLeadStat / this.completatiStat : 0; }
    pezziInLinea() { return this.code.reduce((a, c) => a + c.length, 0) + this.macchine.filter(m => m.occupata).length; }
    capacita() { return Math.min(...STAZIONI.map((s, si) => this.macchine.filter(m => m.stazione === si).reduce((a, m) => a + 1 / m.media, 0))); }
  }

  root.PennyFab = { Linea, STAZIONI, rng };
  if (typeof module !== 'undefined') module.exports = root.PennyFab;
})(typeof window !== 'undefined' ? window : globalThis);
