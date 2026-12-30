// Platz fuer die Marken A und B: ganz in der eigenen Flaeche, neben den Namen, nie auf der anderen Marke.
import { randVon } from './daten.js';
import { aufSchirm } from './karte.js';

export const MARKE = 12, MARKE_KLEIN = 8.5; // Radius in Pixeln: ueblich und in winzigen Flaechen

// Jede Flaeche ist eine Liste von Ringen. Gewaehlte Sechsecke zaehlen einzeln, damit keine Marke auf einer Trennlinie sitzt.
const flaechen = (geo, ort) => ort.typ === 'bezirk' ? [geo.bezirke.find(b => b.nr === ort.nr).ringe] : ort.typ === 'ortsteil' ? [geo.ortsteile[ort.nr].ringe] : ort.typ === 'zellen' ? ort.ids.map(id => [randVon(id)]) : [];
const liegtIn = (ringe, x, y) => { let drin = false; for (const r of ringe) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[i], [bx, by] = r[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) drin = !drin; } return drin; };
const zumRand = (ringe, x, y) => { let best = 1e18; for (const r of ringe) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], dx = r[i][0] - ax, dy = r[i][1] - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0, a = x - ax - t * dx, b = y - ay - t * dy, q = a * a + b * b; if (q < best) best = q; } return Math.sqrt(best); };
const kasten = ringe => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of ringe) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };

// Punkte in der Flaeche als [x, y, Abstand zum Rand] in Metern. fenster: nur dieser Ausschnitt
function raster(teile, menge, fenster) {
  const punkte = [];
  for (const ringe of teile) {
    let [x0, y0, x1, y1] = kasten(ringe); if (fenster) { x0 = Math.max(x0, fenster[0]); y0 = Math.max(y0, fenster[1]); x1 = Math.min(x1, fenster[2]); y1 = Math.min(y1, fenster[3]); } if (x0 >= x1 || y0 >= y1) continue;
    const s = Math.sqrt((x1 - x0) * (y1 - y0) / Math.max(40, menge / teile.length)); let best = null;
    for (let y = y0 + s / 2; y < y1; y += s) for (let x = x0 + s / 2; x < x1; x += s) if (liegtIn(ringe, x, y)) { const p = [x, y, zumRand(ringe, x, y)]; punkte.push(p); if (!best || p[2] > best[2]) best = p; }
    for (let k = s / 2; best && k > s / 40; k /= 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = best[0] + a * k, y = best[1] + b * k; if (liegtIn(ringe, x, y)) { const q = zumRand(ringe, x, y); if (q > best[2]) punkte.push(best = [x, y, q]); } } // dickste Stelle genauer
  }
  return punkte;
}
const speicher = new Map();
const punkteIn = (geo, ort) => { const k = JSON.stringify([ort.typ, ort.nr, ort.ids]); if (!speicher.has(k)) { if (speicher.size > 30) speicher.clear(); speicher.set(k, raster(flaechen(geo, ort), 1400)); } return speicher.get(k); };
export const gleicherOrt = (a, b) => a.typ === b.typ && a.nr === b.nr && String([...(a.ids || [])].sort()) === String([...(b.ids || [])].sort());

// orte: [A, B]. frei: [x0,y0,x1,y1] sichtbarer Teil in Pixeln. zu: verdeckte Rechtecke. namen: aus namenLage. g: Groesse
// Antwort je Ort: {x, y: Meter, r: Pixel} oder null, wenn die Flaeche nicht zu sehen ist
export function setzeMarken(geo, orte, v, w, h, { frei = [0, 0, w, h], zu = [], namen = [], g = 1 } = {}) {
  const R = MARKE * g, K = MARKE_KLEIN * g, fertig = orte.map(() => null), wege = [];
  const fenster = [v.x + (frei[0] - w / 2) / v.s, v.y - (frei[3] - h / 2) / v.s, v.x + (frei[2] - w / 2) / v.s, v.y - (frei[1] - h / 2) / v.s];
  const abstand = (p, [x0, y0, x1, y1]) => Math.hypot(Math.max(x0 - p.px, 0, p.px - x1), Math.max(y0 - p.py, 0, p.py - y1));
  // Die kleinere Flaeche waehlt zuerst, die groessere kann ausweichen.
  const dicke = orte.map(o => punkteIn(geo, o).reduce((a, p) => Math.max(a, p[2]), 0));
  for (const nr of orte.map((_, i) => i).sort((a, b) => dicke[a] - dicke[b])) {
    const ort = orte[nr];
    const teile = flaechen(geo, ort), andere = flaechen(geo, orte[1 - nr] || { typ: 'stadt' }), eigen = namen.find(n => ort.typ === n.typ && ort.nr === n.nr);
    const bild = p => { const [px, py] = aufSchirm(v, w, h, p[0], p[1]); return { x: p[0], y: p[1], px, py, d: p[2] * v.s }; }, da = (p, r) => p.px - r >= frei[0] && p.px + r <= frei[2] && p.py - r >= frei[1] && p.py + r <= frei[3] && zu.every(q => abstand(p, q) >= r + 3);
    let alle = punkteIn(geo, ort).map(bild).filter(p => da(p, 0)); if (alle.length < 60) alle = alle.concat(raster(teile, 500, fenster).map(bild).filter(p => da(p, 0)));
    if (!alle.length) continue;
    const weg = r => p => fertig.every(m => !m || Math.hypot(p.px - m.px, p.py - m.py) >= r + m.r + 3), nur = (l, r) => l.filter(p => p.d >= r + 2 && da(p, r + 2) && weg(r)(p));
    // Liegt ein Ort im anderen, steht die Marke des groesseren ausserhalb des kleineren.
    const streng = l => l.filter(p => andere.every(f => !liegtIn(f, p.x, p.y) && zumRand(f, p.x, p.y) * v.s >= R + 2));
    const ohne = (l, n) => l.filter(p => n.every(q => abstand(p, q.feld) >= R + 3)), ganz = nur(alle, R), klar = streng(ganz), kreis = klar.length ? klar : ganz;
    const stufe = [ohne(kreis, namen), ohne(ganz, namen), eigen ? ohne(kreis, [eigen]) : [], kreis].find(l => l.length);
    let wahl, r = R;
    if (stufe) { // moeglichst direkt ueber dem eigenen Namen, sonst nahe der dicksten Stelle
      const dick = stufe.reduce((a, b) => (b.d > a.d ? b : a)), ziel = eigen ? { px: eigen.x, py: eigen.feld[1] - R - 5 } : dick, wert = p => Math.hypot(p.px - ziel.px, p.py - ziel.py) + 3 * Math.max(0, R + 7 - p.d);
      wahl = stufe.reduce((a, b) => (wert(b) < wert(a) ? b : a));
    } else { // winzige Flaeche: kleinere Scheibe auf die dickste Stelle
      const m = [alle.filter(p => da(p, K) && weg(K)(p)), alle.filter(weg(K))].find(l => l.length), nah = p => Math.min(...fertig.filter(Boolean).map(q => Math.hypot(p.px - q.px, p.py - q.py)));
      wahl = m ? m.reduce((a, b) => (Math.min(b.d, R) > Math.min(a.d, R) ? b : a)) : alle.reduce((a, b) => (nah(b) > nah(a) ? b : a)); r = Math.max(K, Math.min(R, wahl.d - 1));
    }
    fertig[nr] = { ...wahl, r, offen: da(wahl, r) }; wege[nr] = alle; // offen: nichts liegt ueber der Marke
  }
  const [m, n] = fertig; if (m && n && Math.hypot(m.px - n.px, m.py - n.py) < m.r + n.r + 3) [0, 1, 0].forEach(i => { // winzige Nachbarn: jede Marke rueckt in ihrer Flaeche von der anderen weg
    const q = fertig[1 - i], fern = p => Math.hypot(p.px - q.px, p.py - q.py); fertig[i] = { ...wege[i].reduce((a, b) => (fern(b) > fern(a) ? b : a)), r: K };
  });
  return fertig;
}
export const markenFeld = (m, v, w, h) => { const [x, y] = aufSchirm(v, w, h, m.x, m.y); return [x - m.r - 2, y - m.r - 2, x + m.r + 2, y + m.r + 2]; };
export function zeichneMarke(c, m, text, v, w, h) {
  if (!m) return; const [x, y] = aufSchirm(v, w, h, m.x, m.y);
  c.fillStyle = '#04192F'; c.beginPath(); c.arc(x, y, m.r + 1.5, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x, y, m.r, 0, 7); c.fill();
  c.fillStyle = '#062544'; c.font = `800 ${m.r * 1.25}px Archivo`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + m.r / 12);
}
