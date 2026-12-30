# Wo Radunfälle passieren (Berlin)

Eine kurze Erzählung und eine Karte zum Erkunden: Wo und wann passieren in Berlin Radunfälle, und wer ist beteiligt? Grundlage sind die Unfälle mit verletzten oder getöteten Personen aus dem Unfallatlas, 2018 bis 2025.

Online: https://miskatonic-analytics.com/radunfaelle/

## Lokal starten

Braucht Python 3, sonst nichts.

    python3 starten.py

Dann http://127.0.0.1:8140/ öffnen. Die Seite besteht aus fertigen Dateien in `seite/`, es gibt keinen Bauschritt. Sie lädt nichts von fremden Servern.

## Aufbau

- `seite/`: die Seite mit Texten (`js/inhalt.js`), Regeln für kleine Fallzahlen (`js/regeln.js`) und Daten (`daten/`)
- `aufbereitung/`: erzeugt die Daten aus den Rohdaten, braucht Node, `curl` und `unzip`

      bash aufbereitung/holen.sh
      node aufbereitung/unfaelle.js
      node aufbereitung/pruefe-wochentag.js
      node aufbereitung/kapitel.js
      node aufbereitung/grundkarte.js

## Was in den Daten steht und was nicht

Die Dateien enthalten keine genauen Orte, sondern Sechsecke. Sechsecke mit weniger als 10 Unfällen gehen im nächstgrößeren auf. Getötete sind nicht einzeln erkennbar. Der Wochentag steht in einer eigenen Tabelle je Bezirk und Uhrzeit, damit er sich bei keinem einzelnen Unfall ausrechnen lässt. `pruefe-wochentag.js` prüft das.

Wie viele Menschen wo Rad fahren, steht nicht in den Daten. Mehr Unfälle an einem Ort heißen deshalb nicht, dass er gefährlicher ist.

## Quellen

**Unfälle:** © Statistische Ämter des Bundes und der Länder, Deutschland, 2024. Dieses Werk ist lizensiert unter der Datenlizenz Deutschland - Namensnennung - Version 2.0 (https://www.govdata.de/dl-de/by-2-0). Quelle: [Unfallatlas](https://unfallatlas.statistikportal.de/), Datenjahre 2018–2025.
**Die Daten wurden bearbeitet:** auf Radunfälle in Berlin gefiltert und in Sechsecken zusammengefasst.

| Was | Quelle | Lizenz |
|---|---|---|
| Karte und Ortsnamen, vereinfacht | Geoportal Berlin | [Datenlizenz Deutschland – Zero – Version 2.0](https://www.govdata.de/dl-de/zero-2-0) |
| Amtliche Summen | Amt für Statistik Berlin-Brandenburg | [CC BY 3.0 DE](https://creativecommons.org/licenses/by/3.0/de/) |
| Radzählstellen, eigene Auswertung | Senatsverwaltung für Mobilität, Berlin | Datenlizenz Deutschland – Zero – Version 2.0 |
| Schrift Archivo | The Archivo Project Authors | SIL Open Font License 1.1, Text in `seite/schriften/OFL.txt` |
| h3-js 4.5.0 | Uber Technologies | Apache 2.0, Text in `seite/bibliothek/` |
