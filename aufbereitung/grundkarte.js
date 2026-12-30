// Berliner Geodaten -> reduzierte Grundkarte und Ortsverzeichnis.
// Aufruf: node aufbereitung/grundkarte.js [Rohdatenordner]
// Koordinaten: Meter ab 13,0 Grad Ost / 52,3 Grad Nord, als ganze Zahlen; Linien als Anfangspunkt plus Schritte.
const fs = require('fs'), path = require('path');
const wurzel = path.join(__dirname, '..'), roh = path.join(process.argv[2] || path.join(wurzel, 'rohdaten'), 'geo');
const KX = 111320 * Math.cos(52.52 * Math.PI / 180), KY = 111320;
const m = ([x, y]) => [(x - 13) * KX, (y - 52.3) * KY];
const lies = n => JSON.parse(fs.readFileSync(path.join(roh, n + '.json'))).features;

function vereinfachen(p, tol) { // Douglas-Peucker
  if (p.length < 3) return p;
  const behalten = new Uint8Array(p.length); behalten[0] = behalten[p.length - 1] = 1;
  const st = [[0, p.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let max = 0, idx = -1;
    const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const t = l ? Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / l)) : 0;
      const d = Math.hypot(p[i][0] - ax - t * dx, p[i][1] - ay - t * dy);
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) { behalten[idx] = 1; st.push([a, idx], [idx, b]); }
  }
  return p.filter((_, i) => behalten[i]);
}
const packen = p => { const r = []; let x = 0, y = 0; for (const q of p) { const a = Math.round(q[0]), b = Math.round(q[1]); r.push(a - x, b - y); x = a; y = b; } return r; };
const flaeche = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
// Alle Flaechen einer Form; Sammelformen werden zerlegt, Linien und Punkte haben keine Flaeche.
const flaechen = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : g.type === 'GeometryCollection' ? g.geometries.flatMap(flaechen) : [];
const ringe = (f, tol, min) => flaechen(f.geometry)
  .flatMap(poly => { const r = poly.map(r => r.map(m)); return flaeche(r[0]) < min ? [] : r.filter((x, i) => !i || flaeche(x) > min).map(r => vereinfachen(r, tol)).filter(r => r.length > 3).map(packen); });

const wasser = lies('wasser').map(f => ringe(f, 5, 8000)).filter(r => r.length);
const GRUEN = ['Wald', 'Park / Grünfläche', 'Friedhof', 'Brachfläche, wiesenartiger Vegetationsbestand'];
const gruen = lies('gruen').filter(f => GRUEN.includes(f.properties.nutzung)).map(f => ringe(f, 14, 15000)).filter(r => r.length);
const bezirke = lies('bezirke').map(f => ({ name: f.properties.namgem, nr: +f.properties.gem, ringe: ringe(f, 8, 50000) })).sort((a, b) => a.nr - b.nr);
const ortsteile = lies('ortsteile').map(f => ({ name: f.properties.nam, bezirk: +f.properties.sch.slice(6, 8), ringe: ringe(f, 8, 20000) }))
  .sort((a, b) => a.bezirk - b.bezirk || a.name.localeCompare(b.name, 'de')); // gleiche Reihenfolge wie in unfaelle.js
const land = lies('land').flatMap(f => ringe(f, 12, 50000));

// Strassen: Abschnitte mit gleichem Namen und gleicher Klasse zu Linien verbinden.
const abschnitte = lies('strassen').filter(f => f.properties.strassenname);
const klasse = p => p.strassenklasse2 === 'AUBA' || p.strassenklasse1 === '0' ? 0 : { I: 1, II: 2, III: 3, IV: 4 }[p.strassenklasse1] ?? 5;
const gruppen = new Map();
for (const f of abschnitte) {
  const k = klasse(f.properties); if (k > 4) continue;
  const key = k + '|' + f.properties.strassenname; if (!gruppen.has(key)) gruppen.set(key, []);
  gruppen.get(key).push(f.geometry.coordinates.map(m));
}
const strassen = [];
for (const [key, teile] of gruppen) {
  const [k, name] = key.split('|'), id = p => Math.round(p[0]) + ',' + Math.round(p[1]);
  const offen = new Set(teile), an = new Map();
  for (const t of teile) for (const e of [t[0], t.at(-1)]) { if (!an.has(id(e))) an.set(id(e), []); an.get(id(e)).push(t); }
  const weiter = p => (an.get(id(p)) || []).find(t => offen.has(t));
  for (const start of teile) {
    if (!offen.delete(start)) continue;
    let linie = start.slice(), t;
    while ((t = weiter(linie.at(-1)))) { offen.delete(t); linie.push(...(id(t[0]) === id(linie.at(-1)) ? t : t.slice().reverse()).slice(1)); }
    while ((t = weiter(linie[0]))) { offen.delete(t); linie = [...(id(t.at(-1)) === id(linie[0]) ? t : t.slice().reverse()).slice(0, -1), ...linie]; }
    strassen.push([+k, name, packen(vereinfachen(linie, 5))]);
  }
}
strassen.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1], 'de')); // kleine zuerst, damit grosse darueber liegen
const namen = [...new Set(strassen.map(s => s[1]))];
fs.writeFileSync(path.join(wurzel, 'seite/daten/grundkarte.json'), JSON.stringify({ land, wasser, gruen, bezirke, ortsteile, namen, strassen: strassen.map(s => [s[0], namen.indexOf(s[1]), s[2]]) }));

// Ortsverzeichnis: jede benannte Strasse mit Ausdehnung, dazu Kreuzungen, an denen eine groessere Strasse beteiligt ist.
const str = new Map(), knoten = new Map();
for (const f of abschnitte) {
  const p = f.properties; if (/^(Unbenannt|Nicht benannt|N\.N\.)/i.test(p.strassenname)) continue;
  const key = p.strassenschluessel + '|' + p.strassenname, k = klasse(p);
  if (!str.has(key)) str.set(key, { name: p.strassenname, teil: {}, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, k: 5 });
  const s = str.get(key); s.teil[p.stadtteil] = (s.teil[p.stadtteil] || 0) + (p.laenge || 1); s.k = Math.min(s.k, k);
  const g = f.geometry.coordinates.map(m);
  for (const [x, y] of g) { s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.y0 = Math.min(s.y0, y); s.y1 = Math.max(s.y1, y); }
  for (const [vp, q] of [[p.beginnt_bei_vp, g[0]], [p.endet_bei_vp, g.at(-1)]]) { if (!knoten.has(vp)) knoten.set(vp, { q, s: new Set() }); knoten.get(vp).s.add(s); }
}
const liste = [...str.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
const nr = new Map(liste.map((s, i) => [s, i])), teile = [...new Set(liste.map(s => Object.entries(s.teil).sort((a, b) => b[1] - a[1])[0][0]))];
const paare = new Map();
for (const { q, s } of knoten.values()) { const l = [...s]; for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
  if (Math.min(l[i].k, l[k].k) > 4 || Math.max(l[i].k, l[k].k) > 5 || l[i].k === 0 || l[k].k === 0 || l[i].name === l[k].name) continue;
  const a = Math.min(nr.get(l[i]), nr.get(l[k])), b = Math.max(nr.get(l[i]), nr.get(l[k])), key = a + ',' + b;
  if (!paare.has(key)) paare.set(key, []); paare.get(key).push(q);
} }
const mitte = p => { const mx = p.reduce((s, q) => s + q[0], 0) / p.length, my = p.reduce((s, q) => s + q[1], 0) / p.length; return p.slice().sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my))[0]; };
const R = Math.round;
// Ortsteil einer Kreuzung: aus der Lage des Punktes, nicht aus der Strasse. Lange Strassen gehen durch mehrere Ortsteile.
const inRing = ([x, y], r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const grenzen = lies('ortsteile').map(f => ({ name: f.properties.nam, polys: flaechen(f.geometry).map(p => p.map(r => r.map(m))) }));
const teilNr = (q, a) => { const o = grenzen.find(g => g.polys.some(p => inRing(q, p[0]) && !p.slice(1).some(r => inRing(q, r)))); if (!o) return teile.indexOf(Object.entries(liste[a].teil).sort((x, y) => y[1] - x[1])[0][0]); if (!teile.includes(o.name)) teile.push(o.name); return teile.indexOf(o.name); };
const kreuzungen = [...paare].map(([k, p]) => { const [a, b] = k.split(',').map(Number), q = mitte(p); return [a, b, ...q.map(R), teilNr(q, a)]; });
fs.writeFileSync(path.join(wurzel, 'seite/daten/orte.json'), JSON.stringify({
  teile, strassen: liste.map(s => [s.name, teile.indexOf(Object.entries(s.teil).sort((a, b) => b[1] - a[1])[0][0]), R(s.x0), R(s.y0), R(s.x1), R(s.y1)]),
  kreuzungen }));
console.log({ wasser: wasser.length, gruen: gruen.length, linien: strassen.length, strassennamen: liste.length, kreuzungen: paare.size });
