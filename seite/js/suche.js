// Ortssuche nur mit mitgelieferten Namen. Kein Suchdienst, kein Standort.
import { zuGrad } from './daten.js';
import { kreuzungText } from './zustand.js';
import { el } from './dom.js';
let orte = null, laden = null;
export const holeOrte = () => (laden ??= fetch('daten/orte.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(o => { o.norm = o.strassen.map(s => norm(s[0])); return (orte = o); }).catch(f => { laden = null; throw f; }));
const norm = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/strasse/g, 'str').replace(/str\./g, 'str').replace(/[^a-z0-9]+/g, ' ').trim();

// Feine Sechsecke im Umkreis von 40 m um den Kreuzungspunkt. Gibt es dort keins, das naechstgroessere als Umgebung.
export function kreuzungZellen(k, d) {
  const [, , x, y] = orte.kreuzungen[k], ids = new Set();
  for (let i = 0; i <= 12; i++) { const a = i * Math.PI / 6, r = i === 12 ? 0 : 40; ids.add(window.h3.latLngToCell(...zuGrad(x + Math.cos(a) * r, y + Math.sin(a) * r), 10)); }
  const fein = [...ids].filter(i => d.stufen[10].nr.has(i)); if (fein.length) return { res: 10, ids: fein };
  const grob = window.h3.latLngToCell(...zuGrad(x, y), 9); return d.stufen[9].nr.has(grob) ? { res: 9, ids: [grob] } : null;
}
function finde(t, d) {
  const q = norm(t); if (q.length < 2) return []; const r = [], woerter = q.split(' ');
  const punkte = n => (n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : woerter.every(w => (' ' + n).includes(' ' + w)) ? 3 : n.includes(q) && q.length > 3 ? 4 : 9);
  for (const b of d.bezirke) { const p = punkte(norm(b.name)); if (p < 9) r.push({ p: p - .6, name: b.name, art: 'Bezirk', ort: { typ: 'bezirk', nr: b.nr } }); }
  for (const o of d.ortsteile) { const p = punkte(norm(o.name)); if (p < 9) r.push({ p: p - .5, name: o.name, art: 'Ortsteil', ort: { typ: 'ortsteil', nr: o.nr } }); }
  if (orte) {
    const str = [], hat = woerter.map(() => new Set());
    orte.norm.forEach((n, i) => { const p = punkte(n); if (p < 9) str.push({ p: p + n.length / 200, i }); woerter.forEach((w, k) => { if ((' ' + n).includes(' ' + w)) hat[k].add(i); }); });
    str.sort((a, b) => a.p - b.p); for (const s of str.slice(0, 5)) { const x = orte.strassen[s.i]; r.push({ p: s.p, name: x[0], art: `Straße in ${orte.teile[x[1]]}`, strasse: x }); }
    const erste = new Set(str.filter(s => s.p < 2).slice(0, 2).map(s => s.i)), kr = [];
    orte.kreuzungen.forEach(([a, b], k) => { // zwei Strassen genannt, oder Kreuzungen der besten Strasse
      const A = hat.map(h => h.has(a)), B = hat.map(h => h.has(b));
      if (woerter.length > 1 && A.every((x, i) => x || B[i]) && !A.every(Boolean) && !B.every(Boolean)) kr.push([2, k]); else if (erste.has(a) || erste.has(b)) kr.push([5, k]);
    });
    for (const [p, k] of kr.sort((a, b) => a[0] - b[0]).slice(0, 8)) r.push({ p, name: kreuzungText(orte, k), art: `Kreuzung in ${orte.teile[orte.kreuzungen[k][4]]}`, kreuzung: k });
  }
  return r.sort((a, b) => a.p - b.p).slice(0, 12);
}
let nr = 0;
export function baueSuche(d, { name, platz = 'Bezirk, Ortsteil, Straße oder Kreuzung', gewaehlt }) {
  const id = 'suche' + ++nr, liste = el('ul', { role: 'listbox', id: id + 'l', 'aria-label': 'Treffer', hidden: true }), feld = el('input', { id, type: 'text', inputmode: 'search', enterkeyhint: 'search', role: 'combobox', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: platz, 'aria-expanded': 'false', 'aria-controls': id + 'l', 'aria-autocomplete': 'list' }), meld = el('p', { class: 'nur-vorlesen', role: 'status' });
  let treffer = [], hier = -1;
  const zu = () => { liste.hidden = true; feld.setAttribute('aria-expanded', 'false'); feld.removeAttribute('aria-activedescendant'); hier = -1; };
  const nimm = t => { zu(); feld.value = ''; feld.blur(); gewaehlt(t); };
  const marke = () => { [...liste.children].forEach((li, i) => li.setAttribute('aria-selected', i === hier)); if (hier >= 0) { feld.setAttribute('aria-activedescendant', id + 'o' + hier); liste.children[hier].scrollIntoView({ block: 'nearest' }); } };
  const suche = () => {
    treffer = finde(feld.value, d); hier = treffer.length ? 0 : -1; const kurz = norm(feld.value).length < 2;
    liste.replaceChildren(...treffer.map((t, i) => el('li', { role: 'option', id: id + 'o' + i, onpointerdown: e => e.preventDefault(), onclick: () => nimm(t) }, el('b', {}, t.name), el('span', {}, t.art))));
    if (!treffer.length && !kurz) liste.append(el('li', { class: 'nichts', role: 'option', 'aria-disabled': 'true' }, orte ? 'Nichts gefunden. Bei Kreuzungen beide Straßen eingeben.' : 'Straßen werden geladen …'));
    liste.hidden = kurz; feld.setAttribute('aria-expanded', String(!kurz)); meld.textContent = kurz ? '' : `${treffer.length} Treffer`; marke();
  };
  feld.addEventListener('focus', () => holeOrte().then(() => document.activeElement === feld && feld.value && suche(), () => {})); feld.addEventListener('input', suche);
  feld.addEventListener('blur', () => setTimeout(zu, 120));
  feld.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (treffer.length) { hier = (hier + (e.key === 'ArrowDown' ? 1 : -1) + treffer.length) % treffer.length; marke(); } } else if (e.key === 'Enter' && treffer[hier]) { e.preventDefault(); nimm(treffer[hier]); } else if (e.key === 'Escape') zu(); });
  return el('div', { class: 'suche' }, el('label', { for: id }, name), feld, liste, meld);
}
