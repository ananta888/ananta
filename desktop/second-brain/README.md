# Handy-Scanner in Ananta Meet

Im Bereich **Second Brain** öffnet **Dokumentenerkennung** den Scanner für den eigenen privaten Raum. Bei mehreren Räumen wählt man zuerst unter **Konfiguration** den Raum. Die Auswahl der zugeordneten Schlange und die zweite Bildlesung gelten pro Browser, Konto und Raum für neue Direktimporte. Die Kamera startet erst auf Knopfdruck. Beim Wechsel zur Konfiguration pausiert sie.

Aus **Ablage** überträgt der Direktimport die Bilder an das gekoppelte Framework. Erst nach gültigem Importbeleg entfernt der Browser den lokalen Direktimport aus der Warteschlange. **Dokumente** zeigt das Ergebnis mit Kategorie und Quelle. Die Volltextsuche steht sofort zur Verfügung. Die gesonderte Freigabe für LightRAG bleibt erhalten.

## Installation und Tests

Die Angular-Änderungen und der mobile Integrationstest gehören zu `../windows/meet-trio.patch` für Meet auf Basis d642364. Im separaten lokalen Letters-Projekt auf Basis 0ded73c die Datei `letters-scan.patch` mit git apply einspielen und die beiden Python-Dateien aus diesem Ordner neben app.py installieren. Den lokalen Tresor und die zugehörige Meet-Bridge neu starten. Alte Aufrufe ohne scan bleiben kompatibel.

Die lokale Installation nutzt Tesseract mit deu+eng. Bei weniger als 80 Prozent mittlerer Wortkonfidenz oder unplausiblem Text liest Qwen3-VL 2B das Foto über llama-mtmd-cli auf der CPU. Die Pfade in ananta_scan.py beziehen sich auf die lokale WSL-Installation. Bei abweichenden Zahlen bleibt die erste Fassung bestehen. Ein nur aus Vision gewonnener Text bleibt prüfpflichtig. Der lokale Qwen3-4B-Dienst auf Port 1234 erhält für die Kategorie nur einen Textauszug. Ohne Antwort greifen die bisherigen Regeln. Die Kategorie ist ein Vorschlag. Das Original bleibt unverändert. Keine automatische Fristübernahme.

Tests im Letters-Projekt einzeln starten, da die alten Tests jeweils einen leeren Testtresor voraussetzen.

```sh
python3 -m unittest test_ananta_scan
python3 -m unittest test_direct
python3 -m unittest test_letters
python3 test_ananta_scan.py
```

Der letzte Aufruf nutzt ein synthetisches schräges Foto und die lokalen Modelle.

## Live-Scan

Im Tab **Live-Scan** wählt man die Aufteilung und das Aufnahmeverfahren. Standardmäßig landen alle bestätigten Blätter in einem Dokument. Alternativ wird jedes Blatt einzeln abgelegt. Das System erkennt einen physischen Blattwechsel anhand der Bildstruktur und im Mehrfachmodus auch über Textvergleich. Die Zuordnung mehrerer Briefe innerhalb eines Stapels erfolgt durch getrennte Serien.

1. Helles Papier auf eine dunkle, ruhige Fläche legen. Alle vier Ecken im Kamerabild halten. Auf **Live-Scan starten** tippen.
2. Kurz ruhig halten. Im Modus **Mehrfachaufnahme** liest Tesseract.js auf dem Gerät verschiedene Einzelbilder mit wechselnder Skalierung und Kontrast. Die letzten drei Lesungen dienen als Vergleich. Für die Annahme müssen zwei Lesungen das gewählte Ziel erreichen (Standard 85 %), mindestens 88 % Wortübereinstimmung gemessen am Dice-Koeffizienten mit Wortanzahlen aufweisen und in allen erkannten Zahlenfolgen übereinstimmen. Das besser bewertete Foto des bestätigten Paars bleibt samt vorläufiger OCR erhalten. Die Konfidenz ist keine Garantie für korrekten Text.
3. Erst nach dem Haken zum nächsten Blatt wechseln. Bei fünf erfolglosen Versuchen das Blatt neu ausrichten. Sehr ähnliche Formulare können als Dubletten gelten. Bei Bedarf **Schnell · Einzelbild** wählen. Dieser Modus prüft nur Bildqualität und Bildstruktur.
4. Über **Serie beenden & prüfen** Seiten auswählen, neu scannen oder verschieben. Vor Bestätigung bleiben Bilder im Arbeitsspeicher. Ein Neuladen verwirft die Entwürfe. Der Direktimport läuft erst nach **Geprüft · ans Second Brain senden**. Für die zusätzliche manuelle Paketverschlüsselung die normale Dokumentenerkennung nutzen.

Die lokale Kameraprüfung startet ab 680 Pixeln an der kurzen Videokante. Der Scanner ist auf maximal zehn Seiten pro Serie und 16 MB pro Dokument ausgelegt. Der Test in test/second-brain-meet-scanner.browser.test.js verwendet einen simulierten Kamerastream und echte Browser-OCR, einen privaten Test-Raum sowie einen temporären Tresor.

## Durchziehen ↑

Für eine Webcam oder die Handykamera im Querformat unter **Live-Scan** die Aufnahmeart **Durchziehen ↑** und die gewünschte Kamera wählen. Erst die obere Blattkante zeigen, links und rechts etwas möglichst dunklen Hintergrund lassen. Sobald der Scanner Text meldet, das Blatt langsam nach oben ziehen. Abstand und Ausrichtung beibehalten, bis die untere Kante sichtbar ist. Nach dem Haken folgt das nächste Blatt. Der Direktimport erfordert wie bisher eine abschließende Prüfung.

Die Erkennung sucht helles Papier mit dunklen Textzeilen. Sie identifiziert keine Personen. Überlappende Aufnahmen werden anhand der Schrift ausgerichtet und bevorzugt zwischen Zeilen zusammengesetzt. Die OCR-Konfidenz bezieht sich hier auf das zusammengesetzte Bild. Bei zu wenig Text, großen leeren Bereichen, Drehungen oder zu wenig Überlappung kann der Abgleich scheitern. Die Vorschau vor der Freigabe auf fehlende oder doppelte Zeilen prüfen. Für kurze oder fast leere Seiten die Aufnahmeart Mehrfachaufnahme verwenden.
