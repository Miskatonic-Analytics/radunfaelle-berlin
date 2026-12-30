// Erkunden: festes Vollbild mit Karte, Auswahl, Diagrammen, Vergleich und Link.
import { zaehle, zahl, nf, kleineZahl, ohneSechseck } from './daten.js';
import { SCHWELLEN, GRUPPEN, SCHWERE, TAGE_KURZ, GETOETET, NOTIZEN, EINORDNUNG, WOCHENTAG, WEG, KLEINE_ZAHL } from './inhalt.js';
import { Karte, sichtAuf, kartenRand, STUFEN_FARBEN, WENIG, BERLIN } from './karte.js';
import { STADT, leer, ausAdresse, zuAdresse, ortText, jahreText, zeitText, tageText, nurGesamt, tageMoeglich, ordne } from './zustand.js';
import { baueSuche, holeOrte, kreuzungZellen } from './suche.js';
import { baueDiagramme } from './diagramme.js';
import { ergebnis, vergleich } from './regeln.js';
import { baueBild } from './bild.js';
import { el, K, neben, tipp, trennbar } from './dom.js';
import { fahreZu, aufPunkt } from './rasten.js';

export function baueErkunden(d, geo, { verdeckt, standDavor }) {
  const wurzel = K('erkunden'), aussen = [document.querySelector('header'), document.querySelector('.erzaehlung'), document.querySelector('footer')];
  let z = ausAdresse(location.hash, d), orte = null, strasse = null, A = null, B = null, offen = false, mehrere = false, schreiben = 0; const ausLink = !!z; z ??= leer();
  const filter = s => ({ ort: s.ort, jahre: s.jahre, tage: z.tage, zeit: z.zeit, wer: z.wer, schwere: z.schwere }), seite = () => z[z.aktiv], melde = t => (K('meldung').textContent = t), sag = t => (K('sag').textContent = t);

  // ---- Blatt auf dem Telefon: klein, halb, voll
  let stand = 'halb'; const blatt = K('blatt'), griff = K('griff'), hoehen = () => { const h = wurzel.clientHeight; return { klein: 84 + (parseFloat(getComputedStyle(blatt).paddingBottom) || 0), halb: Math.round(h * .5), voll: h - 60 }; };
  function stelle(s) { const neu = stand !== s; stand = s; wurzel.dataset.blatt = s; if (neben.matches) wurzel.style.removeProperty('--blatt'); else wurzel.style.setProperty('--blatt', hoehen()[s] + 'px'); griff.setAttribute('aria-expanded', String(s !== 'klein')); griff.setAttribute('aria-label', { klein: 'Einzelheiten zeigen', halb: 'Einzelheiten vergrößern', voll: 'Karte zeigen' }[s]); K('blatt-inhalt').inert = !neben.matches && s === 'klein'; if (neu && s !== 'voll') karte.neuerRand(); }
  let zug = null, gezogen = false;
  griff.addEventListener('pointerdown', e => { if (e.button || neben.matches) return; griff.setPointerCapture(e.pointerId); zug = { y: e.clientY, h: blatt.offsetHeight, t: performance.now(), letztes: e.clientY, v: 0 }; gezogen = false; });
  griff.addEventListener('pointermove', e => { if (!zug) return; const t = performance.now(); if (Math.abs(e.clientY - zug.y) > 6) { gezogen = true; wurzel.classList.add('zieht'); } if (!gezogen) return; zug.v = .6 * zug.v + .4 * (e.clientY - zug.letztes) / Math.max(1, t - zug.t); zug.letztes = e.clientY; zug.t = t; const h = hoehen(); wurzel.style.setProperty('--blatt', Math.max(h.klein, Math.min(h.voll, zug.h + zug.y - e.clientY)) + 'px'); });
  for (const n of ['pointerup', 'pointercancel']) griff.addEventListener(n, () => { if (!zug) return; if (gezogen) { const h = hoehen(), ziel = blatt.offsetHeight - zug.v * 220; stelle(['klein', 'halb', 'voll'].sort((a, b) => Math.abs(h[a] - ziel) - Math.abs(h[b] - ziel))[0]); } wurzel.classList.remove('zieht'); zug = null; });
  griff.addEventListener('click', () => { if (gezogen) { gezogen = false; return; } stelle({ klein: 'halb', halb: 'voll', voll: 'halb' }[stand]); });
  const passe = () => { if (offen) { stelle(stand); karte.neuerRand(); } }; let breite = 0, spaeter = 0;
  new ResizeObserver(() => { if (!offen || zug) return; stelle(stand); if (breite && breite !== wurzel.clientWidth) { clearTimeout(spaeter); passe(); spaeter = setTimeout(passe, 350); } breite = wurzel.clientWidth; }).observe(wurzel); // nach dem Drehen noch einmal, Safari meldet die Masse in Stufen

  // ---- Karte
  const flaeche = K('karte');
  const karte = new Karte(flaeche, d, geo, {
    rand: (w, h) => { const r = kartenRand(w, h); return neben.matches || stand !== 'klein' ? r : { ...r, u: h - wurzel.clientHeight + hoehen().klein + 46 }; },
    felder: () => { /* Knoepfe, "Mehrere waehlen", Legende. Auf dem Telefon faehrt die Legende noch mit dem Blatt, deshalb zaehlt dort ihr Ziel */
      const f = flaeche.getBoundingClientRect(), g = q => { const r = wurzel.querySelector(q).getBoundingClientRect(); return [r.left - f.left, r.top - f.top, r.right - f.left, r.bottom - f.top]; }, l = g('.legenden-feld');
      if (!neben.matches) { const u = wurzel.clientHeight - hoehen()[stand]; l[1] = u - (l[3] - l[1]); l[3] = u; } return [g('.karten-knoepfe'), g('#mehrere'), l];
    },
    wahl: (id, res) => { const s = seite(), o = s.ort, da = o.typ === 'zellen' && o.res === res, ids = da && o.ids.includes(id) ? o.ids.filter(i => i !== id && mehrere) : da && mehrere ? [...o.ids, id] : [id]; setzeOrt(s, ids.length ? { typ: 'zellen', res, ids } : STADT); if (!mehrere) K('blatt-inhalt').scrollTop = 0; },
    bezirk: nr => { const s = seite(); setzeOrt(s, s.ort.typ === 'bezirk' && s.ort.nr === nr ? STADT : { typ: 'bezirk', nr }); },
    bewegt: () => { merkeKarte(); adresse(); tipp(); },
    tipp: t => { if (!t) return tipp(); const r = flaeche.getBoundingClientRect(); tipp(r.left + t.x, r.top + t.y, [t.ort, ...t.zeilen]); },
    sag, legende: zeigeLegende,
  });
  function setzeOrt(s, ort) { if (!mehrere) strasse = null; s.ort = ort; melde(ordne(z)); neu(); }
  function zeigeLegende({ res, n, grenzen }) {
    const farbe = i => STUFEN_FARBEN[grenzen.length === 1 ? 2 : Math.round(i * 5 / (grenzen.length - 1))], feld = (f, t) => { const i = el('i', {}); i.style.backgroundColor = f; return el('li', {}, i, t); }, bez = res === 'bezirk', orte = z.b && String(z.a.jahre) === String(z.b.jahre) ? [z.a.ort, z.b.ort] : [seite().ort] /* verschiedene Jahre: nur die Seite, die die Karte zeigt */, ohne = bez ? 0 : ohneSechseck(d, z, orte, res), w = bez ? n.slice(1) : n;
    K('legende-titel').textContent = `Radunfälle je ${bez ? 'Bezirk' : 'Sechseck'}`; K('legende').classList.toggle('bezirke', bez);
    K('legende').replaceChildren(...(w.some(x => x > 0 && x < SCHWELLEN.zeigen) ? [feld(WENIG, '<' + SCHWELLEN.zeigen)] : []), ...grenzen.map((g, i) => feld(farbe(i), nf.format(g) + (i + 1 < grenzen.length ? '' : '+'))));
    K('legende-text').textContent = bez ? 'Bei einzelnen Jahren oder Wochentagen zeigt die Karte nur Bezirke, damit die Zahlen nicht zu klein werden und sich kein einzelner Unfall erkennen lässt.' : `Ein Sechseck ist hier rund ${{ 7: '2,3 Kilometer', 8: '900 Meter', 9: '330 Meter', 10: '120 Meter' }[res]} breit.` + (ohne ? ` ${ohne < SCHWELLEN.zeigen ? 'Wenige' : zahl(ohne)} Radunfälle deiner Auswahl liegen in Sechsecken mit zu kleinen Zahlen und fehlen in dieser Stufe.${kleineZahl(ohne) ? ' ' + KLEINE_ZAHL : ''}` : '') + ' Zoomen ändert die Größe.';
  }
  K('plus').onclick = () => karte.zoom(1.7); K('minus').onclick = () => karte.zoom(1 / 1.7); K('alles').onclick = () => { z.karte = null; karte.zuOrt(STADT); adresse(); };
  const setzeMehrere = an => { mehrere = an; K('mehrere').setAttribute('aria-pressed', String(an)); }; K('mehrere').onclick = () => setzeMehrere(!mehrere);

  // ---- Ort suchen
  const beide = () => z.b && z.a.ort.typ !== 'stadt' && z.b.ort.typ !== 'stadt';
  const merkeKarte = () => { z.karte = karte.wunsch.paar ? null : karte.wunsch; };
  const holeZurueck = (...seiten) => { if (seiten.every(s => s.ort.typ === 'stadt' || karte.zeigt(s.ort))) return; karte.geheZu(beide() ? sichtAuf(geo, z.a.ort, z.b.ort) : sichtAuf(geo, seiten.find(s => s.ort.typ !== 'stadt').ort)); merkeKarte(); neu(); }; // gewaehlter Ort liegt neben der Karte
  function nimmOrt(t) {
    const s = seite(); strasse = null; setzeMehrere(false); let text = '';
    if (t.ort) { s.ort = t.ort; karte.geheZu(beide() ? sichtAuf(geo, z.a.ort, z.b.ort) : sichtAuf(geo, t.ort)); }
    else if (t.kreuzung != null) {
      const g = kreuzungZellen(t.kreuzung, d), [, , x, y] = orte.kreuzungen[t.kreuzung], b = g?.res === 9 ? 2200 : 1300; s.ort = g ? { typ: 'zellen', ...g, kreuzung: t.kreuzung } : STADT; karte.geheZu(beide() ? sichtAuf(geo, z.a.ort, z.b.ort) : { x, y, bw: b, bh: b });
      if (g) { if (g.res === 9) text = 'Direkt an dieser Kreuzung sind die Zahlen zu klein. Gezählt ist deshalb das größere Sechseck darum.'; } else text = `${t.name}: In der Umgebung sind unter ${SCHWELLEN.zeigen} Radunfälle in acht Jahren erfasst. So kleine Zahlen zeigen wir nicht einzeln.`;
    } else if (t.strasse) { const [, , x0, y0, x1, y1] = t.strasse; strasse = t.name; s.ort = STADT; const war = z.tage.length || z.a.jahre.length || z.b?.jahre.length; z.tage = []; z.a.jahre = []; if (z.b) z.b.jahre = []; /* sonst zeigt die Karte nur Bezirke */ setzeMehrere(true); karte.geheZu({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, bw: Math.max(1500, (x1 - x0) * 1.2), bh: Math.max(1500, (y1 - y0) * 1.2) }); text = `${t.name} ist weiß markiert. Tippe die Sechsecke an, die dich interessieren.${war ? ' ' + WEG.beide : ''}`; }
    text = `${text} ${ordne(z)}`.trim(); melde(text); merkeKarte(); if (stand !== 'halb') stelle('halb'); neu();
  }
  const suche = baueSuche(d, { name: 'Ort suchen', gewaehlt: nimmOrt }), sucheName = suche.querySelector('label'), feld = suche.querySelector('input'); K('such-platz').append(suche);
  feld.addEventListener('focus', () => { if (neben.matches) return; wurzel.classList.add('zieht'); stelle('voll'); K('blatt-inhalt').scrollTop = 0; setTimeout(() => wurzel.classList.remove('zieht'), 400); }); // ohne Uebergang, sonst rollt Safari zur alten Stelle
  const holeNamen = () => holeOrte().then(o => { orte = o; }, () => {}); wurzel.addEventListener('focusin', e => e.target === feld && holeNamen());

  // ---- Auswahl
  function schalte(f, w) { const ziel = f === 'jahre' ? seite() : z, l = ziel[f], n = l.includes(w) ? l.filter(x => x !== w) : [...l, w].sort((a, b) => a - b); ziel[f] = n.length === { jahre: 8, zeit: 8, tage: 7, wer: 4, schwere: 2 }[f] ? [] : n; const weg = ordne(z); if (weg) melde(weg); neu(); }
  const diagramme = baueDiagramme(d, schalte);
  for (const k of ['a', 'b']) { K('seite-' + k).querySelector('.seite-kopf').onclick = () => { z.aktiv = k; neu(); holeZurueck(z[k]); }; K('seite-' + k).querySelector('.ort-weg').onclick = () => { setzeOrt(z[k], STADT); holeZurueck(...[z.a, z.b].filter(Boolean)); }; }
  K('vergleichen').onclick = () => {
    if (z.b) { z.b = null; z.aktiv = 'a'; } else if (z.a.ort.typ === 'stadt' && !z.a.jahre.length && !z.tage.length) { z.a.jahre = [2019]; z.b = { ort: STADT, jahre: [2024] }; z.aktiv = 'b'; melde('Als Beispiel stehen hier 2019 und 2024. Such einen Ort für B, oder wähle unten andere Jahre.'); }
    else { z.b = { ort: z.a.ort, jahre: [...z.a.jahre] }; z.aktiv = 'b'; melde('Such einen Ort für B oder tippe ihn auf der Karte an.' + (nurGesamt(z) || z.tage.length ? '' : ' Unten kannst du auch andere Jahre wählen.')); }
    if (!z.b) melde(''); if (stand === 'klein') stelle('halb'); K('blatt-inhalt').scrollTop = 0; neu(); holeZurueck(...[z.a, z.b].filter(Boolean));
  };
  K('zuruecksetzen').onclick = () => { z = leer(); strasse = null; setzeMehrere(false); melde(''); karte.zuOrt(STADT); neu(); };
  K('link').onclick = async () => { schreibe(); const b = K('link'), t = b.lastElementChild; try { await navigator.clipboard.writeText(location.href); t.textContent = 'Kopiert'; sag('Link kopiert'); } catch { const f = K('link-feld'); f.hidden = false; f.value = location.href; if (stand === 'klein') stelle('halb'); f.select(); t.textContent = 'Link markiert'; } setTimeout(() => (t.textContent = 'Link'), 2500); };

  function schreibe() { clearTimeout(schreiben); schreiben = 0; if (!offen) return; const h = zuAdresse(z, d); if (location.hash !== h) history.replaceState(history.state, '', h); }
  function adresse() { if (!schreiben) schreiben = setTimeout(schreibe, 350); } // Safari erlaubt nur wenige Aenderungen je Sekunde
  function wiederherstellen() {
    strasse = null; setzeMehrere([z.a, z.b].some(s => s?.ort.typ === 'zellen' && s.ort.ids.length > 1 && s.ort.kreuzung == null)); melde(z.meldung || ''); if (offen) z.meldung = '';
    karte.geheZu(z.karte || (beide() ? sichtAuf(geo, z.a.ort, z.b.ort) : z.a.ort.typ !== 'stadt' && !z.b ? sichtAuf(geo, z.a.ort) : BERLIN), true);
    if ([z.a, z.b].some(s => s?.ort.kreuzung != null) && !orte) holeNamen().then(() => neu()); neu();
  }

  const chip = (t, weg) => el('button', { type: 'button', class: 'chip', 'aria-label': `Auswahl entfernen: ${t}`, onclick: () => { weg(); neu(); } }, t, el('span', { 'aria-hidden': 'true' }, '×'));
  const seitenText = s => `${ortText(s.ort, d, orte)}, ${jahreText(s.jahre, d)}`;
  function neu() {
    A = zaehle(d, filter(z.a)); B = z.b ? zaehle(d, filter(z.b)) : null; wurzel.classList.toggle('vergleich', !!B); K('vergleichen').lastElementChild.textContent = B ? (neben.matches ? 'Vergleich beenden' : 'Beenden') : 'Vergleichen'; K('vergleichen').setAttribute('aria-label', B ? 'Vergleich beenden' : 'Vergleichen'); K('seite-b').hidden = !B; sucheName.textContent = B ? `Ort für ${z.aktiv.toUpperCase()} suchen` : 'Ort suchen';
    for (const [k, s, e] of [['a', z.a, A], ['b', z.b, B]]) {
      if (!s) continue; const f = K('seite-' + k), kopf = f.querySelector('.seite-kopf'), an = !!B && z.aktiv === k, [t, h] = ergebnis(e, z); f.classList.toggle('aktiv', an); kopf.disabled = !B; if (B) kopf.setAttribute('aria-pressed', String(an)); else kopf.removeAttribute('aria-pressed');
      f.querySelector('.ort-name').replaceChildren(...trennbar(ortText(s.ort, d, orte).replace(/^ganz/, 'Ganz'))); f.querySelector('.zeit-name').textContent = jahreText(s.jahre, d); f.querySelector('.ort-weg').hidden = s.ort.typ === 'stadt'; f.querySelector('.gross').textContent = zahl(e.n); f.querySelector('.dazu').textContent = t; f.querySelector('.hinweis').textContent = h;
    }
    griff.querySelector('span').textContent = B ? `A: ${zahl(A.n)}, B: ${zahl(B.n)} Radunfälle` : `${zahl(A.n)} Radunfälle, ${ortText(z.a.ort, d, orte)}`;
    const chips = []; for (const [p, s] of z.b ? [['A: ', z.a], ['B: ', z.b]] : [['', z.a]]) if (s.jahre.length) chips.push(chip(p + jahreText(s.jahre, d), () => { s.jahre = []; }));
    if (z.tage.length) chips.push(chip(tageText(z.tage, TAGE_KURZ), () => { z.tage = []; })); if (z.zeit.length) chips.push(chip(zeitText(z.zeit), () => { z.zeit = []; }));
    for (const w of z.wer) chips.push(chip(GRUPPEN[w], () => { z.wer = z.wer.filter(x => x !== w); })); for (const w of z.schwere) chips.push(chip(SCHWERE[w], () => { z.schwere = []; }));
    K('chips').replaceChildren(...chips); K('zuruecksetzen').hidden = !chips.length && !z.b && z.a.ort.typ === 'stadt'; K('auswahl').hidden = K('zuruecksetzen').hidden;
    K('warnung').replaceChildren(...(B ? vergleich(A, B, z.a, z.b, d.jahre.length) : []).map(t => el('p', {}, t)));
    const wenig = Math.min(A.n, B ? B.n : 1e9) < SCHWELLEN.grob, gesamt = nurGesamt(z), gefiltert = chips.length > 0; K('zu-wenig').hidden = !wenig; K('zu-wenig').textContent = `Diagramme gibt es ab ${SCHWELLEN.grob} Unfällen${B ? ' auf beiden Seiten' : ''}. ${gefiltert ? 'Entferne eine Auswahl oder nimm ein größeres Gebiet.' : 'Nimm ein größeres Gebiet oder mehrere Sechsecke.'}`;
    K('diagramme').hidden = wenig && !gefiltert; K('diagramme').classList.toggle('blass', wenig); const tagAn = z.tage.length > 0, tagGeht = tageMoeglich(z); K('d-jahre').hidden = gesamt || tagAn; K('d-wer').hidden = K('d-schwere').hidden = tagAn; K('tage').hidden = !tagGeht; K('tage-grund').textContent = tagAn ? WOCHENTAG.andere : tagGeht ? '' : WOCHENTAG.grund; K('nur-gesamt').hidden = !gesamt || wenig; K('jahre-hilfe').textContent = B ? `Ein Klick wählt Jahre für ${z.aktiv.toUpperCase()}.` : 'Ein Klick wählt Jahre aus.';
    diagramme(A, B, z);
    const zB = z.b && z.aktiv === 'b', verschieden = z.b && String(z.a.jahre) !== String(z.b.jahre); K('karte-stand').textContent = verschieden ? `Karte zeigt ${zB ? 'B' : 'A'}: ${jahreText(seite().jahre, d)}` : ''; K('karte-stand').hidden = !verschieden;
    karte.zeige({ zaehlung: zB ? B : A, a: z.a.ort, b: z.b && JSON.stringify(z.a.ort) !== JSON.stringify(z.b.ort) ? z.b.ort : null, strasse }); adresse(); if (offen) sag(z.b ? `A: ${zahl(A.n)}, B: ${zahl(B.n)} Radunfälle` : `${zahl(A.n)} Radunfälle ausgewählt`);
  }

  // ---- Feste Texte unter den Diagrammen
  const q = d.kapitel.notiz, p1 = (a, b) => nf.format(+(100 * a / b).toFixed(1)), w = { schwerFrueh: nf.format(q.schwer[0]), schwerSpaet: nf.format(q.schwer[1]), rueckgangSchwer: p1(q.schwer[0] - q.schwer[1], q.schwer[0]), ohneRadFrueh: nf.format(q.schwerOhneRad[0]), ohneRadSpaet: nf.format(q.schwerOhneRad[1]), anteilInnen: p1(...q.innen), anteilAussen: p1(...q.aussen) };
  K('getoetet').append(el('h3', {}, GETOETET.titel), el('ul', {}, GETOETET.zahlen.map(([j, n, u]) => el('li', {}, el('b', {}, n), el('a', { href: u, rel: 'noreferrer' }, j)))), el('p', {}, GETOETET.text));
  K('notizen').append(...[EINORDNUNG, ...NOTIZEN.map(t => t.replace(/\{(\w+)\}/g, (_, k) => w[k]))].map(t => el('p', {}, t)));
  const quellen = K('quellen-dialog'); K('quellen').onclick = () => { if (!quellen.children.length) quellen.append(el('div', { class: 'bild-kopf' }, el('h2', {}, 'Quellen und Hinweise'), el('button', { type: 'button', class: 'knopf still', onclick: () => quellen.close() }, 'Schließen')), ...[...document.querySelectorAll('footer section')].map(s => s.cloneNode(true))); quellen.showModal(); };
  baueBild(d, geo, () => ({ z, A, B, seitenText, karte, strasse }));

  // ---- Auf und zu. Offen steht die Seite dahinter fest, erst der Knopf fuehrt zurueck.
  let zurueckNach = 0, scharf = true, zumFuss = false, rollt = false, ruhe = 0;
  wurzel.addEventListener('wheel', e => { if (!rollt) return; e.preventDefault(); e.stopPropagation(); clearTimeout(ruhe); ruhe = setTimeout(() => (rollt = false), 180); }, { capture: true, passive: false }); // Restschwung vom Scrollen nicht als Zoom nehmen
  function oeffne({ ort, treffer, durchScrollen, ausAdresse: link } = {}) {
    if (offen) return; offen = true; zurueckNach = scrollY; K('schluss').querySelector('input')?.blur(); document.documentElement.classList.add('karte-offen'); wurzel.hidden = false; for (const e of aussen) e.inert = true;
    if (durchScrollen) { rollt = true; clearTimeout(ruhe); ruhe = setTimeout(() => (rollt = false), 180); zurueckNach = null; }
    stelle('halb'); karte.groesse(); karte.neuerRand(standDavor()); if (ort) { z.a.ort = ort; z.b = null; z.aktiv = 'a'; melde(ordne(z)); neu(); } if (treffer) { z = leer(); holeNamen().then(() => nimmOrt(treffer)); }
    if (link) wiederherstellen(); else history.pushState({ karte: 1 }, '', zuAdresse(z, d)); verdeckt(true); requestAnimationFrame(() => wurzel.classList.add('da')); wurzel.focus({ preventScroll: true });
  }
  function schliesse() {
    if (!offen) return; offen = false; clearTimeout(schreiben); schreiben = 0; tipp(); K('bild-dialog').close(); quellen.close(); wurzel.classList.remove('da'); wurzel.hidden = true; for (const e of aussen) e.inert = false; document.documentElement.classList.remove('karte-offen'); scharf = false;
    if (zurueckNach == null) fahreZu(K('schluss'), 0, { sofort: true }); else { scrollTo({ top: zurueckNach, behavior: 'instant' }); aufPunkt(); } verdeckt(false); K('schluss').querySelector('.knopf').focus({ preventScroll: true });
  }
  K('zurueck').onclick = () => { schliesse(); if (history.state?.karte) history.back(); else history.replaceState(null, '', location.pathname + location.search); };
  addEventListener('popstate', () => { const n = ausAdresse(location.hash, d); if (!n) { schliesse(); return; } z = n; if (offen) wiederherstellen(); else oeffne({ ausAdresse: true }); });
  addEventListener('keydown', e => { zumFuss = e.key === 'End'; }); for (const n of ['wheel', 'touchstart']) addEventListener(n, () => { zumFuss = false; }, { passive: true }); // Die Taste Ende fuehrt am Vollbild vorbei zum Fuss
  addEventListener('scroll', () => { if (offen) return; if (zumFuss) { scharf = false; return; } const o = K('tor').getBoundingClientRect().top / innerHeight; if (o > 3) scharf = true; else if (scharf && o < .55 && o > -.4) oeffne({ durchScrollen: true }); }, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden && schreibe());
  wiederherstellen(); if (ausLink) oeffne({ ausAdresse: true });
  return { oeffne };
}
