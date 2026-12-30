// Zeichnet Grundkarte und Sechsecke; Bedienung mit Maus, Fingern und Tasten.
import { randVon, zahl, jeSechseck, zuGrad, kleineZahl } from './daten.js';
import { SCHWELLEN, KLEINE_ZAHL } from './inhalt.js';
import { neben, ruhig } from './dom.js';
import { setzeMarken, zeichneMarke, markenFeld, gleicherOrt, MARKE } from './marken.js';
export const FARBEN = { um: '#04192F', land: '#0A2B4A', gruen: '#0D3547', wasser: '#1D5075', strasse: '#2B587E', grenze: 'rgba(251,246,233,.34)', text: '#FBF6E9', halo: '#04192F' };
export const STUFEN_FARBEN = ['#1B5F68', '#2A8579', '#4CAD93', '#87CFB3', '#C9E8CB', '#FFF6D8'];
export const WENIG = '#19405A';
export const BERLIN = { x: 27900, y: 22900, bw: 46500, bh: 38500 };
export const FEINHEIT = [[0.2, 10], [0.036, 9], [0.011, 8], [0, 7]];
export const stufeFuer = s => FEINHEIT.find(([ab]) => s >= ab)[1];

export function baueGeo(g) {
  const lesen = p => { const r = []; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) r.push([x += p[i], y += p[i + 1]]); return r; };
  const pfad = (ringe, zu = true) => { const p = new Path2D(); for (const r of ringe) { r.forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); if (zu) p.closePath(); } return p; };
  const flaeche = l => l.map(r => r.map(lesen));
  const schwerpunkt = ringe => { // Mitte der groessten Flaeche
    let best = null, gr = 0;
    for (const r of ringe) { let a = 0, x = 0, y = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; }); if (Math.abs(a) > gr) { gr = Math.abs(a); best = [x / 3 / a, y / 3 / a]; } }
    return best;
  };
  const gebiet = o => { const r = o.ringe.map(lesen); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of r.flat()) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return { ...o, ringe: r, pfad: pfad(r), mitte: schwerpunkt(r), rahmen: [x0, y0, x1, y1] }; };
  const strassen = g.strassen.map(([k, n, p]) => ({ k, name: g.namen[n], p: lesen(p) }));
  return {
    land: pfad(g.land.map(lesen)), wasser: flaeche(g.wasser).map(r => pfad(r)), gruen: flaeche(g.gruen).map(r => pfad(r)),
    bezirke: g.bezirke.map(gebiet), ortsteile: g.ortsteile.map(gebiet), strassen,
    klassen: [0, 1, 2, 3, 4].map(k => pfad(strassen.filter(s => s.k === k).map(s => s.p), false)),
  };
}
// v: {x,y: Mitte in Metern, s: Pixel je Meter}
const inMetern = (c, v, w, h, dpr) => c.setTransform(v.s * dpr, 0, 0, -v.s * dpr, (w / 2 - v.x * v.s) * dpr, (h / 2 + v.y * v.s) * dpr);
export const aufSchirm = (v, w, h, x, y) => [w / 2 + (x - v.x) * v.s, h / 2 - (y - v.y) * v.s];
// r: {l,o,r,u} Raender, die von Text oder Bedienung verdeckt sind. Der Ausschnitt k sitzt mittig im freien Teil.
const OHNE = { l: 0, o: 0, r: 0, u: 0 };
export const einpassen = (k, w, h, r = OHNE) => { const s = Math.min((w - r.l - r.r) / k.bw, (h - r.o - r.u) / k.bh); return { s, x: k.x - (r.l - r.r) / 2 / s, y: k.y + (r.o - r.u) / 2 / s }; };
// Raender beim Erkunden. Die Erzaehlung laesst zusaetzlich Platz fuer ihre Legende.
// Safari blendet Leisten ein und aus: gerechnet wird mit der kleinsten sichtbaren Hoehe, dann verdeckt das Feld nie die Karte
let mass; export const kleinsteHoehe = () => { if (!mass) { mass = document.createElement('div'); mass.className = 'mass'; document.body.append(mass); } return mass.offsetHeight || innerHeight; };
export const feldBreite = w => Math.max(320, Math.min(520, w * .36)); // wie --feld in stil.css
export const kartenRand = (w, h) => neben.matches ? { l: feldBreite(w) + 20, o: h < 500 ? 56 : 76, r: 20, u: h < 500 ? 52 + h - kleinsteHoehe() : 30 } : { l: 6, o: 62, r: 6, u: h - kleinsteHoehe() * .5 + 48 };

export function zeichneGrund(c, geo, v, w, h, dpr = 1) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = FARBEN.um; c.fillRect(0, 0, w, h);
  inMetern(c, v, w, h, dpr);
  c.fillStyle = FARBEN.land; c.fill(geo.land);
  c.fillStyle = FARBEN.gruen; for (const p of geo.gruen) c.fill(p, 'evenodd');
  c.fillStyle = FARBEN.wasser; for (const p of geo.wasser) c.fill(p, 'evenodd');
  zeichneStrassen(c, geo, v, 1);
  c.lineWidth = 1 / v.s; c.strokeStyle = FARBEN.grenze; for (const b of geo.bezirke) c.stroke(b.pfad);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function zeichneStrassen(c, geo, v, staerke) {
  c.strokeStyle = FARBEN.strasse; c.lineCap = c.lineJoin = 'round';
  [[4, 0.075, 5], [3, 0.036, 7], [2, 0.016, 9], [1, 0, 12], [0, 0, 14]].forEach(([k, ab, m]) => {
    if (v.s < ab) return; c.lineWidth = Math.max((k < 2 ? 0.8 : 0.6) / v.s, Math.min(m, 9 / v.s)) * staerke; c.stroke(geo.klassen[k]);
  });
}
export function klassenGrenzen(werte) { // ab der Mindestzahl, sechs Farbstufen nach Haeufigkeit der gezeigten Werte
  const s = [...werte].filter(x => x >= SCHWELLEN.zeigen).sort((a, b) => a - b); if (!s.length) return [SCHWELLEN.zeigen];
  const rund = x => (x < 20 ? Math.round(x) : x < 100 ? Math.round(x / 5) * 5 : x < 500 ? Math.round(x / 10) * 10 : Math.round(x / 50) * 50);
  return [...new Set([SCHWELLEN.zeigen, ...[.3, .55, .75, .9, .97].map(q => rund(s[Math.floor(q * (s.length - 1))]))])].filter(x => x <= s.at(-1)).sort((a, b) => a - b);
}
export const farbeVon = (n, g) => { if (n < SCHWELLEN.zeigen) return WENIG; let i = 0; while (i + 1 < g.length && n >= g[i + 1]) i++; return STUFEN_FARBEN[g.length === 1 ? 2 : Math.round(i * 5 / (g.length - 1))]; };

export function zeichneBezirke(c, geo, n, grenzen, v, w, h, dpr) { // Einzelne Jahre und Wochentage: nur je Bezirk
  inMetern(c, v, w, h, dpr);
  for (const b of geo.bezirke) { c.globalAlpha = .74; c.fillStyle = farbeVon(n[b.nr], grenzen); c.fill(b.pfad); }
  c.globalAlpha = 1; c.lineWidth = 2 / v.s; c.strokeStyle = FARBEN.um; for (const b of geo.bezirke) c.stroke(b.pfad); c.setTransform(dpr, 0, 0, dpr, 0, 0);
}
export function zeichneSechsecke(c, geo, st, z, grenzen, v, w, h, dpr, wahl) {
  const rand = 1500, x0 = v.x - w / 2 / v.s - rand, x1 = v.x + w / 2 / v.s + rand, y0 = v.y - h / 2 / v.s - rand, y1 = v.y + h / 2 / v.s + rand;
  inMetern(c, v, w, h, dpr); const luft = 0.93;
  const auf = v.s > 0.06 ? 0.72 : 0.92;
  st.mitte.forEach(([mx, my], i) => {
    if (!z.n[i] || mx < x0 || mx > x1 || my < y0 || my > y1) return;
    c.beginPath(); st.rand[i].forEach(([x, y], k) => { const a = mx + (x - mx) * luft, b = my + (y - my) * luft; k ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath();
    c.globalAlpha = auf * (wahl && !wahl(st, i) ? 0.3 : 1); c.fillStyle = farbeVon(z.n[i], grenzen); c.fill();
  });
  c.globalAlpha = 1;
  if (v.s > 0.06) { c.globalAlpha = 0.5; zeichneStrassen(c, geo, v, 0.45); c.globalAlpha = 1; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
}
// Gewaehlte Sechsecke in Pixeln: Mitte x, y und Umkreis r. Unter 6 Pixeln ist der eigene Umriss nicht zu erkennen, dann steht ein Ring darum.
const RING = 8, WINZIG = 6;
const zellenLage = (ort, v, w, h) => ort.typ !== 'zellen' ? [] : ort.ids.map(id => { const p = randVon(id).map(q => aufSchirm(v, w, h, ...q)), x = p.reduce((s, q) => s + q[0], 0) / p.length, y = p.reduce((s, q) => s + q[1], 0) / p.length; return { x, y, r: Math.max(...p.map(q => Math.hypot(q[0] - x, q[1] - y))) }; });
// Felder um kleine Umrisse und Ringe: dort steht kein Name
export const umrissFelder = (orte, v, w, h, g = 1, bis = WINZIG * g) => orte.flatMap(o => zellenLage(o, v, w, h)).filter(q => q.r < bis).map(({ x, y, r }) => { const m = Math.max(r, RING * g) + 3; return [x - m, y - m, x + m, y + m]; });
export function zeichneAuswahl(c, geo, ort, v, w, h, dpr, gestrichelt, g = 1) {
  if (ort.typ === 'stadt') return;
  inMetern(c, v, w, h, dpr); c.lineJoin = 'round';
  const pfade = [];
  if (ort.typ === 'bezirk') pfade.push(geo.bezirke.find(b => b.nr === ort.nr).pfad);
  else if (ort.typ === 'ortsteil') pfade.push(geo.ortsteile[ort.nr].pfad);
  else for (const id of ort.ids) { const p = new Path2D(); randVon(id).forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); p.closePath(); pfade.push(p); }
  for (const [b, f] of [[5, FARBEN.halo], [2.5, '#FFFFFF']]) { c.lineWidth = b / v.s; c.strokeStyle = f; c.setLineDash(gestrichelt && b < 5 ? [7 / v.s, 5 / v.s] : []); for (const p of pfade) c.stroke(p); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0); const ringe = [];
  for (const q of zellenLage(ort, v, w, h)) if (q.r < WINZIG * g && ringe.every(p => Math.hypot(p.x - q.x, p.y - q.y) > RING * g)) ringe.push(q);
  for (const [b, f] of [[5, FARBEN.halo], [2.5, '#FFFFFF']]) { c.lineWidth = b; c.strokeStyle = f; c.setLineDash(gestrichelt && b < 5 ? [7, 5] : []); for (const q of ringe) { c.beginPath(); c.arc(q.x, q.y, RING * g, 0, 7); c.stroke(); } }
  c.setLineDash([]);
}
export function ortRahmen(geo, ort) {
  if (ort.typ === 'stadt') return [BERLIN.x - BERLIN.bw / 2, BERLIN.y - BERLIN.bh / 2, BERLIN.x + BERLIN.bw / 2, BERLIN.y + BERLIN.bh / 2];
  if (ort.typ === 'bezirk') return geo.bezirke.find(b => b.nr === ort.nr).rahmen;
  if (ort.typ === 'ortsteil') return geo.ortsteile[ort.nr].rahmen;
  const p = ort.ids.flatMap(randVon); return [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
}
export function sichtAuf(geo, ...orte) { // Ausschnitt, der alle genannten Orte zeigt. paar: Karte achtet darauf, dass beide Marken Platz haben
  const r = orte.map(o => ortRahmen(geo, o)), m = orte.some(o => o.typ === 'stadt') ? 0 : orte.some(o => o.typ === 'zellen') ? 900 : 600, x0 = Math.min(...r.map(q => q[0])), y0 = Math.min(...r.map(q => q[1])), x1 = Math.max(...r.map(q => q[2])), y1 = Math.max(...r.map(q => q[3]));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, bw: x1 - x0 + 2 * m, bh: y1 - y0 + 2 * m, ...(orte.length === 2 ? { paar: orte } : {}) };
}
// Namen der Gebiete: wo sie stehen. sperre: Flaechen [x0,y0,x1,y1] ohne Namen. orte: kommen zuerst dran. marken: hier weicht der Name nach oben oder unten aus
export function namenLage(c, geo, v, w, h, { groesse = 1, sperre = [], orte = [], marken = [] } = {}) {
  const belegt = [...sperre, ...marken], typ = v.s < 0.032 ? 'bezirk' : 'ortsteil', px = (typ === 'bezirk' ? 11.5 : 13.5) * groesse, liste = [], vorn = o => orte.some(q => q.typ === typ && q.nr === o.nr);
  const trifft = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], feld = (x, y, b) => [x - b / 2 - 3, y - px / 2 - 2, x + b / 2 + 3, y + px / 2 + 2];
  c.font = `700 ${px}px Archivo`;
  for (const o of (typ === 'bezirk' ? geo.bezirke : geo.ortsteile).map((o, i) => ({ name: o.name, mitte: o.mitte, nr: o.nr ?? i })).sort((a, b) => vorn(b) - vorn(a))) {
    const [mx, y] = aufSchirm(v, w, h, ...o.mitte), b = c.measureText(o.name).width, eng = b / 2 + 5, x = vorn(o) && mx > 0 && mx < w ? Math.max(eng, Math.min(w - eng, mx)) : mx, lagen = [0, px * 1.3, -px * 1.3];
    for (const m of marken) if (trifft(m, feld(x, y, b))) lagen.push(m[3] + px / 2 + 3 - y, m[1] - px / 2 - 3 - y);
    if (vorn(o)) for (const m of [...marken, ...sperre]) lagen.push(m[3] + px / 2 + 3 - y, m[1] - px / 2 - 3 - y);
    const dy = lagen.slice(0, 3).concat(lagen.slice(3).filter(q => Math.abs(q) < px * 5).sort((a, b) => Math.abs(a) - Math.abs(b))).find(q => { const r = feld(x, y + q, b); return r[0] >= 2 && r[2] <= w - 2 && r[1] >= 2 && r[3] <= h - 2 && !belegt.some(z => trifft(z, r)); });
    if (dy != null) { const r = feld(x, y + dy, b); belegt.push(r); liste.push({ typ, nr: o.nr, name: o.name, x, y: y + dy, px, feld: r }); }
  }
  return { liste, belegt };
}
export function zeichneNamen(c, geo, v, w, h, { groesse = 1, strasse = null, ...rest } = {}) {
  const { liste, belegt } = namenLage(c, geo, v, w, h, { groesse, ...rest }); const frei = (x, y, b, t) => { const r = [x - b / 2 - 3, y - t / 2 - 2, x + b / 2 + 3, y + t / 2 + 2]; if (r[0] < 2 || r[2] > w - 2 || r[1] < 2 || r[3] > h - 2) return false; if (belegt.some(q => q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) return false; belegt.push(r); return true; };
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const schreibe = (t, x, y, px, dick, alpha = 1) => { c.font = `${dick} ${px}px Archivo`; c.globalAlpha = alpha; c.lineWidth = 3.5 * groesse; c.strokeStyle = FARBEN.halo; c.strokeText(t, x, y); c.fillStyle = FARBEN.text; c.fillText(t, x, y); c.globalAlpha = 1; };
  for (const n of liste) schreibe(n.name, n.x, n.y, n.px, 700);
  if (v.s < 0.085) return;
  const lang = new Map();
  for (const s of geo.strassen) {
    if (s.k > (v.s > 0.16 ? 4 : 3) || s.k === 0) continue;
    for (let i = 1; i < s.p.length; i++) {
      const a = aufSchirm(v, w, h, ...s.p[i - 1]), b = aufSchirm(v, w, h, ...s.p[i]), l = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      if (x < 40 || y < 20 || x > w - 40 || y > h - 20 || l < 12) continue;
      const wert = l - s.k * 15 + (s.name === strasse ? 999 : 0); if (!lang.has(s.name) || lang.get(s.name).wert < wert) lang.set(s.name, { wert, x, y });
    }
  }
  [...lang].sort((a, b) => b[1].wert - a[1].wert).slice(0, 34).forEach(([n, q]) => { const px = 11.5 * groesse; c.font = `500 ${px}px Archivo`; if (frei(q.x, q.y, c.measureText(n).width, px)) schreibe(n, q.x, q.y, px, 500, .95); });
}

const LUFT = .2; // so viel groesser als der Bildschirm ist das vorgezeichnete Bild je Seite
const pruefer = document.createElement('canvas').getContext('2d');
export const bezirkBei = (geo, x, y) => geo.bezirke.find(b => pruefer.isPointInPath(b.pfad, x, y));

export class Karte {
  constructor(flaeche, d, geo, ruf) { // ruf: {wahl(id,res), bezirk(nr), bewegt(), felder() verdeckte Rechtecke, tipp({x,y,...}|null), sag(text), legende(stand)}
    Object.assign(this, { flaeche, d, geo, ruf, v: null, zeiger: -1, maus: -1, finger: new Map(), sicht: null, rand: { l: 0, o: 0, r: 0, u: 0 } });
    this.c = flaeche.getContext('2d'); this.vorrat = document.createElement('canvas');
    new ResizeObserver(() => this.groesse()).observe(flaeche); this.bedienung();
  }
  groesse() {
    const r = this.flaeche.getBoundingClientRect(); if (!r.width || !r.height || (r.width === this.w && r.height === this.h)) return;
    const alt = this.wunsch || (this.v && this.w ? this.ausschnitt() : BERLIN);
    this.w = r.width; this.h = r.height; this.dpr = Math.min(2, devicePixelRatio || 1);
    this.flaeche.width = Math.round(this.w * this.dpr); this.flaeche.height = Math.round(this.h * this.dpr);
    this.rand = this.ruf.rand(this.w, this.h); this.v = this.ziel(alt); this.bild = null; this.jetzt();
  }
  neuerRand(ab) { // ab: {v,w,h} Karte der Erzaehlung. Beim Oeffnen beginnt die Fahrt genau dort, damit nichts springt.
    if (!this.w) return; const k = this.wunsch || this.ausschnitt(); this.rand = this.ruf.rand(this.w, this.h);
    if (ab) { this.v = { s: ab.v.s, x: ab.v.x + (this.w - ab.w) / 2 / ab.v.s, y: ab.v.y + (ab.h - this.h) / 2 / ab.v.s }; this.bild = null; this.jetzt(); } this.geheZu(k);
  }
  frei() { const { l, o, r, u } = this.rand; return { x: (l + this.w - r) / 2, y: (o + this.h - u) / 2, w: this.w - l - r, h: this.h - o - u }; }
  ausschnitt() { const f = this.frei(), { s, x, y } = this.v; return { x: x + (f.x - this.w / 2) / s, y: y - (f.y - this.h / 2) / s, bw: f.w / s, bh: f.h / s }; }
  zeige(sicht) { this.sicht = sicht; this.stand = null; this.bild = null; this.maus = this.zeiger = -1; this.male(); } // {zaehlung, a, b, strasse}
  geheZu(k, sofort) { // sanfte Fahrt, ohne Bewegung bei "weniger Bewegung"
    this.wunsch = k; cancelAnimationFrame(this.fahrt); if (!this.w) return; const ziel = this.ziel(k);
    if (sofort || ruhig.matches) { this.v = ziel; this.bild = null; this.male(); return; }
    const von = this.v, t0 = performance.now(), dauer = 650;
    const schritt = t => { const u = Math.max(0, Math.min(1, (t - t0) / dauer)), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2; const s = von.s * (ziel.s / von.s) ** e; const g = Math.abs(ziel.s / von.s - 1) < 1e-3 ? e : (1 / von.s - 1 / s) / (1 / von.s - 1 / ziel.s);
      this.v = u === 1 ? ziel : { s, x: von.x + (ziel.x - von.x) * g, y: von.y + (ziel.y - von.y) * g }; this.male(); if (u < 1) this.fahrt = requestAnimationFrame(schritt); };
    this.fahrt = requestAnimationFrame(schritt);
  }
  ziel(k) { // Beim Vergleich darf kein Ort unter den Knoepfen liegen. Auf kleinen Bildschirmen rueckt der Ausschnitt dafuer etwas nach links oder unten.
    const { w, h, rand } = this, v = einpassen(k, w, h, rand); if (!k.paar || gleicherOrt(...k.paar)) return v;
    const zu = this.ruf.felder(), frei = [rand.l, rand.o, w - rand.r, h - rand.u]; let best = v, wert = -1e9;
    const mehr = [zu[1][3] + 8 - rand.o, w - rand.r - zu[0][0] + 8, h - rand.u - zu[2][1] + 8].map(x => Math.max(0, x)); // so viel fehlt oben, rechts und unten
    for (const [o, r, u] of [[0, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 1, 1], [1, 1, 0], [1, 0, 1], [1, 1, 1]]) {
      const q = einpassen(k, w, h, { l: rand.l, o: rand.o + o * mehr[0], r: rand.r + r * mehr[1], u: rand.u + u * mehr[2] }); if (!(q.s > 0)) continue; const m = setzeMarken(this.geo, k.paar, q, w, h, { frei, zu }), g = m.reduce((a, x) => a + (x ? Math.min(x.d, MARKE) + (x.offen ? 40 : 0) : -100), 0);
      if (m.every(x => x && x.r >= MARKE)) return q; if (g > wert) { wert = g; best = q; }
    }
    return best;
  }
  zuOrt(ort, sofort) { this.geheZu(sichtAuf(this.geo, ort), sofort); }
  zoom(f, px, py) {
    cancelAnimationFrame(this.fahrt); const m = this.frei(); px ??= m.x; py ??= m.y; const s = Math.max(Math.min(m.w / BERLIN.bw, m.h / BERLIN.bh) * .8, Math.min(.9, this.v.s * f)), k = 1 / this.v.s - 1 / s;
    this.v = { s, x: this.v.x + (px - this.w / 2) * k, y: this.v.y - (py - this.h / 2) * k }; this.nachBewegung();
  }
  schieben(dx, dy) { cancelAnimationFrame(this.fahrt); const k = this.ausschnitt(), g = (x, a, b) => Math.max(a, Math.min(b, x)), s = this.v.s; this.v = { s, x: this.v.x + g(k.x - dx / s, 1500, 50000) - k.x, y: this.v.y + g(k.y + dy / s, 2000, 44000) - k.y }; this.nachBewegung(); }
  nachBewegung() { this.wunsch = this.ausschnitt(); this.male(); clearTimeout(this.melde); this.melde = setTimeout(() => this.ruf.bewegt(), 200); }
  male() { if (this.wartet) return; this.wartet = requestAnimationFrame(() => { this.wartet = 0; this.jetzt(); }); }
  baueBild() { // Karte etwas groesser vorzeichnen. Beim Schieben und Zoomen wird nur dieses Bild bewegt.
    const { d, geo, v, dpr } = this, w = this.w * (1 + 2 * LUFT), h = this.h * (1 + 2 * LUFT), k = this.vorrat, c = k.getContext('2d'), { a, b, zaehlung } = this.sicht;
    if (k.width !== Math.round(w * dpr) || k.height !== Math.round(h * dpr)) { k.width = Math.round(w * dpr); k.height = Math.round(h * dpr); }
    const res = zaehlung.zelle ? stufeFuer(v.s) : 'bezirk';
    if (this.stand?.res !== res) {
      if (res === 'bezirk') this.stand = { res, n: zaehlung.bezirk, s: zaehlung.bezirkSchwer, mitte: [null, ...geo.bezirke.map(x => x.mitte)] };
      else { const z = jeSechseck(d, zaehlung, res); this.stand = { res, ...z, st: d.stufen[res], mitte: d.stufen[res].mitte }; }
      this.stand.grenzen = klassenGrenzen(this.stand.n); this.zeiger = this.maus = -1; this.ruf.legende(this.stand);
    }
    zeichneGrund(c, geo, v, w, h, dpr);
    if (res === 'bezirk') zeichneBezirke(c, geo, this.stand.n, this.stand.grenzen, v, w, h, dpr);
    else { const irgend = a.typ !== 'stadt' || (b && b.typ !== 'stadt'); zeichneSechsecke(c, geo, this.stand.st, this.stand, this.stand.grenzen, v, w, h, dpr, irgend ? (s, i) => this.liegtIn(a, s, i) || (b && this.liegtIn(b, s, i)) : null); }
    if (this.sicht.strasse) { inMetern(c, v, w, h, dpr); c.strokeStyle = '#FFFFFF'; c.lineWidth = Math.max(3 / v.s, 6); c.lineCap = 'round'; for (const s of geo.strassen) if (s.name === this.sicht.strasse) { c.beginPath(); s.p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); } }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); const orte = b && !gleicherOrt(a, b) ? [a, b] : [], ex = this.w * LUFT, ey = this.h * LUFT, { l, o, r, u } = this.rand; // das vorgezeichnete Bild ist je Seite um ex und ey groesser
    const marken = orte.length ? setzeMarken(geo, orte, v, w, h, { frei: [ex + l, ey + o, ex + this.w - r, ey + this.h - u], zu: this.ruf.felder().map(q => [q[0] + ex, q[1] + ey, q[2] + ex, q[3] + ey]), namen: namenLage(c, geo, v, w, h, { orte }).liste }) : [];
    zeichneNamen(c, geo, v, w, h, { strasse: this.sicht.strasse, orte, marken: [...marken.filter(Boolean).map(m => markenFeld(m, v, w, h)), ...umrissFelder(b ? [a, b] : [a], v, w, h)] });
    this.bild = { ...v, w, h, marken };
  }
  jetzt() {
    if (!this.sicht || !this.w) return; const { c, w, h, dpr, v } = this; let q = this.bild;
    const lage = () => { const k = v.s / q.s; return [w / 2 + (q.x - v.x) * v.s - q.w * k / 2, h / 2 - (q.y - v.y) * v.s - q.h * k / 2, q.w * k, q.h * k]; };
    let l = q && lage(); clearTimeout(this.scharf);
    if (!q || l[0] > 0 || l[1] > 0 || l[0] + l[2] < w || l[1] + l[3] < h || v.s / q.s > 2.2) { this.baueBild(); q = this.bild; l = lage(); }
    else if (Math.abs(v.s / q.s - 1) > .002 || q.marken.some(m => !this.markeFrei(m)) && (v.x !== q.x || v.y !== q.y)) this.scharf = setTimeout(() => { this.bild = null; this.male(); }, 130);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.drawImage(this.vorrat, ...l);
    const { a, b } = this.sicht;
    zeichneAuswahl(c, this.geo, a, v, w, h, dpr); if (b) zeichneAuswahl(c, this.geo, b, v, w, h, dpr, true); q.marken.forEach((m, i) => zeichneMarke(c, m, 'AB'[i], v, w, h));
    for (const [i, f, br] of [[this.maus, '#FFFFFF', 1.5], [this.zeiger, '#FFFFFF', 4]]) if (i >= 0) {
      inMetern(c, v, w, h, dpr); c.lineWidth = br / v.s; c.strokeStyle = f;
      if (this.stand.res === 'bezirk') c.stroke(this.geo.bezirke.find(x => x.nr === i).pfad); else { c.beginPath(); this.stand.st.rand[i].forEach((p, k) => (k ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.stroke(); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  zeigt(ort) { // liegt wenigstens ein Teil des Ortes im freien Teil der Karte, am Ziel einer laufenden Fahrt?
    if (!this.w) return true; const v = this.wunsch ? this.ziel(this.wunsch) : this.v, { l, o, r, u } = this.rand, [x0, y0, x1, y1] = ortRahmen(this.geo, ort), [a, b] = aufSchirm(v, this.w, this.h, x0, y1), [e, f] = aufSchirm(v, this.w, this.h, x1, y0);
    return e > l && a < this.w - r && f > o && b < this.h - u;
  }
  markeFrei(m) { if (!m) return false; const [x, y] = aufSchirm(this.v, this.w, this.h, m.x, m.y), { l, o, r, u } = this.rand; return x - m.r >= l && x + m.r <= this.w - r && y - m.r >= o && y + m.r <= this.h - u; }
  liegtIn(ort, st, i) {
    if (ort.typ === 'stadt') return !!this.sicht?.b && this.sicht.a.typ === this.sicht.b.typ;
    if (ort.typ === 'zellen') { const h3 = window.h3, id = st.ids[i]; return st.res === ort.res ? ort.ids.includes(id) : st.res > ort.res ? ort.ids.includes(h3.cellToParent(id, ort.res)) : ort.ids.some(q => h3.cellToParent(q, st.res) === id); }
    return this.teilVon(st, i)[ort.typ] === ort.nr;
  }
  teilVon(st, i) { // haeufigster Ortsteil je Sechseck
    st.teile ??= (() => { const m = st.ids.map(() => new Map()), z = this.d; for (let k = 0; k < z.n; k++) { const q = st.zu[z.zelle[k]]; if (q >= 0) m[q].set(z.teil[k], (m[q].get(z.teil[k]) || 0) + 1); } return m.map(x => { const t = [...x].sort((a, b) => b[1] - a[1])[0][0]; return { ortsteil: t, bezirk: z.ortsteile[t].bezirk }; }); })();
    return st.teile[i];
  }
  treffer(px, py) {
    if (!this.stand) return -1; const x = this.v.x + (px - this.w / 2) / this.v.s, y = this.v.y - (py - this.h / 2) / this.v.s;
    if (this.stand.res === 'bezirk') return bezirkBei(this.geo, x, y)?.nr ?? -1;
    const { st } = this.stand, i = st.nr.get(window.h3.latLngToCell(...zuGrad(x, y), st.res)); return i == null || !this.stand.n[i] ? -1 : i;
  }
  beschreibe(i) { const { res, st } = this.stand, n = this.stand.n[i], s = this.stand.s?.[i] ?? 0, mitSchwer = this.stand.s && n >= SCHWELLEN.zeigen; return { ort: res === 'bezirk' ? 'Bezirk ' + this.geo.bezirke.find(b => b.nr === i).name : (st.res < 10 ? 'Sechseck in ' : '') + this.d.ortsteile[this.teilVon(st, i).ortsteil].name, zeilen: [`${zahl(n)} Radunfälle`, mitSchwer && `davon schwer: ${zahl(s)}`, kleineZahl(n, mitSchwer ? s : 0) && KLEINE_ZAHL] }; }
  leer([px, py]) { const v = this.v; this.ruf.tipp(this.stand && bezirkBei(this.geo, v.x + (px - this.w / 2) / v.s, v.y - (py - this.h / 2) / v.s) ? { x: px, y: py, ort: 'Zu wenige Radunfälle', zeilen: ['So kleine Zahlen zeigen wir nicht einzeln. Zoom heraus für größere Sechsecke.'] } : null); }
  waehle(i) { if (i < 0) return; if (this.stand.res === 'bezirk') this.ruf.bezirk(i); else this.ruf.wahl(this.stand.st.ids[i], this.stand.res); }
  bedienung() { // ein Finger oder die Maus schiebt, zwei Finger oder das Mausrad zoomen, Antippen waehlt
    const f = this.flaeche, ort = e => { const r = f.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let start = null, weit = false, spur = [], rollt = 0, tippt = null;
    f.addEventListener('pointerdown', e => {
      if (e.button) return; cancelAnimationFrame(this.fahrt); f.setPointerCapture(e.pointerId); this.finger.set(e.pointerId, ort(e)); spur = [];
      if (this.finger.size === 1) { start = ort(e); weit = performance.now() - rollt < 60; } else weit = true; /* Antippen haelt eine rollende Karte nur an */
    });
    f.addEventListener('pointermove', e => {
      const p = ort(e), alt = this.finger.get(e.pointerId);
      if (!alt) { if (e.pointerType === 'mouse') this.fahre(p); return; }
      if (this.finger.size === 2) { const q = [...this.finger].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(alt[0] - q[0], alt[1] - q[1]), d1 = Math.hypot(p[0] - q[0], p[1] - q[1]); this.finger.set(e.pointerId, p); this.schieben((p[0] - alt[0]) / 2, (p[1] - alt[1]) / 2); if (d0 > 10) this.zoom(d1 / d0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return; }
      if (this.finger.size > 2) return;
      if (!weit && Math.hypot(p[0] - start[0], p[1] - start[1]) > (e.pointerType === 'mouse' ? 4 : 9)) { weit = true; this.maus = -1; this.ruf.tipp(null); f.classList.add('zieht'); }
      if (!weit) return; this.finger.set(e.pointerId, p); spur.push([performance.now(), ...p]); if (spur.length > 6) spur.shift(); this.schieben(p[0] - alt[0], p[1] - alt[1]);
    });
    const ende = e => {
      if (!this.finger.delete(e.pointerId) || this.finger.size) { spur = []; return; } f.classList.remove('zieht');
      if (e.type === 'pointerup' && !weit) { this.zeiger = -1; const p = ort(e), t = performance.now(); if (tippt && t - tippt[0] < 320 && Math.hypot(p[0] - tippt[1], p[1] - tippt[2]) < 30) { tippt = null; this.ruf.tipp(null); this.zoom(2, ...p); return; } tippt = [t, ...p]; const i = this.treffer(...p); if (i >= 0) this.waehle(i); else this.leer(p); return; }
      const jetzt = performance.now(), alt = spur.find(s => jetzt - s[0] < 90); if (!alt || ruhig.matches || e.type !== 'pointerup') return; // Schwung
      let [vx, vy] = [(spur.at(-1)[1] - alt[1]) / Math.max(16, jetzt - alt[0]), (spur.at(-1)[2] - alt[2]) / Math.max(16, jetzt - alt[0])], t0 = jetzt; const zuviel = Math.hypot(vx, vy) / .8; if (zuviel > 1) { vx /= zuviel; vy /= zuviel; }
      const roll = t => { const dt = Math.min(40, Math.max(0, t - t0)); t0 = t; rollt = performance.now(); this.schieben(vx * dt, vy * dt); const b = Math.exp(-dt / 180); vx *= b; vy *= b; if (Math.hypot(vx, vy) > .03) this.fahrt = requestAnimationFrame(roll); }; if (Math.hypot(vx, vy) > .15) this.fahrt = requestAnimationFrame(roll);
    };
    f.addEventListener('pointerup', ende); f.addEventListener('pointercancel', ende);
    f.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { this.maus = -1; this.ruf.tipp(null); this.male(); } });
    f.addEventListener('wheel', e => { e.preventDefault(); this.ruf.tipp(null); const w = e.deltaY * (e.deltaMode ? 30 : 1); this.zoom(Math.exp(-Math.max(-160, Math.min(160, w)) * (e.ctrlKey ? .01 : .0022)), ...ort(e)); }, { passive: false });
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) f.addEventListener(n, e => e.preventDefault());
    f.addEventListener('keydown', e => {
      const r = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (r) { e.preventDefault(); this.taste(r); } else if (e.key === '+' || e.key === '=') this.zoom(1.5); else if (e.key === '-') this.zoom(1 / 1.5);
      else if ((e.key === 'Enter' || e.key === ' ') && this.zeiger >= 0) { e.preventDefault(); const i = this.zeiger; this.ruf.tipp(null); this.waehle(i); }
    });
    f.addEventListener('blur', () => { this.zeiger = -1; this.ruf.tipp(null); this.male(); });
  }
  fahre(p) { const i = this.treffer(...p); if (i !== this.maus) { this.maus = i; this.male(); } this.ruf.tipp(i < 0 ? null : { x: p[0], y: p[1], ...this.beschreibe(i) }); }
  taste([dx, dy]) {
    const { mitte, n } = this.stand, f = this.ausschnitt(), von = this.zeiger < 0 ? [f.x, f.y] : mitte[this.zeiger]; let best = -1, wert = 1e12;
    mitte.forEach((m, i) => { if (!m || !n[i] || i === this.zeiger) return; const a = m[0] - von[0], b = m[1] - von[1], l = Math.hypot(a, b), vor = a * dx + b * dy; if (this.zeiger >= 0 && vor < l * .55) return; const w = this.zeiger < 0 ? l : l + (l - vor) * 2; if (w < wert) { wert = w; best = i; } });
    if (best < 0) return; this.zeiger = best; const m = mitte[best], r = this.rand; let p = aufSchirm(this.v, this.w, this.h, ...m);
    if (p[0] < r.l + 40 || p[1] < r.o + 40 || p[0] > this.w - r.r - 40 || p[1] > this.h - r.u - 40) { this.v = { ...this.v, x: this.v.x + m[0] - f.x, y: this.v.y + m[1] - f.y }; this.nachBewegung(); p = aufSchirm(this.v, this.w, this.h, ...m); }
    const b = this.beschreibe(best); this.ruf.tipp({ x: p[0], y: p[1], ...b }); this.ruf.sag(`${b.ort}: ${b.zeilen.filter(Boolean).join(', ').replace(', ' + KLEINE_ZAHL, '. ' + KLEINE_ZAHL.slice(0, -1))}. Eingabetaste wählt aus.`); this.male();
  }
}
