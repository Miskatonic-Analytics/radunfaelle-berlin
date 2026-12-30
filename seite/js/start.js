import { ladeDaten } from './daten.js';
import { baueGeo } from './karte.js';
import { baueErzaehlung } from './erzaehlung.js';
import { baueErkunden } from './erkunden.js';
import { baueSuche } from './suche.js';
import { fahreZu } from './rasten.js';
import { K } from './dom.js';

history.scrollRestoration = 'manual';
const springe = id => { fahreZu(K(id)); K(id).focus({ preventScroll: true }); };
document.addEventListener('click', e => { const a = e.target.closest('a[data-springe]'); if (!a) return; e.preventDefault(); springe(a.dataset.springe); });

try {
  const [d] = await Promise.all([ladeDaten(), document.fonts.load('800 20px Archivo', 'Aä'), document.fonts.load('600 14px Archivo', 'Aä')]);
  const geo = baueGeo(d.grund); let erkunden; const oeffne = o => erkunden.oeffne(o);
  const erzaehlung = baueErzaehlung(d, geo, { oeffne, suche: baueSuche(d, { name: 'Ort suchen', gewaehlt: treffer => oeffne({ treffer }) }) });
  erkunden = baueErkunden(d, geo, { verdeckt: erzaehlung.verdeckt, standDavor: erzaehlung.stand });
  for (const id of ['sprung', 'sprung-oben']) K(id).onclick = () => oeffne();
  document.documentElement.dataset.bereit = '';
} catch (f) {
  console.error(f); K('anfang-text').textContent = 'Die Daten konnten nicht geladen werden. Bitte lade die Seite neu. Lokal muss sie über einen kleinen Webserver laufen, nicht als Datei.';
}
