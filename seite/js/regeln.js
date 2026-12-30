// Was darf die Seite zu zwei Zahlen sagen? Gilt gleich fuer Erkunden und Bild. Schwellen stehen in inhalt.js.
import { nf, zahl, prozent, kleineZahl } from './daten.js';
import { SCHWELLEN as S, KLEINE_ZAHL } from './inhalt.js';

const mal = x => nf.format(x < 10 ? Math.round(x * 10) / 10 : Math.round(x));
const flaeche = o => (o.typ === 'zellen' ? `zellen${o.res}/${o.ids.length}` : o.typ);

// Satz zum einzelnen Ergebnis: [Text, Hinweis]
export function ergebnis(e, z) {
  const nur = z.schwere.length === 1 ? z.schwere[0] : -1, mitSchwer = nur < 0 && e.schwer != null && e.n >= S.zeigen, hinweis = e.n < S.zeigen ? 'Zu wenige für Einzelheiten.' : kleineZahl(e.n, mitSchwer ? e.schwer : 0) ? KLEINE_ZAHL : '';
  if (nur === 0) return ['Radunfälle mit nur leicht Verletzten.', hinweis]; if (nur === 1) return ['Radunfälle, bei denen jemand schwer verletzt oder getötet wurde.', hinweis];
  if (!mitSchwer) return [e.n < S.zeigen ? 'Radunfälle' : 'Radunfälle.', hinweis]; const p = prozent(e.schwer, e.n);
  return [`Radunfälle. Bei ${zahl(e.schwer)}${p && ` (${p})`} davon wurde jemand schwer verletzt oder getötet.`, hinweis];
}

// Saetze zum Vergleich zweier Seiten. a, b: Zaehlungen, sa, sb: {ort, jahre}
export function vergleich(a, b, sa, sb, jahreGesamt) {
  const r = [], k = Math.min(a.n, b.n), g = Math.max(a.n, b.n), gross = a.n > b.n ? 'A' : 'B', klein = gross === 'A' ? 'B' : 'A', ja = sa.jahre.length || jahreGesamt, jb = sb.jahre.length || jahreGesamt;
  const gleich = JSON.stringify([sa.ort, sa.jahre]) === JSON.stringify([sb.ort, sb.jahre]);
  if (gleich) return ['A und B sind noch gleich. Ändere bei einer Seite den Ort oder die Jahre.'];
  if (k < S.zeigen) r.push(`Eine Seite hat unter ${S.zeigen} Unfälle. Damit lässt sich nichts vergleichen.`);
  else if (k < S.grob) r.push(`Eine Seite hat weniger als ${S.grob} Unfälle. Unterschiede können Zufall sein.`);
  else if (ja !== jb) r.push('Die Anzahlen sind nicht direkt vergleichbar: A und B umfassen verschieden viele Jahre.');
  else if (flaeche(sa.ort) !== flaeche(sb.ort)) r.push('Die Anzahlen sind nicht direkt vergleichbar.');
  else if (k < S.vergleich) {
    const f = g / k, s = Math.exp(1.96 * Math.sqrt(1 / a.n + 1 / b.n));
    r.push(f / s <= 1.05 ? 'Der Unterschied kann Zufall sein.' : `${gross} hat ungefähr ${mal(f / s)}- bis ${mal(f * s)}-mal so viele Unfälle wie ${klein}. Genauer lässt es sich bei so kleinen Zahlen nicht sagen.`);
  } else r.push(g / k < S.unterschied ? 'Kein deutlicher Unterschied in der Anzahl.' : `${gross} hat rund ${mal(g / k)}-mal so viele Unfälle wie ${klein}.`);
  if (flaeche(sa.ort) !== flaeche(sb.ort) || sa.ort.typ !== 'zellen' && sa.ort.nr !== sb.ort.nr) r.push('Die Gebiete sind verschieden groß.'); // nicht bei gleichem Ort oder gleich vielen Sechsecken einer Groesse
  if (k >= S.zeigen && sa.jahre.includes(2025) !== sb.jahre.includes(2025)) r.push('2025 ist vollständiger erfasst als 2019 bis 2024. Das kann den Vergleich verzerren.');
  if (sa.jahre.includes(2018) !== sb.jahre.includes(2018)) r.push('Für 2018 wissen wir nicht, wie vollständig die Daten sind.');
  r.push('Mehr Unfälle heißt nicht gefährlicher: Wie viele Menschen dort Rad fahren, steht nicht in den Daten.');
  return r;
}
