// Liest alle Berliner Unfaelle aus den Rohdateien des Unfallatlas. Gemeinsame Grundlage von unfaelle.js und kapitel.js.
const path = require('path'), { execFileSync } = require('child_process');

exports.leseBerlin = function leseBerlin(roh) {
  const alle = [], jahre = [];
  for (let jahr = 2016; jahr <= 2025; jahr++) {
    const zip = path.join(roh, `Unfallorte${jahr}_EPSG25832_CSV.zip`);
    const name = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n').find(n => /\.(csv|txt)$/i.test(n));
    const zeilen = execFileSync('unzip', ['-p', zip, name], { maxBuffer: 1 << 28 }).toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
    const kopf = zeilen[0].split(';');
    // Spalten heissen je Jahr anders: IstSonstig (2016-2018), IstSonstige (ab 2019). Reihenfolge wechselt auch.
    const sp = (...n) => { const i = kopf.findIndex(k => n.includes(k)); if (i < 0) throw Error(`${jahr}: Spalte ${n} fehlt`); return i; };
    const land = sp('ULAND'), felder = zeilen.slice(1).map(z => z.split(';')).filter(f => f[land] === '11');
    if (!felder.length) { console.log(jahr, 'keine Berliner Unfaelle enthalten'); continue; } // 2017 fehlt auch die Spalte IstGkfz
    const s = { jahr: sp('UJAHR'), std: sp('USTUNDE'), tag: sp('UWOCHENTAG'), kat: sp('UKATEGORIE'), rad: sp('IstRad'), pkw: sp('IstPKW'), fuss: sp('IstFuss'),
      krad: sp('IstKrad'), lkw: sp('IstGkfz'), sonst: sp('IstSonstig', 'IstSonstige'), kreis: sp('UKREIS'), lon: sp('XGCSWGS84'), lat: sp('YGCSWGS84'), x: sp('LINREFX'), y: sp('LINREFY') };
    const zahl = t => +t.replace(',', '.');
    const berlin = felder.map(f => {
      const u = { jahr, std: +f[s.std], tag: (+f[s.tag] + 5) % 7, schwer: +(f[s.kat] < 3), bezirk: +f[s.kreis], lat: zahl(f[s.lat]), lon: zahl(f[s.lon]), x: zahl(f[s.x]), y: zahl(f[s.y]) }; // Tag: Atlas 1 = Sonntag, hier 0 = Montag
      for (const k of ['rad', 'pkw', 'fuss', 'krad', 'lkw', 'sonst']) u[k] = f[s[k]] === '1';
      if (+f[s.jahr] !== jahr || !(u.std >= 0 && u.std < 24) || !(u.tag >= 0 && u.tag < 7) || !['1', '2', '3'].includes(f[s.kat]) || !(u.lat > 52.3 && u.lat < 52.7 && u.lon > 13 && u.lon < 13.8) || !(u.bezirk >= 1 && u.bezirk <= 12))
        throw Error(`${jahr}: unerwarteter Wert ${f}`);
      return u;
    });
    jahre.push(jahr); for (const u of berlin) alle.push(u);
  }
  return { alle, jahre };
};
