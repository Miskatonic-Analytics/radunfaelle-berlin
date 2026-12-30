// ALLE Texte der Kapitel und alle Schwellen stehen nur hier.
// {name} wird durch eine Zahl ersetzt, die aus daten/kapitel.json oder den Unfalldaten kommt (siehe werte() in erzaehlung.js).

export const SCHWELLEN = {
  zeigen: 10,     // Darunter steht nur "unter 10": keine Prozente, keine Vergleiche, keine Diagramme.
  grob: 30,       // 10 bis 29: Zahl mit Warnung. Ab 30: grobe Vergleiche mit Bereich. Prozente nur, wenn beide Zahlen mindestens so gross sind.
  vergleich: 100, // Ab hier Vergleiche ohne Bereich.
  unterschied: 1.3, // Kleinere Unterschiede (unter etwa 30 %) nennt die Seite nicht Veraenderung.
};

export const ANFANG = 'Dieser Punkt steht für einen Unfall mit Fahrrad in Berlin. Jemand wurde verletzt oder getötet, und die Polizei hat den Unfall erfasst.';

// Der Auftakt geht vom Kleinen zum Grossen. Kein echter Einzelfall: nur Durchschnitt und Summen.
export const PLATZ = { zelle: '8a1f1d48b2cffff', name: 'Moritzplatz' };
export const AUFTAKT = [
  { id: 'tag', bild: 'tag', titel: 'An einem durchschnittlichen Tag sind es {proTag}.', text: 'Am Nachmittag liegen sie am dichtesten.' },
  { id: 'platz', bild: 'platz', titel: 'In diesem Sechseck am Moritzplatz waren es {platzZahl} in acht Jahren.', text: 'Es ist rund 120 Meter breit und hier nur ein Beispiel. Wie viele Menschen dort Rad fahren, steht nicht in den Daten.' },
  { id: 'stadt', bild: 'karte', titel: 'In ganz Berlin waren es {gesamt}.', text: 'So viele Radunfälle mit Verletzten oder Getöteten stehen von {vonJahr} bis {bisJahr} in den Daten. Ab hier steht jeder Punkt für zehn.' },
];

export const KAPITEL = [
  {
    id: 'beteiligte', bild: 'beteiligte',
    titel: 'Bei drei von zehn schweren Radunfällen waren nur Räder und Fußgänger beteiligt.',
    text: 'Das sind {radFuss} von {schwerAlle}. Ein Pkw war bei {pkwAnteil} Prozent dabei. „Schwer“ heißt auf dieser Seite immer: Jemand wurde schwer verletzt oder getötet.',
    gruppen: ['nur Räder und Fußgänger', 'mit Pkw', 'mit anderen Fahrzeugen, ohne Pkw'],
    vorsicht: 'Beteiligt heißt nicht verursacht. „Nur Räder“ heißt auch nicht „selbst gestürzt“: Wer ausweicht und ohne Berührung stürzt, kann ebenfalls so gezählt sein.',
  },
  {
    id: 'orte', bild: 'orte',
    titel: 'Sechs von zehn schweren Radunfällen 2025 geschahen, wo es vorher keinen schweren gab.',
    text: 'Das sind {ohneSchweren} von {schwer2025}. Verglichen ist jeweils ein Umkreis von 50 Metern in den Jahren 2018 bis 2024. Bei rund 80 Prozent gab es in diesem Umkreis aber schon irgendeinen Radunfall.',
    gruppen: ['vorher kein Radunfall im Umkreis', 'vorher nur leichte Radunfälle', 'vorher schon ein schwerer'],
    vorsicht: 'Das heißt nicht, dass es überall gleich oft passiert. Und es hängt am Umkreis: Wer weiter schaut, findet öfter einen früheren schweren Unfall.',
  },
  {
    id: 'zufall', bild: 'zufall',
    titel: 'Schlimme Orte sehen später oft von allein besser aus.',
    text: 'An den 50 Orten mit den meisten schweren Radunfällen gab es von 2018 bis 2021 zusammen {vorher}. Von 2022 bis 2025 waren es dort noch {nachher}, also {rueckgang} Prozent weniger. In der ganzen Stadt waren es {rueckgangStadt} Prozent weniger.',
    versuch: 'Probier es aus: Jeder Unfall bleibt an seinem Ort, nur die Jahre werden zufällig neu verteilt. Dann suchen wir wieder die 50 Orte mit den meisten.',
    vorsicht: 'Wer die Orte mit den höchsten Zahlen aussucht, erwischt auch Orte, die gerade Pech hatten. Danach wird es dort meist gewöhnlicher. Das heißt nicht, dass Umbauten nichts bringen. Ein Rückgang allein beweist es nur nicht.',
  },
  {
    id: 'erfassung', bild: 'erfassung',
    titel: 'Rund die Hälfte des Anstiegs 2025 ist bessere Erfassung.',
    text: 'Im Unfallatlas stehen {mehr} Radunfälle mehr für 2025 als für 2024. Rund {durchErfassung} davon kommen daher, dass der Atlas vollständiger ist: Er enthält {anteil2025} statt {anteil2024} Prozent der amtlich gezählten Radunfälle.',
    gruppen: ['durch bessere Erfassung', 'übriger Unterschied'],
    vorsicht: 'Ob der übrige Unterschied ein echter Anstieg ist, bleibt offen. Er kann auch Zufall sein. Warum der Atlas 2025 vollständiger ist, wissen wir nicht.',
    quelle: ['Amt für Statistik Berlin-Brandenburg, H I 2 – j/25, Tabelle 2.7', 'https://download.statistik-berlin-brandenburg.de/eaa91d722426712b/529975472ed3/SB_H01-02-00_2025j01_BE.pdf'],
  },
];

export const SCHLUSS = { titel: 'Und bei dir?', text: 'Such deinen Kiez, deine Straße oder deine Kreuzung. Oder öffne die ganze Karte.' };

export const LEGENDE = {
  einer: 'Ein Punkt = 1 Unfall', tag: 'Ein Punkt = 1 Unfall, verteilt wie im Durchschnitt aller Tage', platz: 'Ein Punkt = 1 Unfall. Im Sechseck angeordnet, nicht am genauen Ort',
  karte: 'Ein Punkt = 10 Unfälle', beteiligte: 'Ein Punkt = 10 schwere Unfälle, 2018 bis 2025', orte: 'Ein Punkt = 1 schwerer Unfall 2025', zufall: 'Ein Punkt = 1 schwerer Unfall',
  erfassung: 'Ein Punkt = 1 Unfall mehr als 2024', sechsecke: 'Je heller das Sechseck, desto mehr Unfälle',
};

// Anteil der im Atlas enthaltenen an allen amtlich gezaehlten RADunfaellen mit Personenschaden in Berlin, Prozent. 2018 fehlt die amtliche Zahl.
export const ABDECKUNG = { 2019: 88.7, 2020: 89.8, 2021: 89.7, 2022: 87.4, 2023: 90.3, 2024: 89.9, 2025: 92.9 };

export const KLEINE_ZAHL = 'Kleine Zahl. Unterschiede können Zufall sein.'; // steht ueberall, wo eine Zahl von 10 bis 29 genannt ist
export const GRUPPEN = ['mit Pkw', 'nur Fahrräder', 'mit Fußgängern, ohne andere Fahrzeuge', 'mit anderen Fahrzeugen, ohne Pkw'];
export const SCHWERE = ['leicht verletzt', 'schwer verletzt oder getötet'];
export const TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const TAGE_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export const QUELLE_BILD = '© Statistische Ämter des Bundes und der Länder, Deutschland, 2024. Dieses Werk ist lizensiert unter der Datenlizenz Deutschland - Namensnennung - Version 2.0 (www.govdata.de/dl-de/by-2-0). Datenjahre 2018–2025, eigene Auswertung: gefiltert und zusammengefasst.';
export const KARTE_KURZ = 'Karte: Geoportal Berlin.';

// Kommt im Erkunden unter den Diagrammen. Gilt nur fuer die ganze Stadt.
export const GETOETET = {
  titel: 'Getötete, ganz Berlin',
  zahlen: [
    [2024, 11, 'https://download.statistik-berlin-brandenburg.de/863112f8c98894d5/3cb32e6c9f2f/SB_H01-02-00_2024j01_BE.pdf'],
    [2025, 5, 'https://download.statistik-berlin-brandenburg.de/eaa91d722426712b/529975472ed3/SB_H01-02-00_2025j01_BE.pdf'],
  ],
  text: 'So viele Menschen starben laut Amt für Statistik bei Radunfällen. Die Zahl gibt es hier nur für die ganze Stadt und je Jahr. Sie ändert sich nicht mit deiner Auswahl. Kleine Zahl. Unterschiede können Zufall sein.',
};
export const NOTIZEN = [
  'Schwere Radunfälle: {schwerFrueh} von 2018 bis 2020, {schwerSpaet} von 2023 bis 2025, also {rueckgangSchwer} Prozent weniger. Auch schwere Unfälle ohne Rad wurden weniger ({ohneRadFrueh} und {ohneRadSpaet}). Woran es liegt, sagen die Daten nicht.',
  'In Mitte und Friedrichshain-Kreuzberg wurde bei {anteilInnen} Prozent der Radunfälle jemand schwer verletzt oder getötet, in den anderen Bezirken bei {anteilAussen} Prozent. Das heißt nicht, dass es innen sicherer ist. Vielleicht werden dort leichte Unfälle nur öfter gemeldet.',
];
// Wochentage stehen in einer eigenen Tabelle, nur mit Bezirk und Tageszeit.
export const WOCHENTAG = {
  grund: 'Den Wochentag gibt es nur für Bezirke und ganz Berlin und nur zusammen mit der Uhrzeit. Sonst ließe sich bei einzelnen Unfällen der Tag ausrechnen.',
  andere: 'Zum Wochentag gibt es nur die Uhrzeit. Mit Jahren, Beteiligten oder Schwere ließe sich bei einzelnen Unfällen der Tag ausrechnen.',
};
export const WEG = {
  tage: 'Den Wochentag gibt es nur für Bezirke und ganz Berlin und nur zusammen mit der Uhrzeit. Er ist deshalb wieder aus.',
  jahre: 'Einzelne Jahre gibt es nur für Bezirke und ganz Berlin. Diese Auswahl ist deshalb wieder aus.',
  beide: 'Einzelne Jahre und Wochentage gibt es nur für Bezirke und ganz Berlin. Diese Auswahl ist deshalb wieder aus.',
};
export const EINORDNUNG = 'Wir zeigen, wo Unfälle erfasst wurden, nicht, wie gefährlich ein Ort ist. Dafür müsste man wissen, wie viele Menschen dort Rad fahren. Berlin zählt das nur an wenigen Stellen. An neun Zählstellen mit durchgehenden Daten wurden 2025 rund 9 Prozent mehr Räder gezählt als 2018. Die einzelnen Orte unterscheiden sich stark.';
