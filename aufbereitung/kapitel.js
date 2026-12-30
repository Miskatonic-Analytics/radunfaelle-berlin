// Rechnet jede Zahl der vier Kapitel aus den Rohdaten. Aufruf: node aufbereitung/kapitel.js [Rohdatenordner]
// "schwer" heisst hier immer: schwer verletzt oder getoetet. Orte werden weder benannt noch ausgeliefert.
const fs = require('fs'), path = require('path'), { leseBerlin } = require('./lesen.js');
const wurzel = path.join(__dirname, '..'), { alle } = leseBerlin(process.argv[2] || path.join(wurzel, 'rohdaten'));
const rad = alle.filter(u => u.rad), S = rad.filter(u => u.schwer), R = 50;

// Nachbarn im Umkreis ueber ein Gitter mit Kantenlaenge R
const gitter = p => { const g = new Map(); p.forEach((u, i) => { const k = Math.floor(u.x / R) + ',' + Math.floor(u.y / R); g.has(k) ? g.get(k).push(i) : g.set(k, [i]); }); return g; };
const nahe = (p, g, u) => { const a = Math.floor(u.x / R), b = Math.floor(u.y / R), r = []; for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const j of g.get((a + i) + ',' + (b + k)) || []) if ((p[j].x - u.x) ** 2 + (p[j].y - u.y) ** 2 <= R * R) r.push(j); return r; };

// Kapitel 1: Beteiligte bei schweren Radunfaellen
const nurRadFuss = u => !u.pkw && !u.lkw && !u.krad && !u.sonst;
const wer = { alle: S.length, radFuss: S.filter(nurRadFuss).length, pkw: S.filter(u => u.pkw).length };
wer.andere = wer.alle - wer.radFuss - wer.pkw;

// Kapitel 2: Gab es im Umkreis von 50 Metern vorher schon einen schweren oder ueberhaupt einen Radunfall?
const neu = S.filter(u => u.jahr === 2025), vs = S.filter(u => u.jahr < 2025), va = rad.filter(u => u.jahr < 2025), gs = gitter(vs), ga = gitter(va);
const wo = { alle: neu.length, ohneSchweren: neu.filter(u => !nahe(vs, gs, u).length).length, ohneJeden: neu.filter(u => !nahe(va, ga, u).length).length };

// Kapitel 3: die 50 Kreise mit den meisten schweren Unfaellen vorher, und was dort nachher war
const gS = gitter(S), N = S.map(u => nahe(S, gS, u));
function fuenfzig(vorher) { // vorher: je Unfall true/false
  const frei = vorher.slice(), c = N.map((l, i) => vorher[i] ? l.filter(j => vorher[j]).length : -1); let v = 0, n = 0;
  for (let k = 0; k < 50; k++) {
    let i = 0; for (let j = 1; j < c.length; j++) if (c[j] > c[i]) i = j;
    v += c[i]; n += N[i].filter(j => !vorher[j]).length;
    for (const j of N[i]) if (frei[j]) { frei[j] = false; for (const q of N[j]) if (vorher[q]) c[q]--; }
  }
  return [v, n];
}
const echt = S.map(u => u.jahr <= 2021); let saat = 20261230;
const zufall = () => { saat = (saat + 0x6D2B79F5) | 0; let t = Math.imul(saat ^ (saat >>> 15), 1 | saat); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mischen = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const orte = { echt: fuenfzig(echt), stadt: [echt.filter(Boolean).length, echt.filter(x => !x).length], gemischt: Array.from({ length: 200 }, () => fuenfzig(mischen(echt))) };

// Kapitel 4: Anstieg 2025 und Erfassung. Amtliche Radunfaelle: Amt fuer Statistik Berlin-Brandenburg, H I 2 - j/24 und j/25, Tabelle 2.7
const AMT = { 2024: 4950, 2025: 5133 }, je = j => rad.filter(u => u.jahr === j).length;
const erfassung = { atlas: [je(2024), je(2025)], amt: [AMT[2024], AMT[2025]] };
erfassung.mehr = erfassung.atlas[1] - erfassung.atlas[0];
erfassung.beiGleicherErfassung = Math.round(AMT[2025] * erfassung.atlas[0] / AMT[2024]);
erfassung.durchErfassung = erfassung.atlas[1] - erfassung.beiGleicherErfassung;

// Anmerkungen im Erkunden
const z = (l, a, b) => l.filter(u => u.schwer && u.jahr >= a && u.jahr <= b).length, ohne = alle.filter(u => !u.rad);
const innen = rad.filter(u => u.bezirk <= 2), aussen = rad.filter(u => u.bezirk > 2);
const notiz = { schwer: [z(rad, 2018, 2020), z(rad, 2023, 2025)], schwerOhneRad: [z(ohne, 2018, 2020), z(ohne, 2023, 2025)], innen: [innen.filter(u => u.schwer).length, innen.length], aussen: [aussen.filter(u => u.schwer).length, aussen.length] };

const mittel = orte.gemischt.map(([v, n]) => 100 * (n / v - 1)).sort((a, b) => a - b);
fs.writeFileSync(path.join(wurzel, 'seite/daten/kapitel.json'), JSON.stringify({ wer, wo, orte, erfassung, notiz }));
console.log({ wer, wo, echt: orte.echt, stadt: orte.stadt, erfassung, notiz }, 'gemischt: vorher', orte.gemischt.reduce((s, x) => s + x[0], 0) / 200, 'nachher', orte.gemischt.reduce((s, x) => s + x[1], 0) / 200, 'Mittel %', mittel.reduce((s, x) => s + x, 0) / 200, '95 %', mittel[5], mittel[194]);
