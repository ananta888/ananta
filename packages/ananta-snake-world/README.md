# Ananta Snake World im bestehenden Meet-Raum

Dieses Quellpaket bildet die Welt mit dem Gebirgspass, räumlichen Lerntafeln,
Spitzhacke, Sprung und Adlerflug ab. Die beiden Einstiegspunkte im Chat und
im Raumkopf benutzen denselben zugelassenen Raumsocket. Der Meet-Host
behält Anmeldung, Berechtigungen, Medien und Chat. Das Paket startet keinen Dienst.

## Manuell klettern und Video umschalten

Im Spiel **Klettern** antippen oder **K** drücken. Am nächsten geeigneten Fels
zeigt die Richtungshilfe den Weg. Schon vom Start aus sind Schieferhang und
Granitgrat südlich des Stegs auf vier Seiten begehbar. Auch der Quellfels
behält seine Griffe. Am Fels mit **Einhaken** oder **Leertaste** Kontakt aufnehmen.
Der Stick oder **W/S** bewegt auf und ab, **A/D** seitwärts. Ohne Eingabe
bleibt der Spieler hängen. Bis über die Kante vorwärts steuern. Zum Abstieg
am Rand wieder einhaken und rückwärts steuern. **Loslassen** oder Verstauen
löst den Griff und kann einen Sturz auslösen. Dekorationsfelsen ohne tragende
Kollisionsfläche bieten keinen Halt.

Im Wasserfall-Dialog blendet **Video −** nur das Bild aus. **Video +** holt es
zurück. Die Einstellung liegt im jeweiligen Browser. Bei gesperrtem Speicher
bleibt sie bis zum Schließen der Ansicht erhalten.

## Offline bauen und prüfen

Unter Linux wurden Node 24.11.1, ein gefüllter npm-Cache für das Lockfile,
GNU tar und g++ mit C++17 verwendet. Alle Eingabepfade müssen absolut sein.
Fehlende oder veränderte Eingaben führen zum Abbruch. Die freigegebenen
Modelle, alten Webmodule und privaten Prüfdateien bleiben außerhalb von Git.

| Variable | Externe Eingabe |
| --- | --- |
| ASW_RECAST_DIR | Quellbaum von [Recast und Detour 1.6.0](https://github.com/recastnavigation/recastnavigation/tree/v1.6.0). Die 31 verwendeten Quelldateien und Lizenzbestandteile sind in `direct/game/nav/sources.sha256` gebunden. |
| ASW_FASTNOISE_JS | Unverändertes [FastNoise Lite 1.1.1](https://github.com/Auburn/FastNoiseLite/blob/v1.1.1/JavaScript/FastNoiseLite.js) mit MIT-Lizenzkopf und ursprünglichen Leerzeichen. Der Import prüft den vollständigen Digest. |
| ASW_CAST_DIR | Verzeichnis mit den fünf genehmigten GLBs und den Anpassungsdaten laut `scripts/catalog.js`. Alle sechs Größen und Digests werden geprüft. |

Im Paketverzeichnis ausführen.

```sh
set -eu
umask 077
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run nav
npm run build
npm test
```

Der Navigationsbau reproduziert das ursprüngliche Höhenfeld der 15 Detour-Wege.
Die aktuelle Uferphysik bleibt getrennt. Three.js liefert den geprüften
meshoptimizer für die Horizontgeometrie und die Fernansicht des Panzers.
Die Panzerindizes entstehen erst beim Bau. Die beiden ESM-Dateien landen
in `dist/`. Die Pins in `scripts/pins.js` binden die beiden Ausgaben und die
Navigation. Abweichungen sind zu untersuchen, bevor ein neuer Stand freigegeben wird.

Die CPU-Tests prüfen die gebaute Authority mit zwei synthetischen Empfängern,
die Bewegung und die geometrische Auswahl beider Tafeltasten bei 320, 390 und
1440 CSS-Pixeln. Browser-, Geräte-, Signalisierungs- und E2EE-Abnahme sind
separate Prüfschritte.

## Versionsgrenze

`npm run review` vergleicht beide gebauten Dateien nochmals mit der frischen
Kompilierung. Der frühere 3→4-Vergleich in `scripts/release.js` gehört nur
zum Stand `56556bda82f68c4bca6015477503bf632e5a83aa`. Die folgenden Angaben
gelten ausschließlich dort. Vor der Integration von Version 5 müssen Server,
Berechtigungsprüfung und Browser gemeinsam gegen den aktuellen Host geprüft
werden. Nur die beiden JS-Dateien auszutauschen genügt nicht.

## Optionale Reproduktion des historischen Paketvergleichs (Version 4)

`ASW_AUTH_MODULES` enthält genau den damaligen statischen Auth-Zuwachs mit
29 JS-Modulen, einem Stylesheet und dem Einstieg. `ASW_REVIEW_INPUTS` enthält
nur die folgenden fünf geschützten Eingaben aus dem geprüften Übergang.

- `checks/before.sha256` mit dem vollständigen Ausgangsinventar
- `restore/dist/browser/index.html`
- `restore/src/server.js`
- `restore/src/snake-world-authority-9773d769601419ef7142.js`
- `transition.json` als unveränderte historische Prüfmetadaten

`npm run review` berechnet die 20 Einträge einschließlich Rückweg und den
vollständigen Archivhash im temporären Verzeichnis neu. Es liest keine
Zielmodule aus einem früheren Build. Es prüft den ursprünglichen Stand mit
440 internen und 432 öffentlichen Einträgen, ergänzt 14 öffentliche Module
und die Authority, ersetzt Server und Index und rekonstruiert die Rückkehr
mit erhaltenen versionierten Dateien. Der Archivvergleich verwendet die
ursprünglichen Metadaten und erteilt keine neue Freigabe. Dieses Verfahren
installiert nichts und ist ausschließlich für diese historische Basis geeignet.

## Grenze zum Meet-Host

`direct/game/client.js` exportiert `attachWorld(socket)`. Pro verbundenem
Socket darf der Host die Funktion nur einmal und vor dem Welcome aufrufen.
`direct/game/authority.js` exportiert `worldAuthority(ports)`. Der Server
übergibt seine Mitgliedersuche, Beitrittsprüfung und sichere Sendefunktion.
Er meldet Topologiewechsel und Raumende über `topology` und reicht eingehende
Daten an `receive` vor dem normalen Nachrichtenparser weiter. Nur bei
Rückgabe von `true` ist die Nachricht verarbeitet. Authentifizierte menschliche
Raumteilnehmer erhalten `valleyVersion` 5. Bei Versionsabweichung bleibt die
Spielansicht geschlossen. Video und Sprache müssen weiter funktionieren.

Der bestehende statische Assetbestand einschließlich Effekseer und Figuren
bleibt eine Laufzeitvoraussetzung. Für die spätere Image-Integration sind
die Hook-Punkte im tatsächlichen Meet-Quellstand, die Assetbereitstellung,
die Lizenzen und das Verhalten alter Clients gesondert zu prüfen. Dieses
Paket enthält weder ein Meet-Image noch einen Deployment-Schritt.
