// Verknuepfte Diagramme aus Knoepfen: einmal gebaut, danach nur angepasst. Jeder Balken ist zugleich Filter.
import { zahl, prozent, nf, kleineZahl } from './daten.js';
import { SCHWELLEN, GRUPPEN, SCHWERE, TAGE, TAGE_KURZ, ABDECKUNG, KLEINE_ZAHL } from './inhalt.js';
import { el, K, tipp } from './dom.js';

const setze = (e, k, v) => (v ? e.setAttribute(k, '') : e.removeAttribute(k)), summe = l => l.reduce((x, y) => x + y, 0), WENIG = SCHWELLEN.zeigen;
// Pfeiltasten innerhalb einer Knopfreihe, nur ein Halt mit Tab
function reihe(kn) { kn.forEach((b, i) => { b.tabIndex = i ? -1 : 0; b.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const n = kn[(i + k + kn.length) % kn.length]; kn.forEach(x => (x.tabIndex = -1)); n.tabIndex = 0; n.focus(); }); }); }
const UHR = Array.from({ length: 8 }, (_, i) => `${i * 3} bis ${i * 3 + 3} Uhr`);

export function baueDiagramme(d, schalte) {
  let S = null; // {a, b, z}
  const zeige = (b, t) => { const an = () => { const r = b.getBoundingClientRect(); tipp(r.left + r.width / 2, r.top, t()); }; b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && an()); b.addEventListener('focus', () => b.matches(':focus-visible') && an()); for (const n of ['pointerleave', 'blur']) b.addEventListener(n, () => tipp()); };
  const mit = (n, g) => { const p = prozent(n, g); return zahl(n) + (p && ` (${p})`); }, satz = (nA, gA, nB, gB) => (S.b ? [`A: ${mit(nA, gA)}`, `B: ${mit(nB, gB)}`] : [`${mit(nA, gA)} Radunfälle`]);
  const zeilen = (feld, i) => satz(S.a[feld][i], summe(S.a[feld]), S.b?.[feld][i], S.b && summe(S.b[feld]));
  const saeulen = (ziel, namen, kurz, feld, wert, tippe) => { const kn = namen.map((n, i) => { const b = el('button', { type: 'button', class: 'saeule', onclick: () => schalte(feld, wert(i)) }, el('em', { 'aria-hidden': 'true' }), el('span', { class: 'staebe' }, el('i', { class: 'a' }), el('i', { class: 'b' })), el('span', { class: 'achse', 'aria-hidden': 'true' }, kurz[i])); zeige(b, () => tippe(i)); return b; }); K(ziel).append(...kn); reihe(kn); return kn; };
  const zeitKn = saeulen('uhr', UHR, UHR.map((_, i) => `${i * 3}–${i * 3 + 3}`), 'zeit', i => i, i => [UHR[i], ...zeilen('zeit', i)]);
  const tagKn = saeulen('tage', TAGE, TAGE_KURZ, 'tage', i => i, i => [TAGE[i], ...zeilen('tag', i)]);
  const jahrKn = saeulen('jahre', d.jahre, d.jahre, 'jahre', i => d.jahre[i], i => { const j = d.jahre[i]; return [String(j), ...(S.b ? [`A: ${zahl(S.a.jahr[i])}`, `B: ${zahl(S.b.jahr[i])}`] : [`${zahl(S.a.jahr[i])} Radunfälle`, S.a.jahr[i] >= WENIG && `davon schwer: ${zahl(S.a.jahrSchwer[i])}`]), ABDECKUNG[j] && `Der Atlas enthält ${nf.format(ABDECKUNG[j])} % der amtlich gezählten Radunfälle in Berlin`]; });
  const balken = (ziel, namen, feld, tippe) => { const kn = namen.map((n, i) => { const b = el('button', { type: 'button', class: 'balken', onclick: () => schalte(feld, i) }, el('span', { class: 'name' }, n), el('span', { class: 'wert' }), el('span', { class: 'bahn a' }, el('i', {}), el('i', { class: 'schwer' })), el('span', { class: 'bahn b' }, el('i', {}))); zeige(b, () => tippe(i)); return b; }); K(ziel).append(...kn); return kn; };
  const werKn = balken('wer', GRUPPEN, 'wer', i => [GRUPPEN[i], ...zeilen('wer', i), !S.b && S.a.wer[i] >= WENIG && `davon schwer: ${mit(S.a.werSchwer[i], S.a.wer[i])}`]);
  const swKn = balken('schwere', SCHWERE, 'schwere', i => [SCHWERE[i], ...zeilen('schwere', i)]); swKn[1].classList.add('ist-schwer');

  // Unter der Mindestzahl steht nur ein blasser, immer gleich hoher Rest
  const hoehe = (e, n, h) => { setze(e, 'data-wenig', n < WENIG); e.style.height = n < WENIG ? '4px' : Math.max(2, 100 * h) + '%'; }, breite = (e, n, w) => { setze(e, 'data-wenig', n < WENIG); e.style.width = n < WENIG ? '4px' : Math.max(.8, 100 * w) + '%'; };
  const druck = (b, an, aus) => { b.setAttribute('aria-pressed', String(an)); setze(b, 'data-aus', aus); };
  function maleSaeulen(kn, A, B, wahl, namen) {
    const ga = summe(A) || 1, gb = B ? summe(B) || 1 : 1, max = B ? Math.max(...[...A].map(x => x / ga), ...[...B].map(x => x / gb), 1e-9) : Math.max(...A, 1);
    kn.forEach((b, i) => { hoehe(b.querySelector('.a'), A[i], B ? A[i] / ga / max : A[i] / max); if (B) hoehe(b.querySelector('.b'), B[i], B[i] / gb / max); b.querySelector('em').textContent = B ? '' : A[i] < WENIG ? `<${WENIG}` : nf.format(A[i]); druck(b, wahl.includes(i), wahl.length && !wahl.includes(i)); b.setAttribute('aria-label', `${namen[i]}: ${B ? `A ${mit(A[i], ga)}, B ${mit(B[i], gb)}` : zahl(A[i]) + ' Radunfälle'}`); });
  }
  function maleBalken(kn, A, B, wahl, schwer) {
    const ga = summe(A) || 1, gb = B ? summe(B) || 1 : 1;
    kn.forEach((b, i) => {
      const [i1, i2] = b.querySelectorAll('.a i'), s = schwer && !B && A[i] >= WENIG && schwer[i] >= WENIG ? schwer[i] : 0; breite(i1, A[i], (A[i] - s) / ga); i2.hidden = !s; if (s) breite(i2, s, s / ga); if (B) breite(b.querySelector('.b i'), B[i], B[i] / gb);
      const p = B ? [prozent(A[i], ga) || zahl(A[i]), prozent(B[i], gb) || zahl(B[i])] : 0; b.querySelector('.wert').replaceChildren(...(B ? ['A ', el('b', {}, p[0]), ' B ', el('b', {}, p[1])] : [el('b', {}, zahl(A[i])), ' ' + prozent(A[i], ga)])); druck(b, wahl.includes(i), wahl.length && !wahl.includes(i));
    });
  }
  return function zeigeDiagramme(a, b, z) {
    S = { a, b, z }; maleSaeulen(zeitKn, a.zeit, b?.zeit, z.zeit, UHR);
    // Unter jedem Diagramm: Hinweis, sobald dort oder in seinen Hinweisfeldern eine Zahl von 10 bis 29 steht
    const hinweis = (ziel, ...l) => { K(ziel + '-klein').textContent = kleineZahl(...l.flatMap(x => (x ? [...x] : []))) ? KLEINE_ZAHL : ''; };
    hinweis('uhr', a.zeit, b?.zeit); const tage = a.tag && (!b || b.tag); hinweis('tage', tage && a.tag, tage && b?.tag); hinweis('jahre', a.jahr, b?.jahr, !b && a.jahr && a.jahrSchwer.filter((_, i) => a.jahr[i] >= WENIG)); hinweis('wer', a.wer, b?.wer, !b && a.wer && a.werSchwer.filter((_, i) => a.wer[i] >= WENIG)); hinweis('schwere', a.schwere, b?.schwere);
    if (tage) maleSaeulen(tagKn, a.tag, b?.tag, z.tage, TAGE);
    if (!a.wer) return; // Wochentag gewaehlt: Jahre, Beteiligte und Schwere sind unbekannt
    maleBalken(werKn, a.wer, b?.wer, z.wer, z.schwere.length ? null : a.werSchwer); maleBalken(swKn, a.schwere, b?.schwere, z.schwere);
    if (!a.jahr || (b && !b.jahr)) return;
    // Jahre: echte Anzahlen. Bei gleichem Ort zeigt die Farbe, welches Jahr zu welcher Seite gehoert.
    const ja = z.a.jahre, jb = z.b?.jahre || [], max = Math.max(...a.jahr, ...(b ? b.jahr : []), 1), einOrt = b && JSON.stringify(z.a.ort) === JSON.stringify(z.b.ort), drin = (l, j) => !l.length || l.includes(j);
    jahrKn.forEach((k, i) => {
      const j = d.jahre[i], A = drin(ja, j), B = b && drin(jb, j), sa = k.querySelector('.a'), sb = k.querySelector('.b'); hoehe(sa, a.jahr[i], a.jahr[i] / max); if (b) hoehe(sb, b.jahr[i], b.jahr[i] / max);
      sa.hidden = !!einOrt && !A && B; sb.hidden = !b || (!!einOrt && !B); setze(sa, 'data-aus', !A); setze(sb, 'data-aus', !B); k.querySelector('em').textContent = b ? '' : a.jahr[i] < WENIG ? `<${WENIG}` : nf.format(a.jahr[i]);
      k.setAttribute('aria-pressed', String((z.aktiv === 'b' ? jb : ja).includes(j))); k.setAttribute('aria-label', `${j}: ${b ? `A ${zahl(a.jahr[i])}, B ${zahl(b.jahr[i])}` : zahl(a.jahr[i]) + ' Radunfälle'}`);
    });
  };
}
