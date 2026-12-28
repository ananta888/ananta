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
