#!/bin/bash
# Laedt alle Rohdaten. Aufruf: bash aufbereitung/holen.sh [Zielordner]   (Vorgabe: rohdaten, nicht im Repo)
set -euo pipefail
ziel="${1:-$(cd "$(dirname "$0")/.." && pwd)/rohdaten}"
mkdir -p "$ziel/geo"; cd "$ziel"
for jahr in 2016 2017 2018 2019 2020 2021 2022 2023 2024 2025; do
  datei="Unfallorte${jahr}_EPSG25832_CSV.zip"
  [ -s "$datei" ] || curl -fsS --retry 2 -o "$datei" "https://www.opengeodata.nrw.de/produkte/transport_verkehr/unfallatlas/$datei"
done
# Amtliche Berliner Geodaten, Datenlizenz Deutschland Zero 2.0
wfs() {
  [ -s "geo/$3.json" ] || curl -fsS --retry 2 --compressed -o "geo/$3.json" \
    "https://gdi.berlin.de/services/wfs/$1?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&TYPENAMES=$1:$2"
}
wfs detailnetz c_strassenabschnitte strassen
wfs gewaesserkarte e_gew_gewaesser_fl wasser
wfs alkis_bezirke bezirksgrenzen bezirke
wfs alkis_ortsteile ortsteile ortsteile
wfs alkis_land landesgrenze land
wfs ua_flaechennutzung d_reale_nutzung_vegetationsbedeckung_2024 gruen
ls -l . geo
