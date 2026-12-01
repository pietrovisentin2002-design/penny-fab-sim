# Penny Fab Two – simulazione CONWIP

Simulazione a eventi discreti della linea Penny Fab Two, che gira direttamente nel browser.

- 4 stazioni, 11 macchine: 1 da 2 h, 2 da 5 h, 6 da 10 h, 2 da 3 h.
- Gestione CONWIP: il numero di pezzi in linea resta uguale al WIP.
- Tempi di lavorazione gamma con media della macchina e CV scelto; con CV 0 i tempi sono fissi.
- Macchina libera scelta a caso tra quelle della stazione.
- Fotografie orarie scaricabili in CSV, con le stesse colonne del dataset: code, macchine occupate e da quanto, pezzi entrati e usciti da ogni macchina, throughput.

## Uso

Aprire `index.html` nel browser, scegliere WIP, CV, seme e tempi medi, poi «Reimposta» e «Avvia».

## Verifiche

| Prova | Atteso | Ottenuto |
|---|---|---|
| Tempi fissi, WIP 12 | 0,400 pezzi/h | 0,400 |
| Legge di Little, WIP 8, CV 1 | 8,00 pezzi | 8,00 |
| M21 al doppio del tempo, tempi fissi | 0,300 pezzi/h | 0,300 |
| Pezzi lavorati dalle 6 macchine della stazione 3 | uguali | entro ±2% |
| Pezzi in linea in ogni fotografia oraria | sempre uguali al WIP | 0 errori su 3000 ore |

Le prove si ripetono con `node test.js`.
