// Einrasten: Einmal scrollen fuehrt genau einen Haltepunkt weiter, mit ruhiger Fahrt (ease-in-out).
// Eigene Steuerung statt CSS-Einrasten: Nur so sind Dauer und Kurve festgelegt, und der Nachlauf des Trackpads loest keinen zweiten Schritt aus.
// Unberuehrt bleiben Scrollleiste, Zoom, der Fuss der Seite, eigene Scrollflaechen (Trefferliste) und das Vollbild zum Erkunden.
import { ruhig } from './dom.js';

const DAUER = 750, WARTEN = 400, PAUSE = 160; // Millisekunden: Fahrt, fruehester zweiter Schritt, Luecke zwischen zwei Gesten
const weich = t => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2), hier = () => scrollY;
let punkte = () => [], zeige = () => {}; // punkte(): [{ y, el, teil }] von oben nach unten. zeige(el, fahrt): Bild zum Schritt
let fahrt = null, merk = 0, stand = null, stockung = -1e9, amLeisten = 0;

export const faehrt = () => !!fahrt;
const verdeckt = () => document.documentElement.classList.contains('karte-offen'), gezoomt = () => (window.visualViewport?.scale || 1) > 1.02, grob = () => matchMedia('(pointer:coarse)').matches; // grob: Finger, also Bildschirmtastatur und ein- und ausfahrende Leisten
const naechster = (l, y) => l.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));

export function fahre(ziel, { sofort } = {}) {
  const von = hier(), weg = ziel.y - von; merk = 0; amLeisten = 0; fahrt = { ziel }; zeige(ziel.el, true);
  const fertig = () => { fahrt = null; stand = ziel; zeige(ziel.el); const m = merk; merk = 0; if (m) schritt(m); };
  if (sofort || ruhig.matches || Math.abs(weg) < 2) { scrollTo({ top: ziel.y, behavior: 'instant' }); fertig(); return; }
  const diese = fahrt, dauer = Math.min(1300, DAUER + Math.max(0, Math.abs(weg) / innerHeight - 1.6) * 110); let t0 = 0, zuletzt = 0;
  const bild = t => {
    if (fahrt !== diese) return; if (verdeckt()) { fahrt = null; merk = 0; return; } // das Vollbild hat uebernommen
    t0 ||= t; if (zuletzt && t - zuletzt > 100) stockung = performance.now(); zuletzt = t; const p = Math.min(1, (t - t0) / dauer);
    scrollTo({ top: von + weg * weich(p), behavior: 'instant' }); if (p < 1) requestAnimationFrame(bild); else fertig();
  }; requestAnimationFrame(bild);
}
export const fahreZu = (el, teil = 0, o) => { const l = punkte().filter(p => p.el === el); if (l.length) fahre(l.find(p => p.teil >= teil) || l.at(-1), o); };
export const aufPunkt = () => { if (stand) fahreZu(stand.el, stand.teil, { sofort: true }); }; // das Fenster kann inzwischen anders gross sein
// Nach Drehen, neuer Textlaenge oder dem Vollbild: wieder genau auf den Punkt
export const richteAus = o => { if (fahrt || verdeckt()) return; const l = punkte(), y = hier(); if (y > l.at(-1).y + 2) return; if (stand) fahreZu(stand.el, stand.teil, o); else { const n = naechster(l, y); if (Math.abs(n.y - y) < innerHeight * .35) fahre(n, o); } };

const wohin = richt => { const y = hier(), l = punkte(); return richt > 0 ? l.find(p => p.y > y + 4) : l.findLast(p => p.y < y - 4); };
function schritt(richt) {
  if (fahrt && Math.sign(fahrt.ziel.y - hier()) === richt) { merk = richt; return; } // schon unterwegs: danach gleich weiter
  const z = wohin(richt); if (z) fahre(z);
}
const eigeneFlaeche = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return true; return false; };

// ---- Mausrad und Trackpad. Der Nachlauf wird nur langsamer. Neu ist eine Geste nach einer Pause, nach einem Richtungswechsel oder wenn sie ploetzlich wieder deutlich schneller wird.
// Ein langer Fingerweg auf dem Trackpad bleibt ein Schritt, auch wenn sein Tempo schwankt: Das aendert sich langsamer als bei einem neuen Wischen.
const G = { zeit: -1e9, richt: 0, summe: 0, hoch: 0, faellt: false, offen: false, seit: -1e9, l: [], t: [], fein: false, frei: false }; // fein: Trackpad, keine festen Rasten wie am Mausrad
function neueGeste(zeit, m, richt, fein) {
  const luecke = zeit - G.zeit; G.zeit = zeit; G.fein = fein || (G.fein && luecke < 1000);
  if (richt !== G.richt && m < 4 && luecke < PAUSE) return false; // Finger rollt beim Abheben etwas zurueck
  if (richt !== G.richt || (luecke > PAUSE && performance.now() - stockung > 350)) Object.assign(G, { richt, summe: 0, hoch: 0, faellt: false, offen: true, l: [], t: [], frei: false });
  G.summe += m; G.l.push([zeit, m]); if (G.l.length > 4) G.l.shift();
  const tempo = G.l.length < 4 ? m / 16 : (G.l[1][1] + G.l[2][1] + G.l[3][1]) / Math.max(12, zeit - G.l[0][0]), alt = zeit - G.seit; // Pixel je Millisekunde
  G.t = G.t.filter(x => zeit - x[0] < PAUSE); G.t.push([zeit, tempo]);
  if (!G.faellt) { G.hoch = Math.max(G.hoch, tempo); if (tempo < .7 * G.hoch) G.faellt = true; else if (!G.offen && !G.fein && alt > 900) { G.offen = true; G.summe = 4; } } // wer immer weiter dreht, kommt auch weiter
  else if (alt > WARTEN && tempo > Math.min(...G.t.map(x => x[1])) * 1.6 + .25) Object.assign(G, { faellt: false, hoch: tempo, offen: true, summe: 4, frei: false });
  if (!G.offen || G.summe < 4) return false; G.offen = false; G.seit = zeit; return true;
}
function rad(e) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || verdeckt() || gezoomt() || eigeneFlaeche(e.target)) return;
  const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1), richt = Math.sign(d), neu = neueGeste(e.timeStamp, Math.abs(d), richt, !e.deltaMode && e.wheelDeltaY % 120 !== 0), y = hier(), l = punkte(), ende = l.at(-1).y;
  if (!fahrt && richt > 0 && y >= ende - 2 && (neu || G.frei)) { G.frei = true; return; } // Fuss der Seite: frei nach unten
  if (!fahrt && richt < 0 && y > ende + 2 && (neu || G.frei)) { // und frei zurueck, aber nicht ueber den letzten Punkt hinaus
    G.frei = true; if (!e.cancelable) { amLeisten = 1; return; } e.preventDefault(); const z = Math.max(ende, y + d); scrollTo({ top: z, behavior: 'instant' }); if (z === ende) { G.frei = false; stand = l.at(-1); zeige(stand.el); } return;
  }
  if (richt < 0 && y <= 0 && !fahrt) return;
  if (e.cancelable) e.preventDefault(); if (neu) schritt(richt);
}

// ---- Finger: eine Beruehrung, hoechstens ein Schritt, egal wie lang, schnell oder schraeg. Der naechste braucht eine neue Beruehrung.
// Freies Scrollen ist dafuer vom ersten Ereignis an gesperrt: Sonst laeuft eine Geste, die seitlich oder im Bogen beginnt, mit Schwung ueber mehrere Punkte.
// Normal bleibt alles mit zwei Fingern, vergroessert, beim Tippen in ein Feld, in eigenen Scrollflaechen und im Fuss.
let F = null, leine = null; // F.art: '' offen, 'schritt' verbraucht, 'frei'. leine: Hoehe, an der eine freie Geste begann
const fingerAn = e => { if (e.touches.length > 1 && F) F.neu = true; else F = { art: '', x: e.touches[0].clientX, y: e.touches[0].clientY, ab: hier() }; leine = null; };
function fingerZieht(e) {
  if (!F || e.touches.length !== 1) return; const { clientX: x, clientY: y } = e.touches[0]; if (F.neu) Object.assign(F, { x, y, ab: hier(), neu: false }); const dx = x - F.x, dy = y - F.y;
  if (!F.art) {
    if (!dx && !dy) return; const ende = punkte().at(-1).y, steil = Math.abs(dy) > Math.abs(dx);
    if (verdeckt() || gezoomt() || document.activeElement?.matches('input') || eigeneFlaeche(e.target)) F.art = 'frei';
    else if (!fahrt && (F.ab > ende + 2 || (steil && (dy < 0 ? F.ab >= ende - 2 : F.ab <= 2)))) { F.art = 'frei'; leine = F.ab; } // Fuss der Seite; ganz oben: Ziehen zum Neuladen
  }
  if (F.art === 'frei') return; if (e.cancelable) e.preventDefault(); else leine ??= F.ab;
  if (F.art || Math.abs(dy) <= 16 || Math.abs(dy) < Math.abs(dx) * .8) return; F.art = 'schritt';
  if (dy < 0 && !fahrt && hier() >= punkte().at(-1).y - 2) scrollBy({ top: innerHeight * .7, behavior: ruhig.matches ? 'instant' : 'smooth' }); else schritt(dy < 0 ? 1 : -1);
}
// Auch eine freie Geste kommt mit ihrem Schwung hoechstens einen Punkt weit, aus dem Fuss zurueck nur bis zum letzten.
function halteLeine() {
  if (leine === null || F || fahrt || verdeckt() || gezoomt()) return; const y = hier(), l = punkte(), ende = l.at(-1).y;
  const z = leine > ende + 2 ? y < ende - 2 && l.at(-1) : y > leine + 4 ? leine < ende - 2 && l.find(p => p.y > leine + 4) : y < leine - 4 && l.findLast(p => p.y < leine - 4); if (z) { leine = null; fahre(z); }
}

// ---- Tasten
function taste(e) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || verdeckt() || e.target.closest?.('input,textarea,select,[contenteditable],[role=listbox]')) return;
  const leer = e.key === ' '; if (leer && e.target.closest?.('button,a,summary')) return;
  const richt = e.key === 'ArrowDown' || e.key === 'PageDown' || (leer && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' || (leer && e.shiftKey) ? -1 : 0; if (!richt) return;
  const y = hier(), ende = punkte().at(-1).y; if (!fahrt && (richt > 0 ? y >= ende - 2 : y > ende + (e.key === 'ArrowUp' ? 60 : innerHeight * .9))) return;
  if (richt < 0 && y <= 0) return; e.preventDefault(); if (!(e.repeat && fahrt)) schritt(richt);
}

export function starteRasten(o) {
  ({ punkte, zeige } = o); stand = punkte()[0];
  addEventListener('wheel', rad, { passive: false }); addEventListener('touchstart', fingerAn, { passive: true }); addEventListener('touchmove', fingerZieht, { passive: false }); addEventListener('keydown', taste);
  let ruhe = 0; const ankommen = () => { const l = punkte(), y = hier(); if (amLeisten && !fahrt && !verdeckt() && y < l.at(-1).y - 2) fahre(l.at(-1)); amLeisten = 0; leine = null; };
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (e.touches.length) { if (F) F.neu = true; return; } F = null; halteLeine(); if (leine !== null) { clearTimeout(ruhe); ruhe = setTimeout(ankommen, 200); } }, { passive: true });
  addEventListener('scroll', () => {
    if (fahrt || verdeckt()) return; const y = hier(); if (stand && Math.abs(stand.y - y) > 4) stand = null; // von Hand verschoben: dort stehen lassen
    halteLeine(); if (F || (!amLeisten && leine === null)) return; clearTimeout(ruhe); ruhe = setTimeout(ankommen, 140);
  }, { passive: true });
  let breit = innerWidth, hoch = innerHeight; addEventListener('resize', () => { const s = stand; if (innerWidth === breit && Math.abs(innerHeight - hoch) < (grob() ? 130 : 1)) return; breit = innerWidth; hoch = innerHeight; if (!s || document.activeElement?.matches('input')) return; setTimeout(() => { stand = s; richteAus({ sofort: true }); }, 160); });
  document.addEventListener('focusin', e => { const s = e.target.closest?.('.schritt'); if (!s || e.target === s || verdeckt() || !e.target.matches(':focus-visible') || (e.target.matches('input') && grob())) return; const t = [...s.querySelectorAll('.teil')].findIndex(t => t.contains(e.target)); setTimeout(() => { if (!fahrt && !verdeckt() && !(stand?.el === s && (t < 1 || Math.floor(stand.teil) === t))) fahreZu(s, Math.max(0, t)); }, 0); }); // mit der Tabulatortaste angekommen
  document.addEventListener('focusout', e => { if (e.target.matches?.('input')) setTimeout(() => { if (!document.activeElement?.matches('input')) richteAus(); }, 300); }); // Bildschirmtastatur zu: zurueck auf den Punkt
}
