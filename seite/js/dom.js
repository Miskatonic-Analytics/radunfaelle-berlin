// Kleine Helfer fuer alle Module
export const el = (n, attr = {}, ...kinder) => { const e = document.createElement(n); for (const [k, v] of Object.entries(attr)) k === 'class' ? (e.className = v) : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, '') : v != null && v !== false && e.setAttribute(k, v); e.append(...kinder.flat().filter(k => k != null && k !== false)); return e; };
// Lange Namen fuer schmale Karten: jeder Wortteil ist ein eigenes Stueck und rueckt erst ganz in die naechste Zeile (stil.css, .ort-name span).
// Passt er auch allein nicht, wird er an der Wortfuge getrennt; Strassennamen zusaetzlich nach dem Woerterbuch des Browsers. Nur fuer die Anzeige.
const FUGEN = new Map('Baum|schulen|weg Blanken|felde Charlotten|burg Falken|hagener Friedrichs|felde Friedrichs|hagen Friedrichs|hain Gesund|brunnen Hohen|schönhausen Konrads|höhe Nieder|schöneweide Nieder|schönhausen Ober|schöneweide Reinicken|dorf Rummels|burg Schlachten|see Schmargen|dorf Schmöck|witz Siemens|stadt Stadtrand|siedlung Waidmanns|lust Wilhelm|stadt'.split(' ').map(w => [w.replaceAll('|', ''), w.replaceAll('|', '\u00AD')]));
const wortteil = t => { let ort = false; const s = t.replace(/[A-Za-zÄÖÜäöüß]+/g, w => FUGEN.has(w) ? (ort = true, FUGEN.get(w)) : w.replace(/^(.{4,})(straße|allee|damm|platz|weg|ufer|brücke|chaussee|promenade)$/, '$1\u00AD$2')); return el('span', { class: ort ? 'fuge' : '' }, s); };
export const trennbar = t => t.match(/\s+|(?:Alt-|Neu-)?[^\s,/-]*[,/-]?/g).filter(Boolean).map(s => s.trim() ? wortteil(s) : s);
export const K = id => document.getElementById(id);
export const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
export const neben = matchMedia('(min-width:820px),(orientation:landscape) and (max-height:500px)'); // Text neben der Karte, sonst darunter
// Hinweisfeld an der Maus oder am Finger. zeilen = null blendet aus.
export function tipp(x, y, zeilen) {
  const f = K('tipp'); if (!zeilen) { f.hidden = true; return; }
  f.replaceChildren(el('b', {}, zeilen[0]), ...zeilen.slice(1).filter(Boolean).map(t => el('span', {}, t))); f.hidden = false;
  const b = f.offsetWidth, h = f.offsetHeight; f.style.left = Math.max(8, Math.min(innerWidth - b - 8, x - b / 2)) + 'px'; f.style.top = (y - h - 16 < 8 ? y + 26 : y - h - 16) + 'px';
}
