// Bild der eigenen Auswahl. Entsteht nur im Browser, nichts wird hochgeladen.
import { el } from './dom.js';
import { jeSechseck, zahl } from './daten.js';
import { QUELLE_BILD, KARTE_KURZ, GRUPPEN, SCHWERE, TAGE_KURZ } from './inhalt.js';
import { zeichneGrund, zeichneSechsecke, zeichneBezirke, zeichneAuswahl, zeichneNamen, namenLage, umrissFelder, klassenGrenzen, stufeFuer, einpassen, sichtAuf } from './karte.js';
import { setzeMarken, zeichneMarke, markenFeld, gleicherOrt } from './marken.js';
import { zeitText, tageText } from './zustand.js';
import { ergebnis, vergleich } from './regeln.js';

const FORMATE = [['quer', 'Quer', 1200, 675], ['quadrat', 'Quadrat', 1080, 1080], ['hoch', 'Hoch', 1080, 1350]];
const HELL = '#FBF6E9', LEISE = '#C3D0D9', MINT = '#A5DBC6', NACHT = '#04192F', FELD = '#0B2540';

export function baueBild(d, geo, lies) {
  const dialog = document.getElementById('bild-dialog'), flaeche = el('canvas', { role: 'img' }); let form = FORMATE[0];
  const wahl = FORMATE.map(f => el('button', { type: 'button', 'aria-pressed': f === form, onclick: () => { form = f; zeichne(); } }, f[1], el('span', {}, `${f[2]} × ${f[3]}`)));
  const laden = el('button', { type: 'button', class: 'knopf', onclick: () => flaeche.toBlob(b => { const a = el('a', { href: URL.createObjectURL(b), download: `radunfaelle-berlin-${form[0]}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png') }, 'Bild herunterladen');
  dialog.append(el('div', { class: 'bild-kopf' }, el('h2', { id: 't-bild' }, 'Bild deiner Auswahl'), el('button', { type: 'button', class: 'knopf still', onclick: () => dialog.close() }, 'Schließen')), el('div', { class: 'bild-formate', role: 'group', 'aria-label': 'Format' }, wahl), el('div', { class: 'bild-vorschau' }, flaeche), el('div', { class: 'bild-fuss' }, laden, el('p', {}, 'Das Bild entsteht auf deinem Gerät. Nichts wird hochgeladen.')));
  document.getElementById('bild-auf').onclick = () => { zeichne(); dialog.showModal(); };

  function zeichne() {
    const [, , W, H] = form, quer = W > H, { z, A, B, seitenText, karte, strasse } = lies(), c = flaeche.getContext('2d');
    wahl.forEach((b, i) => b.setAttribute('aria-pressed', FORMATE[i] === form)); flaeche.width = W; flaeche.height = H;
    const schrift = (px, dick, eng) => { c.font = `${dick} ${px}px Archivo`; if ('fontStretch' in c) c.fontStretch = eng ? 'condensed' : 'normal'; };
    const zeilen = (t, breite) => { const r = ['']; for (const w of t.split(' ')) { const n = r.at(-1) ? r.at(-1) + ' ' + w : w; if (c.measureText(n).width > breite && r.at(-1)) r.push(w); else r[r.length - 1] = n; } return r; };
    const absatz = (t, x, y, breite, hoehe, farbe) => { c.fillStyle = farbe; for (const l of zeilen(t, breite)) { c.fillText(l, x, y); y += hoehe; } return y; };
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = NACHT; c.fillRect(0, 0, W, H);
    const rand = 48, spalte = quer ? 430 : W - 2 * rand, fuss = quer ? 112 : 166;
    // Text
    const nurSchwere = z.schwere.length === 1, filter = [z.tage.length && tageText(z.tage, TAGE_KURZ), z.zeit.length && zeitText(z.zeit), ...z.wer.map(i => GRUPPEN[i]), ...(nurSchwere ? [] : z.schwere.map(i => SCHWERE[i]))].filter(Boolean).join(', ');
    const seiten = B ? [['A', z.a, A], ['B', z.b, B]] : [['', z.a, A]], neben = !quer && B, breite = neben ? (spalte - 40) / 2 : spalte, saetze = B ? [...vergleich(A, B, z.a, z.b, d.jahre.length).slice(0, -1), 'Mehr Unfälle heißt nicht gefährlicher.'] : []; let tief;
    const text = m => { // m: Massstab. Lange Auswahlen werden kleiner gesetzt, bis sie passen.
      c.fillStyle = NACHT; c.fillRect(0, 0, W, H);
      let y = quer ? 82 : 92; schrift(quer ? 38 : 52, 800, true); y = absatz('Wo Radunfälle passieren', rand, y, spalte, quer ? 42 : 56, HELL) + (quer ? 14 * m : 8); tief = y;
      seiten.forEach(([buchstabe, s, e], i) => {
        const x = rand + (neben ? i * (breite + 40) : 0); let q = neben ? y : tief; const kopf = ((buchstabe ? buchstabe + ': ' : '') + seitenText(s)).replace(/ bis /g, '\u00a0bis\u00a0');
        schrift((quer ? 22 : 27) * m, 600); q = absatz(kopf[0].toUpperCase() + kopf.slice(1), x, q + 8, breite, (quer ? 27 : 33) * m, MINT);
        const px = (B ? (quer ? 58 : 72) : quer ? 88 : 104) * m; schrift(px, 800, true); q += px * .74 - 6; c.fillStyle = HELL; c.fillText(zahl(e.n), x, q); q += (quer ? 28 : 34) * m;
        schrift((quer ? 19 : 24) * m, 500); q = absatz(ergebnis(e, z).filter(Boolean).join(' '), x, q, breite, (quer ? 25 : 31) * m, HELL) + (quer ? 14 * m : 6); tief = Math.max(tief, q);
      });
      if (filter) { schrift((quer ? 18 : 23) * m, 600); tief = absatz('Auswahl: ' + filter, rand, tief + 4, spalte, (quer ? 24 : 30) * m, MINT) + 6; }
      if (saetze.length) { schrift((quer ? 18 : 23) * m, 500); tief = absatz(saetze.join(' '), rand, tief + 4, spalte, (quer ? 24 : 30) * m, LEISE); }
    };
    let m = 1; do text(m); while (tief > (quer ? H - fuss - 4 : H * .52) && (m -= .06) > .6);
    // Karte
    const kx = quer ? rand + spalte + 30 : 0, ky = quer ? 0 : Math.round(tief + 6), kb = W - kx, kh = H - fuss - ky, k = document.createElement('canvas'); k.width = kb; k.height = kh; const kc = k.getContext('2d');
    // Der Ausschnitt folgt nur der Auswahl, nie der Karte der Seite: die kann woanders stehen oder gerade fahren.
    const aus = sichtAuf(geo, z.a.ort, ...(z.b ? [z.b.ort] : [])), irgend = z.a.ort.typ !== 'stadt' || (z.b && z.b.ort.typ !== 'stadt');
    const v = einpassen(aus, kb * .97, kh * .97, irgend ? { l: 0, o: 0, r: 0, u: quer ? 30 : 38 } : undefined), e = z.b && z.aktiv === 'b' ? B : A, bez = !e.zelle, res = stufeFuer(v.s), s = bez ? { n: e.bezirk } : jeSechseck(d, e, res);
    zeichneGrund(kc, geo, v, kb, kh, 1); if (bez) zeichneBezirke(kc, geo, s.n, klassenGrenzen(s.n), v, kb, kh, 1); else zeichneSechsecke(kc, geo, d.stufen[res], s, klassenGrenzen(s.n), v, kb, kh, 1, irgend ? (st, i) => karte.liegtIn(z.a.ort, st, i) || (z.b && karte.liegtIn(z.b.ort, st, i)) : null);
    // Hinweis unten rechts: darunter stehen weder Namen noch Marken
    const jahreVerschieden = z.b && String(z.a.jahre) !== String(z.b.jahre), leg = `Je heller ${bez ? 'der Bezirk' : 'das Sechseck'}, desto mehr Unfälle${jahreVerschieden ? ` (Karte: ${z.aktiv.toUpperCase()})` : ''}`;
    schrift(quer ? 15 : 19, 500); const lb = c.measureText(leg).width + 32, lx = W - 8 - lb, ly = H - fuss - (quer ? 36 : 42), lh = quer ? 28 : 34, sperre = [[lx - kx - 6, ly - ky - 6, kb, kh]], groesse = 1.35;
    const zwei = z.b && !gleicherOrt(z.a.ort, z.b.ort), orte = zwei ? [z.a.ort, z.b.ort] : [z.a.ort]; zeichneAuswahl(kc, geo, z.a.ort, v, kb, kh, 1, false, groesse); if (zwei) zeichneAuswahl(kc, geo, z.b.ort, v, kb, kh, 1, true, groesse);
    const marken = zwei ? setzeMarken(geo, orte, v, kb, kh, { frei: [8, 8, kb - 8, kh - 8], zu: sperre, namen: namenLage(kc, geo, v, kb, kh, { groesse, sperre, orte }).liste, g: groesse }) : [];
    zeichneNamen(kc, geo, v, kb, kh, { groesse, strasse, sperre, orte, marken: [...marken.filter(Boolean).map(m => markenFeld(m, v, kb, kh)), ...umrissFelder(orte, v, kb, kh, groesse, 60)] }); marken.forEach((m, i) => zeichneMarke(kc, m, 'AB'[i], v, kb, kh));
    c.drawImage(k, kx, ky);
    schrift(quer ? 15 : 19, 500); c.textAlign = 'right'; c.globalAlpha = .82; c.fillStyle = NACHT; c.fillRect(lx, ly, lb, lh); c.globalAlpha = 1; c.fillStyle = HELL; c.fillText(leg, W - 24, H - fuss - 16); c.textAlign = 'left';
    // Fuss
    c.fillStyle = FELD; c.fillRect(0, H - fuss, W, fuss); const px = quer ? 13.5 : 16.5, mark = quer ? 240 : 275, breitF = W - mark - 2 * rand;
    schrift(px, 600); let f = absatz('Nur polizeilich erfasste Unfälle mit Verletzten oder Getöteten. Die Anzahl ist kein Risiko.', rand, H - fuss + (quer ? 28 : 34), breitF, px * 1.35, HELL); schrift(px, 400); absatz(`${QUELLE_BILD} ${KARTE_KURZ}`, rand, f, breitF, px * 1.35, LEISE);
    const mx = W - rand - mark + 34, my = H - fuss / 2; c.fillStyle = '#FBEED0'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 13, a = i * Math.PI / 4; c.lineTo(mx + 13 + Math.sin(a) * r, my - Math.cos(a) * r); } c.fill();
    schrift(quer ? 18 : 21, 700); c.fillStyle = HELL; c.textBaseline = 'middle'; c.fillText('Miskatonic Analytics', mx + 34, my + 1);
    flaeche.setAttribute('aria-label', `Vorschau: ${seiten.map(([, s, e]) => `${seitenText(s)}: ${zahl(e.n)} Radunfälle`).join('; ')}`);
  }
}
