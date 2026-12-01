const { Linea } = require('./sim.js');
const run = (o, ore = 20000, risc = 2000) => { const l = new Linea(o); l.avanza(risc); l.iniziaStatistiche(); l.avanza(risc + ore); return l; };
let l = run({ wip: 12, cv: 0, seme: 1 });
console.log('1 tempi fissi, WIP 12: TH', l.throughput().toFixed(4), 'atteso 0,4000; capacità', l.capacita());
l = run({ wip: 8, cv: 1, seme: 2 });
console.log('2 Little WIP 8: TH x LT =', (l.throughput() * l.leadTime()).toFixed(3), 'atteso 8; TH', l.throughput().toFixed(4));
for (const w of [2, 4, 8, 12, 20]) { l = run({ wip: w, cv: 1, seme: 3 }, 40000); console.log('3 CV 1 WIP', w, 'TH', l.throughput().toFixed(4)); }
l = run({ wip: 20, cv: 1, seme: 4 }, 40000);
console.log('4 pezzi per macchina stazione 3:', l.macchine.filter(m => m.stazione === 2).map(m => m.lavorati).join(' '));
l = run({ wip: 20, cv: 0, seme: 5, medie: { M21: 10 } });
console.log('5 M21 lenta x2, tempi fissi: TH', l.throughput().toFixed(4), 'atteso 0,3000; capacità', l.capacita());
// bilancio dei pezzi ogni ora
l = new Linea({ wip: 10, cv: 1, seme: 6 }); l.avanza(3000);
let err = 0; for (const f of l.fotografie) { const tot = f.coda_1 + f.coda_2 + f.coda_3 + f.coda_4 + Object.keys(f).filter(k => k.startsWith('occupata_')).reduce((a, k) => a + f[k], 0); if (tot !== 10) err++; }
console.log('6 WIP conservato in', l.fotografie.length, 'fotografie, errori:', err);
