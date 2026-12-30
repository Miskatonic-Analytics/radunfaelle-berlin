// Ein Schwarm aus Punkten. Er bildet nacheinander Karte und Diagramme.
import { ANFANG, AUFTAKT, PLATZ, KAPITEL, SCHLUSS, LEGENDE, KLEINE_ZAHL } from './inhalt.js';
import { nf, zahl, zuMeter, zuGrad, randVon, zaehle, jeSechseck, kleineZahl } from './daten.js';
import { zeichneGrund, zeichneSechsecke, zeichneNamen, einpassen, aufSchirm, klassenGrenzen, stufeFuer, kartenRand, kleinsteHoehe, feldBreite, bezirkBei, BERLIN } from './karte.js';
import { STADT } from './zustand.js';
import { el, K, ruhig, neben, tipp } from './dom.js';
import { starteRasten, faehrt, richteAus } from './rasten.js';

const MINT = [165, 219, 198], CREME = [255, 246, 216], BLAU = [111, 151, 219], TEXT = '#FBF6E9';
const JE = 10, TAU = 6.2832;
const weich = t => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function werte(d, z) { // jede Zahl der Kapitel, aus den Daten gerechnet
  const k = d.kapitel, p = (a, b) => nf.format(+(100 * a / b).toFixed(1)), ganz = (a, b) => nf.format(Math.round(100 * a / b));
  const tage = Math.round((Date.UTC(d.jahre.at(-1) + 1, 0, 1) - Date.UTC(d.jahre[0], 0, 1)) / 864e5), proTag = Math.round(d.n / tage), platzZahl = z.zelle[d.zellen.indexOf(PLATZ.zelle)], [v, n] = k.orte.echt, [sv, sn] = k.orte.stadt, { atlas, amt } = k.erfassung;
  return { proTag, platzZahl, text: {
    gesamt: nf.format(d.n), vonJahr: d.jahre[0], bisJahr: d.jahre.at(-1), proTag: nf.format(proTag), platzZahl: nf.format(platzZahl),
    radFuss: nf.format(k.wer.radFuss), schwerAlle: nf.format(k.wer.alle), pkwAnteil: p(k.wer.pkw, k.wer.alle), ohneSchweren: nf.format(k.wo.ohneSchweren), schwer2025: nf.format(k.wo.alle),
    vorher: nf.format(v), nachher: nf.format(n), rueckgang: ganz(v - n, v), rueckgangStadt: ganz(sv - sn, sv), mehr: nf.format(k.erfassung.mehr), durchErfassung: nf.format(k.erfassung.durchErfassung), anteil2024: p(atlas[0], amt[0]), anteil2025: p(atlas[1], amt[1]) } };
}
const fuelle = (t, w) => t.replace(/\{(\w+)\}/g, (_, k) => w[k] ?? `{${k}}`);

export function baueErzaehlung(d, geo, { suche, oeffne }) {
  const z = zaehle(d, { ort: STADT, jahre: [], tage: [], zeit: [], wer: [], schwere: [] }), w = werte(d, z), kap = d.kapitel;
  const wurzel = K('kapitel'), flaeche = K('buehne'), c = flaeche.getContext('2d');
  K('anfang-text').textContent = ANFANG;

  // ---- Textkarten
  const schritte = [K('anfang')], knoepfe = {};
  for (const k of AUFTAKT) {
    const s = el('section', { class: 'schritt auftakt', id: 'auftakt-' + k.id, 'data-bild': k.bild, 'aria-labelledby': 'titel-' + k.id }, el('div', {}, el('h2', { id: 'titel-' + k.id }, fuelle(k.titel, w.text)), el('p', {}, fuelle(k.text, w.text))));
    wurzel.append(s); schritte.push(s);
  }
  const mengen = { beteiligte: [kap.wer.radFuss, kap.wer.pkw, kap.wer.andere], orte: [kap.wo.ohneJeden, kap.wo.ohneSchweren - kap.wo.ohneJeden, kap.wo.alle - kap.wo.ohneSchweren], erfassung: [kap.erfassung.durchErfassung, kap.erfassung.mehr - kap.erfassung.durchErfassung] };
  const farben = { beteiligte: [CREME, MINT, BLAU], orte: [CREME, MINT, BLAU], erfassung: [CREME, MINT] };
  const versuch = el('p', { class: 'versuch-text', role: 'status' }), versuchKnoepfe = el('div', { class: 'reihe' });
  for (const k of KAPITEL) {
    const gr = k.gruppen && el('ul', { class: 'gruppen', 'aria-label': 'Gruppen hervorheben' }, k.gruppen.map((t, g) => {
      const punkt = el('i', {}); punkt.style.backgroundColor = `rgb(${farben[k.id][g]})`;
      const b = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { fest = fest === g && jetzt === k.bild ? -1 : g; wach(); }, onpointerenter: e => { if (e.pointerType === 'mouse' && jetzt === k.bild) { ueber = g; wach(); } }, onpointerleave: () => { ueber = -1; wach(); } }, punkt, el('span', {}, t), el('b', {}, (k.id === 'erfassung' ? 'rund ' : '') + nf.format(mengen[k.id][g]))); return el('li', {}, b); }));
    if (gr) knoepfe[k.bild] = [...gr.querySelectorAll('button')];
    const s = el('section', { class: 'schritt', tabindex: -1, id: 'kapitel-' + k.id, 'data-bild': k.bild, 'aria-labelledby': 'titel-' + k.id }, el('div', { class: 'karteikarte' }, // am Rechner eine Karte, am Telefon getrennte Teile, damit das Bild frei bleibt
      el('div', { class: 'teil' }, el('h2', { id: 'titel-' + k.id }, k.titel), el('p', {}, fuelle(k.text, w.text))), k.versuch && el('div', { class: 'teil' }, el('p', { class: 'versuch' }, k.versuch), versuchKnoepfe, versuch), el('div', { class: 'teil' }, gr, el('p', { class: 'vorsicht' }, k.vorsicht, k.quelle && [' Amtliche Zahlen: ', el('a', { href: k.quelle[1], rel: 'noreferrer' }, k.quelle[0]), '.']))));
    wurzel.append(s); schritte.push(s);
  }
  const ende = el('section', { class: 'schritt', tabindex: -1, id: 'schluss', 'data-bild': 'sechsecke', 'aria-labelledby': 't-schluss' }, el('div', { class: 'karteikarte' }, el('h2', { id: 't-schluss' }, SCHLUSS.titel), el('p', {}, SCHLUSS.text), suche, el('button', { type: 'button', class: 'knopf', onclick: () => oeffne() }, 'Karte öffnen')));
  wurzel.append(ende, el('div', { id: 'tor', 'data-bild': 'sechsecke' }, el('button', { type: 'button', class: 'knopf', onclick: () => oeffne() }, 'Karte öffnen'))); schritte.push(ende);

  // ---- Punkte: jeder zehnte Unfall
  const N = Math.round(d.n / JE), quelle = Array.from({ length: N }, (_, i) => Math.min(d.n - 1, i * JE + 5));
  let saat = 7; const zufall = () => ((saat = (saat * 16807) % 2147483647) - 1) / 2147483646;
  const ort = quelle.map(i => { const id = d.zellen[d.zelle[i]]; if (!id) return geo.ortsteile[d.teil[i]].mitte; const r = { 10: 60, 9: 160, 8: 420, 7: 1100 }[window.h3.getResolution(id)], a = zufall() * TAU, q = Math.sqrt(zufall()) * r, [x, y] = zuMeter(...window.h3.cellToLatLng(id)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  const phase = Array.from({ length: N }, () => [zufall() * TAU, zufall() * TAU, .5 + zufall() * .7]), folge = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const k = Math.floor(zufall() * (i + 1)); [folge[i], folge[k]] = [folge[k], folge[i]]; }
  const stelle = new Int32Array(N); folge.forEach((i, k) => { stelle[i] = k; }); // welcher Punkt spielt in den Kapiteln welche Rolle
  const bezirkVon = quelle.map(i => d.bezirk[i]);
  // Auftakt: die Punkte, die dem gezeigten Platz am naechsten liegen, spielen zuerst allein
  const platz = zuMeter(...window.h3.cellToLatLng(PLATZ.zelle)), platzRand = randVon(PLATZ.zelle), rolle = new Int32Array(N).fill(-1);
  ort.map((o, i) => [Math.hypot(o[0] - platz[0], o[1] - platz[1]), i]).sort((a, b) => a[0] - b[0]).slice(0, w.platzZahl).forEach(([, i], k) => { rolle[i] = k; });
  const uhrzeit = Array.from({ length: w.proTag }, (_, k) => { let rest = (k + .5) / w.proTag * d.n, s = 0; while (rest > z.zeit[s]) rest -= z.zeit[s++]; return 3 * (s + rest / z.zeit[s]); });

  // ---- Buehne
  let W = 0, H = 0, D = 1, jetzt = null, von = null, bild = null, t0 = 0, dauer = 0, laeuft = 0, sichtbar = true, halt = false, weit = false, letztes = 0, takt = 0;
  let fest = -1, ueber = -1, hell = -1, dunkel = 0; const maus = { x: 0, y: 0, da: 0, soll: 0 }; let ziehung = -1; const gezogen = [];
  const schmal = () => !neben.matches;
  // Telefon: Die Zeichnung endet dort, wo der laengste Text des Schritts am Haltepunkt noch ganz darunter passt.
  const textHoehe = name => Math.max(...[...wurzel.querySelectorAll(`[data-bild=${name}]`)].flatMap(s => { const t = [...s.querySelectorAll('.teil')]; return t.length ? t : [s.firstElementChild]; }).map(e => e.offsetHeight));
  const raum = name => { if (schmal()) return { x: 20, y: 112, w: W - 40, h: Math.max(160, Math.min(Math.max(H * .36, Math.min(H * .5, 230)), kleinsteHoehe() - 136 - textHoehe(name))) }; const l = Math.max(feldBreite(W) + 90, W * .42), o = H < 500 ? 80 : 130; return { x: l, y: o, w: Math.min(W - l - 56, 980), h: H - o - (H < 500 ? 60 : 110) }; };
  // Telefon, Kapitel Zufall: Nach dem ersten Versuch braucht die Szene mehr Platz. Sie endet samt Achse dort, wo das Textfeld noch ganz darunter passt.
  const feldHoehe = () => { const f = versuchKnoepfe.closest('.teil'); return f.offsetHeight - versuch.offsetHeight + Math.max(versuch.offsetHeight, 2 * parseFloat(getComputedStyle(versuch).lineHeight)); };
  const raumZufall = () => { const r = raum('zufall'); if (schmal() && gezogen.length) r.h = Math.max(165, Math.min(H * .36 + 40, kleinsteHoehe() - feldHoehe() - 24 - r.y)); return r; };
  const textAb = name => kleinsteHoehe() - 14 - textHoehe(name); // Telefon: hier beginnt der Text am Haltepunkt
  // Legende und Pausenzeichen bleiben frei: Auf dem Telefon stehen sie oben (im letzten Schritt bis zu zwei Zeilen), sonst steht die Legende unten rechts.
  const sicht = (k, name) => { const r = kartenRand(W, H); return einpassen(k, W, H, schmal() ? { l: 6, o: name === 'sechsecke' ? 110 : 92, r: 6, u: H - textAb(name) + 14 } : { ...r, u: Math.max(r.u, 56) }); }, schrift = (px, dick = 600) => `${dick} ${px}px Archivo`, klein = () => (schmal() || H < 500 ? 13 : 15);
  const absatz = (c, t, x, y, breite, zeile) => { let l = ''; for (const wort of t.split(' ')) { const n = l ? l + ' ' + wort : wort; if (l && c.measureText(n).width > breite) { c.fillText(l, x, y); y += zeile; l = wort; } else l = n; } c.fillText(l, x, y); return y + zeile; };
  // Rollen fuer Kapitelbilder: die ersten Punkte der Folge spielen, der Rest blendet am Rand der Szene aus
  const besetze = plaetze => Array.from(ort, (_, i) => { const k = stelle[i]; if (k < plaetze.length) return plaetze[k]; const q = plaetze[k % plaetze.length]; return [q[0], q[1], q[2], q[3], 0, -1]; });
  const scheibe = (n, cx, cy, abstand, r, farbe, alpha, g) => Array.from({ length: n }, (_, k) => { const q = abstand * Math.sqrt(k + .5), a = k * 2.39996; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q, r, farbe, alpha, g]; });

  const gross = () => (schmal() ? 11 : 14); // die ersten Punkte: ein Unfall, ein Tag
  // Jeder Punkt: [x, y, Radius, Farbe, Deckkraft, Gruppe]
  const bilder = {
    einer() { const r = raum('einer'), x = r.x + r.w / 2, y = r.y + r.h * .5; return { ruhe: 2.5, p: Array.from(rolle, k => [x, y, k === 0 ? gross() : 1, MINT, k === 0 ? 1 : 0, -1]) }; },
    tag() {
      const r = raum('tag'), y = r.y + r.h * .5, x = s => r.x + s / 24 * r.w, hub = schmal() ? 40 : Math.min(74, r.h * .16);
      return { ruhe: 2, p: Array.from(rolle, k => { const an = k >= 0 && k < w.proTag, q = Math.max(0, k) % w.proTag; return [x(uhrzeit[q]), y - hub * .4 + ((q * 2 % 3) - 1) * hub, an ? gross() : 1, MINT, an ? 1 : 0, an ? Math.floor(uhrzeit[q] / 3) : -1]; }),
        name: g => [`${g * 3} bis ${g * 3 + 3} Uhr`, `${nf.format(z.zeit[g])} Unfälle in acht Jahren`],
        text(c) { const u = y + hub * 1.55; c.fillStyle = 'rgba(251,246,233,.35)'; c.fillRect(r.x, u, r.w, 1.5); c.font = schrift(klein()); c.textBaseline = 'alphabetic'; for (const s of [0, 6, 12, 18, 24]) { c.fillStyle = 'rgba(251,246,233,.35)'; c.fillRect(x(s) - .75, u, 1.5, 9); c.fillStyle = TEXT; c.textAlign = s === 0 ? 'left' : s === 24 ? 'right' : 'center'; c.fillText(s + ' Uhr', x(s), u + 28); } } };
    },
    platz() {
      const v = sicht({ x: platz[0], y: platz[1], bw: 330, bh: 300 }, 'platz'), R = 54, ecken = platzRand.map(q => aufSchirm(v, W, H, ...q)), sperre = [[Math.min(...ecken.map(q => q[0])), Math.min(...ecken.map(q => q[1])), Math.max(...ecken.map(q => q[0])), Math.max(...ecken.map(q => q[1]))], ...(schmal() ? [[0, textAb('platz') - 20, W, H], [0, 0, W, 128]] : [[0, 0, feldBreite(W) + 40, H], [W - 500, H - 64, W, H], [W - 90, 0, W, 124]])];
      const m = ort.map((o, i) => { const k = rolle[i]; if (k < 0) return o; const q = R * Math.sqrt((k + .5) / w.platzZahl), a = k * 2.39996; return [platz[0] + Math.cos(a) * q, platz[1] + Math.sin(a) * q]; }), g = 4.1 * v.s;
      return { v, m, ruhe: 1.8, grund: 1, namen: true, sperre, auf: umriss, name: () => ['Sechseck am Moritzplatz', `${w.text.platzZahl} Unfälle in acht Jahren`], p: m.map((o, i) => [...aufSchirm(v, W, H, ...o), rolle[i] < 0 ? 1.5 : g, rolle[i] < 0 ? MINT : CREME, rolle[i] < 0 ? 0 : 1, rolle[i] < 0 ? -1 : 0]) };
    },
    karte() { const v = sicht(BERLIN, 'karte'), r = Math.max(1.25, Math.min(2, W / 700)); return { v, m: ort, ruhe: 1.5, grund: 1, karte: true, name: nr => ['Bezirk ' + geo.bezirke.find(b => b.nr === nr).name, `${nf.format(z.bezirk[nr])} Radunfälle in acht Jahren`], p: ort.map((o, i) => [...aufSchirm(v, W, H, ...o), r, MINT, .85, bezirkVon[i]]) }; },
    beteiligte() {
      const r = raum('beteiligte'), n = mengen.beteiligte.map(x => Math.round(x / JE)), wz = n.map(Math.sqrt), l = schmal() ? 14 : 44, lk = schmal() ? 84 : 92, a = Math.min((r.w - 2 * l) / 2 / (wz[0] + wz[1] + wz[2]), (r.h - lk) / 2 / wz[1]), breit = 2 * a * (wz[0] + wz[1] + wz[2]) + 2 * l; let x = r.x + (r.w - breit) / 2; const cy = r.y + (r.h - lk) / 2, unten = cy + a * wz[1] + (schmal() ? 24 : 38);
      const m = wz.map(q => { const cx = x + a * q; x += 2 * a * q + l; return [cx, a * q]; }), p = n.flatMap((k, g) => scheibe(k, m[g][0], cy, a, a * .74, farben.beteiligte[g], g ? .85 : 1, g));
      return { p: besetze(p), ruhe: 2, name: g => [KAPITEL[0].gruppen[g], `${nf.format(mengen.beteiligte[g])} schwere Unfälle`], text(c) { c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = TEXT; m.forEach(([cx, rr], g) => { c.font = schrift(schmal() ? 19 : 30, 800); c.fillText(nf.format(mengen.beteiligte[g]), cx, unten); c.font = schrift(klein()); absatz(c, ['nur Räder und Fußgänger', 'mit Pkw', schmal() ? 'andere, ohne Pkw' : 'mit anderen, ohne Pkw'][g], cx, unten + (schmal() ? 17 : 24), Math.max(2 * rr + l * .8, 76), klein() + 3); }); } };
    },
    orte() { // zwei Felder gleicher Hoehe: vorher keiner, vorher schon einer
      const r = raum('orte'), n = mengen.orte, l = schmal() ? 22 : 60, lk = schmal() ? 62 : 86, links = n[0] + n[1]; let q = 40, z1, s1, s2; do { q -= .25; z1 = Math.floor((r.h - lk) / q); s1 = Math.ceil(links / z1); s2 = Math.ceil(n[2] / z1); } while ((s1 + s2) * q + l > r.w);
      const x0 = r.x + (r.w - (s1 + s2) * q - l) / 2, x1 = x0 + s1 * q + l, y = r.y + 4, p = [];
      for (let k = 0; k < links; k++) p.push([x0 + (Math.floor(k / z1) + .5) * q, y + (k % z1 + .5) * q, q * .37, k < n[0] ? CREME : MINT, k < n[0] ? 1 : .85, k < n[0] ? 0 : 1]);
      for (let k = 0; k < n[2]; k++) p.push([x1 + (Math.floor(k / z1) + .5) * q, y + (k % z1 + .5) * q, q * .37, BLAU, .85, 2]);
      return { p: besetze(p), ruhe: 1.6, name: g => [KAPITEL[1].gruppen[g], `${nf.format(n[g])} von ${nf.format(kap.wo.alle)} schweren Unfällen 2025`], text(c) { const u = y + z1 * q + (schmal() ? 24 : 38); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = TEXT; for (const [x, a, t, b] of [[x0, links, 'vorher kein schwerer', s1 * q + l * .6], [x1, n[2], 'vorher schon einer', Math.max(s2 * q, 110)]]) { c.font = schrift(schmal() ? 21 : 32, 800); c.fillText(nf.format(a), x, u); c.font = schrift(klein()); absatz(c, t, x, u + (schmal() ? 18 : 24), b, klein() + 3); } } };
    },
    zufall() {
      const r = raumZufall(), [a, b] = ziehung < 0 ? kap.orte.echt : kap.orte.gemischt[ziehung], hist = gezogen.length > 0, lk = schmal() ? 58 : 76, ho = schmal() ? Math.max(32, Math.min(50, r.h * .2)) : 92, hoch = r.h - (hist ? (schmal() ? ho + 32 : 150) : 0), q = Math.min(r.w * .27, (hoch - lk) / 2) / Math.sqrt(250), cy = r.y + (hoch - lk) / 2 + (schmal() ? 12 : 16), xa = r.x + r.w * .28, xb = r.x + r.w * .76, farbe = ziehung < 0 ? CREME : BLAU;
      const u = cy + q * Math.sqrt(250) + (schmal() ? 22 : 34), rueck = (v, n) => 100 * (v - n) / v, echt = rueck(...kap.orte.echt);
      return { ruhe: 2, name: g => [g ? '2022 bis 2025' : '2018 bis 2021', `${nf.format(g ? b : a)} schwere Unfälle an 50 Orten`, ziehung >= 0 && 'Jahre zufällig verteilt'], p: besetze([...scheibe(a, xa, cy, q, q * .76, farbe, 1, 0), ...scheibe(b, xb, cy, q, q * .76, farbe, 1, 1)]),
        text(c) {
          c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = TEXT; c.font = schrift(schmal() ? 14 : 17, 700); c.fillText(ziehung < 0 ? 'So war es wirklich' : `Jahre zufällig verteilt, Versuch ${gezogen.length}`, r.x + r.w / 2, r.y - (schmal() ? 8 : 18));
          for (const [x, n, t] of [[xa, a, '2018 bis 2021'], [xb, b, '2022 bis 2025']]) { c.font = schrift(schmal() ? 21 : 32, 800); c.fillText(nf.format(n), x, u); c.font = schrift(klein()); c.fillText(t, x, u + (schmal() ? 17 : 23)); }
          if (!hist) return; // jeder Versuch ein Kaestchen, dazu der echte Rueckgang als Strich
          const y = r.y + r.h - 22, px = t => r.x + (t - 50) / 30 * r.w, k = r.w / 30, faecher = {}; for (const i of gezogen) { const f = Math.round(rueck(...kap.orte.gemischt[i])); faecher[f] = (faecher[f] || 0) + 1; }
          const h = Math.min(k * .8, (ho - (schmal() ? 6 : 8)) / Math.max(5, ...Object.values(faecher))); c.fillStyle = `rgb(${BLAU})`; for (const [f, m] of Object.entries(faecher)) for (let i = 0; i < m; i++) c.fillRect(px(+f) - k * .42, y - (i + 1) * h, k * .84, Math.max(1, h - 1.5));
          c.fillStyle = 'rgba(251,246,233,.35)'; c.fillRect(r.x, y + 1, r.w, 1.5); c.fillStyle = TEXT; c.font = schrift(klein(), 500); for (const t of [50, 60, 70, 80]) { c.textAlign = t === 50 ? 'left' : t === 80 ? 'right' : 'center'; c.fillText(`−${t} %`, px(t), y + 18); }
          c.fillStyle = `rgb(${CREME})`; c.fillRect(px(echt) - 1.5, y - ho, 3, ho); c.textAlign = 'left'; c.fillText('wirklich', px(echt) + 8, y - ho + 11);
        } };
    },
    erfassung() { // eine Scheibe, von links nach rechts geteilt
      const r = raum('erfassung'), [a, b] = mengen.erfassung, lk = schmal() ? 66 : 90, q = Math.min(r.w * .8 / 2, (r.h - lk) / 2) / Math.sqrt(a + b), cx = r.x + r.w / 2, cy = r.y + (r.h - lk) / 2, p = scheibe(a + b, cx, cy, q, q * .76, MINT, .85, 1).sort((x, y) => x[0] - y[0]); for (let k = 0; k < a; k++) { p[k][3] = CREME; p[k][4] = 1; p[k][5] = 0; } for (const x of p) x[0] += x[5] ? 7 : -7;
      const u = cy + q * Math.sqrt(a + b) + (schmal() ? 26 : 40), ab = schmal() ? 12 : 24;
      return { p: besetze(p), ruhe: 2.2, name: g => [KAPITEL[3].gruppen[g], `rund ${nf.format(mengen.erfassung[g])} der ${nf.format(a + b)} zusätzlichen Unfälle`], text(c) { c.textBaseline = 'alphabetic'; c.fillStyle = TEXT; for (const [s, n, t] of [[-1, a, 'bessere Erfassung'], [1, b, 'übriger Unterschied']]) { c.textAlign = s < 0 ? 'right' : 'left'; c.font = schrift(schmal() ? 21 : 32, 800); c.fillText('rund ' + nf.format(n), cx + s * ab, u); c.font = schrift(klein()); c.fillText(t, cx + s * ab, u + (schmal() ? 18 : 25)); } } };
    },
    sechsecke() { const v = sicht(BERLIN, 'sechsecke'); return { v, ruhe: 0, grund: 1, karte: true, sechs: true, namen: true, p: ort.map(o => [...aufSchirm(v, W, H, ...o), .4, CREME, 0, -1]) }; },
  };

  // ---- Vorgezeichnetes: Karten und Beschriftung
  const blatt = (b, h, s, fn) => { const k = document.createElement('canvas'); k.width = Math.round(b * s); k.height = Math.round(h * s); const x = k.getContext('2d'); fn(x); return k; };
  const fertig = {};
  function umriss(k, v) { k.setTransform(D, 0, 0, D, 0, 0); k.beginPath(); platzRand.forEach((q, i) => { const [x, y] = aufSchirm(v, W, H, ...q); i ? k.lineTo(x, y) : k.moveTo(x, y); }); k.closePath(); k.fillStyle = 'rgba(4,25,47,.72)'; k.fill(); k.lineWidth = 2; k.strokeStyle = '#FFF6D8'; k.stroke(); }
  function ebenen(name) {
    if (fertig[name]) return fertig[name]; const b = bilder[name](); b.nr = name;
    if (b.v) b.kGrund = blatt(W, H, D, k => { zeichneGrund(k, geo, b.v, W, H, D); if (b.sechs) { const res = stufeFuer(b.v.s), s = jeSechseck(d, z, res); b.res = res; b.je = s; zeichneSechsecke(k, geo, d.stufen[res], s, klassenGrenzen(s.n), b.v, W, H, D); } b.auf?.(k, b.v); });
    if (b.namen || b.text) b.kText = blatt(W, H, D, k => { k.setTransform(D, 0, 0, D, 0, 0); if (b.namen) zeichneNamen(k, geo, b.v, W, H, { sperre: b.sperre }); b.text?.(k); });
    if (b.v) fertig[name] = b; return b;
  }
  let vorlauf = 0; // Karten in Pausen vorzeichnen, damit keine Fahrt darauf warten muss
  const zeichneVor = () => { clearTimeout(vorlauf); vorlauf = setTimeout(() => { const n = ['platz', 'karte', 'sechsecke'].find(n => !fertig[n]); if (!n) return; if (!faehrt() && !von && !document.hidden) ebenen(n); zeichneVor(); }, 350); };

  // ---- Zeichnen
  const kugeln = new Map(); // vorgezeichnete Punkte je Farbe, damit auch Telefone mitkommen
  const kugel = (r, g, b) => { const q = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3; let k = kugeln.get(q); if (!k) { k = blatt(32, 32, 1, x => { x.fillStyle = `rgb(${r},${g},${b})`; x.beginPath(); x.arc(16, 16, 15, 0, TAU); x.fill(); }); kugeln.set(q, k); } return k; };
  const jetztX = new Float32Array(N), jetztY = new Float32Array(N), jetztR = new Float32Array(N), jetztA = new Float32Array(N);
  function malePunkte(a, b, t, zeit, v) { // v: Kamera waehrend der langen Fahrt
    const e = weich(t), gleich = a?.v && b.v, ruhe = halt || ruhig.matches ? 0 : (a?.ruhe ?? b.ruhe) + (b.ruhe - (a?.ruhe ?? b.ruhe)) * e, zug = halt ? 0 : maus.da, reich = schmal() ? 90 : 150;
    for (let i = 0; i < N; i++) {
      const q = b.p[i], o = a ? a.p[i] : q; if (!o[4] && !q[4]) { jetztA[i] = 0; jetztX[i] = q[0]; jetztY[i] = q[1]; jetztR[i] = q[2]; continue; }
      let u = e; if (a && !gleich && !v && t < 1) u = weich(Math.max(0, Math.min(1, t * 1.45 - (i * 7919 % 1000) / 1000 * .45)));
      let al = o[4] + (q[4] - o[4]) * (v ? Math.min(1, e * 1.6) : u), x, y, r;
      if (v) { [x, y] = aufSchirm(v, W, H, a.m[i][0] + (b.m[i][0] - a.m[i][0]) * e, a.m[i][1] + (b.m[i][1] - a.m[i][1]) * e); r = o[2] * (q[2] / o[2]) ** e; } else { x = o[0] + (q[0] - o[0]) * u; y = o[1] + (q[1] - o[1]) * u; r = o[2] + (q[2] - o[2]) * u; }
      jetztX[i] = x; jetztY[i] = y; jetztR[i] = r; jetztA[i] = al; if (al < .01 || x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
      if (dunkel > .01 && q[5] !== hell) al *= 1 - .8 * dunkel;
      const f = phase[i];
      if (ruhe) { const welle = .55 + .45 * Math.sin(x * .011 + y * .007 - zeit * .0009); x += Math.sin(zeit * .0011 * f[2] + f[0]) * ruhe * welle; y += Math.cos(zeit * .0013 * f[2] + f[1]) * ruhe * welle; }
      if (zug > .01) { const dx = maus.x - x, dy = maus.y - y, l = Math.hypot(dx, dy); if (l < reich) { const k = (1 - l / reich) ** 2 * .42 * zug; x += dx * k; y += dy * k; } }
      const g0 = o[3], g1 = q[3], f0 = g0 === g1 ? g1 : g0.map((n, j) => n + (g1[j] - n) * u | 0); c.globalAlpha = al;
      if (r > 7) { c.fillStyle = `rgb(${f0})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } else c.drawImage(kugel(...f0), x - r, y - r, 2 * r, 2 * r);
    }
    c.globalAlpha = 1;
  }
  const lage = zeit => { const t = von ? Math.max(0, Math.min(1, (zeit - t0) / dauer)) : 1; return [von, bild, t, weich(t)]; };
  const kamera = (a, b, e) => { const s = a.v.s * (b.v.s / a.v.s) ** e, g = (1 / a.v.s - 1 / s) / (1 / a.v.s - 1 / b.v.s); return { s, x: a.v.x + (b.v.x - a.v.x) * g, y: a.v.y + (b.v.y - a.v.y) * g }; }; // Massstab waechst gleichmaessig
  function maleGrund(c, a, b, t, e, v) {
    if (v) { zeichneGrund(c, geo, v, W, H, D); (a.auf || b.auf)(c, v); c.setTransform(D, 0, 0, D, 0, 0); return; } // lange Kamerafahrt: Karte je Bild neu
    c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1; c.fillStyle = '#04192F'; c.fillRect(0, 0, W, H);
    if (a?.kGrund && a.kGrund !== b.kGrund && t < 1) { c.globalAlpha = b.v ? 1 : 1 - e; c.drawImage(a.kGrund, 0, 0, W, H); }
    if (b.kGrund) { c.globalAlpha = a && a.kGrund !== b.kGrund ? e : 1; c.drawImage(b.kGrund, 0, 0, W, H); } c.globalAlpha = 1;
  }
  function maleText(c, a, b, t, v) {
    const aus = v ? .2 : .35, an = v ? .85 : .65; c.setTransform(D, 0, 0, D, 0, 0);
    if (a?.kText && t < aus) { c.globalAlpha = 1 - t / aus; c.drawImage(a.kText, 0, 0, W, H); } if (b.kText && (!a || t > an)) { c.globalAlpha = a ? (t - an) / (1 - an) : 1; c.drawImage(b.kText, 0, 0, W, H); } c.globalAlpha = 1;
  }
  function male(zeit) {
    const [a, b, t, e] = lage(zeit), v = a && weit && t < 1 ? kamera(a, b, e) : null;
    maleGrund(c, a, b, t, e, v); malePunkte(t < 1 ? a : null, b, t, zeit, v); maleText(c, a, b, t, v); return t;
  }
  function zwischenstand(zeit) { // mitten im Flug umlenken, nicht springen: das Bild von eben ist der neue Anfang
    const [a, b, t, e] = lage(zeit), v = weit && t < 1 ? kamera(a, b, e) : null;
    return { ...b, v: null, m: null, kGrund: blatt(W, H, D, k => maleGrund(k, a, b, t, e, v)), kText: blatt(W, H, D, k => maleText(k, a, b, t, v)), p: b.p.map((q, i) => [jetztX[i], jetztY[i], jetztR[i], q[3], jetztA[i], q[5]]) };
  }
  function schritt(zeit) {
    laeuft = 0; if (!sichtbar || !W || !bild) return; const still = halt || ruhig.matches, im = von && zeit - t0 < dauer;
    if (schmal() && !im && takt++ % 2) { laeuft = requestAnimationFrame(schritt); return; } // Telefon: in Ruhe halbe Bildrate
    const dt = Math.min(60, zeit - letztes); letztes = zeit; const nach = (x, ziel, tau) => (still && !im ? ziel : x + (ziel - x) * (1 - Math.exp(-dt / tau)));
    maus.da = nach(maus.da, maus.soll, 220);
    const will = ueber >= 0 ? ueber : fest; if (will >= 0) hell = will; dunkel = nach(dunkel, will >= 0 ? 1 : 0, 110);
    if (male(zeit) >= 1 && von) { von = null; weit = false; } if (!still || von) laeuft = requestAnimationFrame(schritt);
  }
  function wach() { knoepfe[jetzt]?.forEach((b, g) => b.setAttribute('aria-pressed', String(fest === g))); if (!laeuft && sichtbar) laeuft = requestAnimationFrame(schritt); }

  const legende = K('buehne-legende');
  function wechsle(name, { sofort, neu: nochmal } = {}) {
    if (name === jetzt && !sofort && !nochmal) return; const alt = bild, neu = ebenen(name);
    if (name !== jetzt) { fest = ueber = -1; tipp(); knoepfe[jetzt]?.forEach(b => b.setAttribute('aria-pressed', 'false')); } jetzt = name; legende.textContent = LEGENDE[name]; flaeche.dataset.bild = name;
    if (!alt || sofort || ruhig.matches) { von = null; bild = neu; } else {
      von = von ? zwischenstand(performance.now()) : alt; bild = neu;
      weit = !!(von.m && neu.m && Math.max(von.v.s / neu.v.s, neu.v.s / von.v.s) > 4); t0 = performance.now(); dauer = weit ? 1800 : nochmal ? 750 : 1000;
    }
    wach();
  }
  const messen = () => { const r = flaeche.getBoundingClientRect(); if (!r.width || (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1)) return; W = r.width; H = r.height; D = Math.min(2, devicePixelRatio || 1); flaeche.width = Math.round(W * D); flaeche.height = Math.round(H * D); for (const k in fertig) delete fertig[k]; wechsle(jetzt || 'einer', { sofort: true }); zeichneVor(); if (ruhig.matches || halt) male(performance.now()); };
  new ResizeObserver(messen).observe(flaeche); messen();

  // ---- Bedienung der Buehne: zeigen, antippen, filtern
  const an = (x, y) => { // Gruppe unter dem Finger
    if (!bild || von) return null;
    if (bild.karte) { const mx = bild.v.x + (x - W / 2) / bild.v.s, my = bild.v.y - (y - H / 2) / bild.v.s; if (bild.sechs) { const st = d.stufen[bild.res], id = window.h3.latLngToCell(...zuGrad(mx, my), bild.res), i = st.nr.get(id); return i == null ? null : { zelle: id, zeilen: [d.ortsteile[d.teil[d.zelle.findIndex(q => st.zu[q] === i)]].name, `${zahl(bild.je.n[i])} Radunfälle`, kleineZahl(bild.je.n[i]) && KLEINE_ZAHL, 'Klick öffnet die Karte'] }; } const b = bezirkBei(geo, mx, my); return b ? { g: b.nr, zeilen: bild.name(b.nr) } : null; }
    if (!bild.name) return null; let best = -1, wert = 1e9; for (let i = 0; i < N; i++) { if (bild.p[i][5] < 0 || !bild.p[i][4]) continue; const l = Math.hypot(jetztX[i] - x, jetztY[i] - y) - bild.p[i][2]; if (l < wert) { wert = l; best = i; } }
    return wert < 16 ? { g: bild.p[best][5], zeilen: bild.name(bild.p[best][5]) } : null;
  };
  const punkt = e => { const r = flaeche.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let faden = 0;
  const halter = flaeche.parentElement.parentElement;
  halter.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; [maus.x, maus.y] = punkt(e); maus.soll = 1; if (e.target !== flaeche) { tipp(); return; } if (faden) return; faden = requestAnimationFrame(() => { faden = 0; const t = an(maus.x, maus.y); flaeche.style.cursor = t ? 'pointer' : ''; ueber = t?.g ?? -1; tipp(e.clientX, e.clientY, t?.zeilen); wach(); }); });
  halter.addEventListener('pointerleave', () => { maus.soll = 0; ueber = -1; tipp(); wach(); });
  halter.addEventListener('touchstart', e => { const f = e.touches[0]; [maus.x, maus.y] = punkt(f); maus.soll = 1; }, { passive: true }); halter.addEventListener('touchmove', e => { [maus.x, maus.y] = punkt(e.touches[0]); }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) halter.addEventListener(n, () => (maus.soll = 0), { passive: true });
  flaeche.addEventListener('click', e => { const t = an(...punkt(e)); if (t?.zelle) { tipp(); oeffne({ ort: { typ: 'zellen', res: bild.res, ids: [t.zelle] } }); return; } fest = t && fest !== t.g ? t.g : -1; if (!t) tipp(); else tipp(e.clientX, e.clientY, t.zeilen); wach(); });
  // Handy: Freier Text wird oben ausgeblendet, bevor er durch die Legende laeuft.
  const frei = [...document.querySelectorAll('.anfang>div,.auftakt>div')];
  const ausblenden = () => frei.map(e => [e, schmal() ? Math.min(1, Math.max(0, (e.getBoundingClientRect().top - 104) / 70)) : 1]).forEach(([e, o]) => { e.style.opacity = o; });
  addEventListener('resize', ausblenden); ausblenden();
  addEventListener('scroll', () => { tipp(); ausblenden(); if (halt) wach(); }, { passive: true });

  // ---- Kapitel 3: die Jahre selbst zufaellig verteilen
  const verteile = mal => { for (let i = 0; i < mal && gezogen.length < kap.orte.gemischt.length; i++) gezogen.push((gezogen.length * 37 + 11) % kap.orte.gemischt.length); ziehung = gezogen.at(-1); const [a, b] = kap.orte.gemischt[ziehung], l = gezogen.map(i => { const [v, n] = kap.orte.gemischt[i]; return 100 * (v - n) / v; });
    versuch.textContent = mal === 1 ? `Versuch ${gezogen.length}: von ${a} auf ${b}, also ${Math.round(100 * (a - b) / a)} Prozent weniger.` : `In diesen ${gezogen.length} Versuchen: immer weniger, zwischen ${Math.round(Math.min(...l))} und ${Math.round(Math.max(...l))} Prozent.`; if (gezogen.length >= kap.orte.gemischt.length) knopfe.slice(0, 2).forEach(k => (k.disabled = true)); knopfe[2].hidden = false; wechsle('zufall', { neu: jetzt === 'zufall' }); richteAus(); };
  const knopfe = [el('button', { type: 'button', class: 'knopf', onclick: () => verteile(1) }, 'Zufällig verteilen'), el('button', { type: 'button', class: 'knopf still', onclick: () => verteile(50) }, '50-mal'), el('button', { type: 'button', class: 'knopf still', hidden: true, onclick: () => { gezogen.length = 0; ziehung = -1; versuch.textContent = ''; knopfe[0].disabled = knopfe[1].disabled = false; knopfe[2].hidden = true; wechsle('zufall', { neu: jetzt === 'zufall' }); richteAus(); } }, 'Zurück')]; versuchKnoepfe.append(...knopfe);

  // ---- Ablauf
  const nav = [...document.querySelectorAll('#kapitel-nav a')]; let warte = 0;
  const zeige = s => { wechsle(s.dataset.bild); nav.forEach(a => a.getAttribute('href') === '#' + s.id ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')); };
  const seher = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { clearTimeout(warte); warte = setTimeout(() => faehrt() || zeige(x.target), 70); } }, { rootMargin: '-55% 0px -45% 0px' }); schritte.forEach(s => seher.observe(s)); // fuer die Scrollleiste; auf der Fahrt gilt allein das Ziel
  // Haltepunkte: Text und Zeichnung ganz im Bild. Was hoeher ist als der freie Platz, bekommt mehrere, damit jede Zeile erreichbar bleibt.
  function punkte() {
    const hoch = kleinsteHoehe(), kopf = document.querySelector('header').offsetHeight + 6, u = hoch - (schmal() ? 14 : 6), ganz = document.documentElement.scrollHeight - innerHeight, l = [];
    const dazu = (y, el, teil) => { y = Math.max(0, Math.min(ganz, Math.round(y))); if (!l.length || y > l.at(-1).y + 4) l.push({ y, el, teil }); };
    for (const s of [...schritte, K('tor')]) {
      const teile = schmal() ? [...s.querySelectorAll('.teil')] : [], name = s.dataset.bild, erster = s === schritte[0]; let o = kopf; if (erster) dazu(0, s, 0);
      if (schmal() && !erster) if (name === 'sechsecke') o = hoch / 2 - 38; else if (name !== 'platz' && name !== 'karte') { const r = name === 'zufall' ? raumZufall() : raum(name); o = r.y + r.h + 10; }
      (teile.length ? teile : [s.firstElementChild]).forEach((b, i) => {
        const r = b.getBoundingClientRect(), oben = scrollY + r.top, h = r.height, bis = oben + h - u;
        if (erster) { if (bis > 8) dazu(bis, s, .5); return; }
        if (h <= u - o + 8) { dazu(schmal() ? bis : oben - Math.max(o, (hoch - h) / 2), s, i); return; }
        const n = Math.ceil((bis - oben + o) / ((u - o) * .85)); for (let k = 0; k <= n; k++) dazu(oben - o + (bis - oben + o) * k / n, s, i + k / (n + 1));
      });
    } return l;
  }
  starteRasten({ punkte, zeige });
  let imBild = true, offen = false; const pruefe = () => { sichtbar = imBild && !offen && !document.hidden; if (sichtbar) wach(); };
  new IntersectionObserver(([x]) => { imBild = x.isIntersecting; pruefe(); }).observe(flaeche); document.addEventListener('visibilitychange', pruefe); ruhig.addEventListener('change', wach);
  const pause = K('pause'); pause.hidden = ruhig.matches; pause.onclick = () => { halt = !halt; pause.setAttribute('aria-pressed', String(halt)); pause.setAttribute('aria-label', halt ? 'Bewegung starten' : 'Bewegung anhalten'); pause.title = pause.getAttribute('aria-label'); wach(); };
  return { werte: w, zaehlung: z, verdeckt: an => { offen = an; tipp(); pruefe(); }, bild: name => wechsle(name, { sofort: true }), stand: () => jetzt === 'sechsecke' ? { v: bild.v, w: W, h: H } : null };
}
