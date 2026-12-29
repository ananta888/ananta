# Handy-Scanner in Ananta Meet

Im Bereich **Second Brain** öffnet **Dokumentenerkennung** den Scanner für den eigenen privaten Raum. Bei mehreren Räumen wählt man zuerst unter **Konfiguration** den Raum. Die Auswahl der zugeordneten Schlange und die zweite Bildlesung gelten pro Browser, Konto und Raum für neue Direktimporte. Die Kamera startet erst auf Knopfdruck. Beim Wechsel zur Konfiguration pausiert sie.

Aus **Ablage** überträgt der Direktimport die Bilder an das gekoppelte Framework. Erst nach gültigem Importbeleg entfernt der Browser den lokalen Direktimport aus der Warteschlange. **Dokumente** zeigt das Ergebnis mit Kategorie und Quelle. Die Volltextsuche steht sofort zur Verfügung. Für LightRAG gilt die unten beschriebene Einstellung des Tresors.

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

## Gemeinsame Meet-Anmeldung

`meet-session.patch` aktualisiert den lokalen Letters-Helfer auf Basis 8ebe219. Die App und Firefox rufen ihn bei Bedarf auf. Ein laufender Meet-Avatar prüft seine Teilnahme alle zwölf Sekunden. Beim ersten Zugriff im Erneuerungsfenster tauscht der Helfer das reguläre Refresh-Token gegen einen neuen Zugang. Das Fenster beginnt spätestens 90 Sekunden vor Ablauf bei langfristigen Zugangstokens und nach 70 % der Lebensdauer bei kurzen. Eine kürzere Gültigkeit des Refresh-Tokens zieht den Termin vor. Der Helfer fordert keinen Offline-Zugang an.

Die Sitzung liegt nur im privaten WSL-Verzeichnis des angemeldeten Benutzers (0700, Datei 0600). Eine Prozesssperre schützt den Tokenwechsel vor parallelen Zugriffen. Der Helfer prüft die Konto-ID bei Keycloak vor der Verwendung eines neuen Zugangs. Ein Widerruf, ein Kontowechsel oder das Ende der zulässigen Sitzung erfordert eine neue Anmeldung. Bei Netzausfall wird ein noch gültiger Zugang weiterverwendet. Abgelaufene Zugänge erlauben keine Teilnahme. Das reguläre Abmelden löscht die lokale Sitzung und versucht, den Erneuerungsschlüssel beim Anbieter zu widerrufen.

Nach dem Update einmal über „Bei Ananta Meet anmelden“ einloggen. Eine zuvor abgelaufene Sitzung kann nicht nachträglich erneuert werden. Tests im Ordner meet_bridge mit `python3 -m unittest test_ui_helper test_session_renewal` ausführen.

## Live-Markierungen

Die hellblaue Kontur zeigt das erkannte Blatt. Punkte kennzeichnen sichtbare Ecken. Beim Durchziehen können Anfang oder Ende außerhalb des Bildes liegen. Dann bleiben die seitlichen Linien sichtbar. Blaue Textrahmen sind vorläufige Bildmerkmale. Sobald Tesseract.js Messwerte liefert, zeigen die Rahmen die Konfidenz der jeweiligen Zeile. Grün bedeutet mindestens Zielwert, Orange bis zu zehn Prozentpunkte darunter, Rot mehr als zehn Punkte darunter. Bei eng stehenden Zeilen werden überlappende Zahlenschilder ausgelassen. Die Anzeige zeichnet auf einer getrennten Ebene. Im Schnellmodus kann die Aufnahme vor dem Eintreffen der OCR-Werte abgeschlossen sein.

## Durchziehen und freiwillige Live-Diagnose (Meet v26)

Oberkante mit etwas Text zeigen, beide Seitenränder sichtbar halten und das Papier langsam nach oben ziehen. Die Miniatur zeigt den tatsächlich zusammengesetzten Stand. Bei einer Lücke zur letzten Textstelle zurückgehen oder „Blatt neu beginnen“ wählen. Der Scanner gleicht leichte Schräglage und für die OCR auch Helligkeitsunterschiede aus. Die abschließende OCR bewertet die zusammengesetzte Seite. Unterhalb des Ziels bleiben Ergebnisse ab drei Wörtern zur Prüfung erhalten. Die Konfidenz ist ein Schätzwert der OCR und keine gemessene Trefferquote.

Für eine ausdrücklich vereinbarte Diagnose die lokale Letters-Bridge mit scan-observer.patch (Basis 635f8e0) aktualisieren und im gleichen Benutzerkonto `python3 meet_bridge/scan_observer.py <Raum>` nur mit einem privaten Empfänger für die Ausgabe starten. Die Ausgabe enthält Kamerabilder und darf nicht in Logs landen. Erst „Für Codex freigeben · 5 Min.“ überträgt Kameravorschau, Markierungen, Scanstatus, den aktuellen A4-Aufbau, OCR-Text und während der Freigabe erfasste Ergebnisse zur Auswertung im Chat. Dabei können Personen und lesbare Dokumente sichtbar sein. Die Freigabe erfasst keinen Ton und keine weiteren Fenster. Sie endet nach spätestens fünf Minuten, beim Stoppen oder Verlassen der Ansicht. Die Bridge speichert die Vorschau nicht. Die Freigabe ist unabhängig vom anschließenden Senden der geprüften Serie ins Second Brain.

Unter der Kamera zeigt die A4-Ansicht im Hochformat den zusammengesetzten Bildstand. Die Prozentzahl für die Bildhöhe schätzt den Fortschritt aus der erkannten Breite und dem A4-Seitenverhältnis. Die Zeilen daneben tragen jeweils die OCR-Konfidenz. Kurzes Zurückziehen im überlappenden Bereich erlaubt eine weitere Lesung. Bei einem Positionssprung pausiert der Aufbau. Er benötigt weiterhin beide Seitenränder und genügend gemeinsame Textmerkmale.

Die Live-Lesungen werden über ihre Lage auf der Seite zusammengeführt. Bei der Schlussprüfung ersetzt eine stärkere Lesung nur eine eindeutig zuordenbare, ähnliche Zeile mit übereinstimmenden Zahlen, mindestens 80 Punkten und mindestens fünf Punkten Vorsprung. Der Gesamtwert stammt aus dem abschließenden OCR-Lauf. Die Vorschau verändert die Bilddatei nicht. Vor dem Senden insbesondere Zahlen und Namen prüfen.

Ab v21 öffnet Live-Scan standardmäßig „Durchziehen ↑“. Alle drei Modi zeigen das Feld „A4 Live · v26“ vor dem Kamerastart. Im Betrieb gibt die Neigung die geschätzte Blattausrichtung an. Ein Strich bedeutet, dass keine verwertbaren Seitenränder vorliegen. Die automatische Drehkorrektur und der streifenweise Seitenaufbau gelten für Durchziehen. Die beiden anderen Modi zeigen eine Vorschau des aktuellen Ausschnitts. Bei Durchziehen spart die OCR-Kopie einen schmalen Rand aus, um Kamerakanten nicht als Schrift zu lesen. Randnotizen am Original prüfen.

## Neigung und optionale Strategie ab v22

Durchziehen nutzt neue Videoframes direkt, soweit der Browser requestVideoFrameCallback unterstützt. Die Neigung wird anhand der Seitenränder und der Richtung wiederkehrender Schriftmerkmale korrigiert. Der Test test/second-brain-strip-tilt.test.js misst nach der Drehung die Restneigung an einer synthetischen Linie. Keine vollständige Perspektivkorrektur.

Für die optionale Entscheidung scan-strategy.patch nach scan-observer.patch in Letters einspielen. Der lokale Bridge-Dienst benötigt SB_STRATEGY_ROOT (vertrauenswürdiges Ananta-Verzeichnis mit agent/services/decision_providers) und TYPESAFE_API_KEY_FILE (privater Schlüsselpfad). Die Standardstellung ist aus. „Jev · Scanstrategie“ erlaubt bei Problemen im Durchziehen bis zu 100, 200 oder 300 Anfragen pro Kamerastart (Voreinstellung 300) und mindestens zwei Sekunden Abstand. Die Bridge akzeptiert nur vier ganzzahlige Stufen für Bewegung, Neigung, Überlappung und OCR-Qualität. Daraus erzeugt sie feste Kategorien für TypeSafe Jev. Jev kann nur Standard, ruhigeres Erfassen, größere Überlappungssuche oder höher aufgelöste lokale OCR wählen. Bereits gestartete Aufrufe können nach dem Abschalten noch Kosten verursachen. Die angezeigte Schätzung beruht auf den Rückmeldungen des Adapters. Während der freiwilligen Diagnose werden keine neuen Strategieanfragen ausgelöst. Die Diagnosesitzung ist separat und enthält Kamerabilder.

Ab v23 kombiniert die freiwillige Freigabe die Kameravorschau mit dem aktuellen A4-Aufbau und den zuletzt erkannten Zeilen. Ziel ist etwa ein Vorschaubild alle 1,2 Sekunden. Die tatsächliche Rate hängt von Kamera, Netzwerk und Bridge ab. Die Prüfung neuer Ergebnisse hat Vorrang. Pro Ergebnisvorschau sind bis zu 45 Textzeilen sichtbar, bis zu acht Bilder warten im Arbeitsspeicher. Stoppen verwirft ausstehende Bilder. Bereits übertragene Bilder können im Chat enthalten bleiben. Keine Audioübertragung.

## Testvideo ab v24

Nach Kamerastart „Testvideo aufnehmen“ wählen. Vor dem Beenden die Gesamtprüfung abwarten. Die lokale WebM-Aufnahme erfasst bis zu 90 Sekunden lang Kamera, Markierungen, Zwischenstand und OCR-Auszüge mit ca. zehn Bildern pro Sekunde, ohne Ton. Die letzte während der Aufnahme erkannte Seite erscheint zusätzlich etwa drei Sekunden lang am Ende. Die WebVTT-Datei enthält die vollständigen vorläufigen Zeilen jeder verfügbaren Lesung, zeitlich am Quellbild orientiert. Späte OCR-Ergebnisse können im eingebrannten Untertitel fehlen. Video und Untertitel über die beiden Links speichern, bevor die Seite neu geladen wird. „Clip verwerfen“ entfernt die lokale Vorschau. Die Clips werden nicht automatisch übertragen. Vor dem manuellen Anhängen im Chat auf private Inhalte prüfen.

Ab v25 zeigt der Scanner die geschätzte Summe, den Durchschnitt je 100 Anfragen und eine Hochrechnung für das gewählte Limit in USD. Fehlende Verbrauchsdaten werden separat gezählt. Anfragenversuche zählen auch bei Verbindungsfehlern gegen das Limit. Aus- und Einschalten von Jev setzt den Zähler nicht zurück. Die Beträge beruhen auf den vom Adapter hinterlegten Preisen und sind keine Abrechnung.

Bei veränderter Blattgröße prüft Durchziehen zusätzlich die Überlappung gröberer Textmerkmale. Blanke oder mehrdeutige Bereiche reichen für den Anschluss nicht aus. Kurz vor dem erwarteten A4-Ende kann auch wenig Text für die Erkennung der Unterkante ausreichen. Bei niedriger OCR-Sicherheit wird der nächste Kameraausschnitt mit höherer Auflösung geprüft, soweit die Kamera sie liefert.

## Positionsansicht und reproduzierbarer Kameratest

In v26 zeigt die linke Seite die OCR-Wörter auf einem A4-Raster und lange, kontrastreiche gerade Linien. „Original“ blendet den zugehörigen Bildstand ein. Eine markierte Zeile ist in beiden Ansichten verknüpft. Rechts stehen die horizontale Position des Zeilenanfangs und die vertikale Position der Zeilenmitte in geschätzten Millimetern ab der linken oberen Ecke. Die Erkennung rekonstruiert keine fehlenden Feldinhalte. „Nur prüfen“ filtert nach Zielwert und erkannten Zahlenabweichungen. Die Videoaufnahme zeigt während des Scans den ausgewählten Bildstand und die Analyse. Am Schluss folgen Original und Formular.

Im gepatchten Meet-Projekt startet `ANANTA_SCAN_REPLAY=/pfad/zum/clip.webm node --test test/replay-scanner.test.js` Firefox mit einer lokalen Testinstanz. Der Test erwartet das querformatige Kamerafeld einer 1000 × 1112 Pixel großen Scanneraufnahme. Nur das obere Kamerabild wird als Quelle verwendet. Darin eingebrannte Markierungen sowie die verringerte Auflösung beeinflussen die Messung. Der Test sendet nichts zum Import. Für eine kostenpflichtige zweite Messung mit Jev zusätzlich ANANTA_TEST_JEV=1, SB_STRATEGY_ROOT und TYPESAFE_API_KEY_FILE in der Umgebung setzen. Nur die vier Messstufen gelangen zu Jev. OCR-Konfidenz bewertet die Sicherheit der Texterkennung, eine Fehlerquote erfordert separat geprüften Referenztext.

### Bildvergleich im isolierten Firefox-Test

Nur mit einer für TypeSafe ausdrücklich freigegebenen Aufnahme ausführen. Für diesen kostenpflichtigen Modus ANANTA_TEST_IMAGE_DECISIONS=1 nur beim jeweiligen Aufruf setzen, ANANTA_TEST_JEV weglassen und die angegebenen Variablen für Clip, Framework und Schlüsseldatei verwenden. Der Browser-Test lädt ein Testmodul für genau diese lokale Wiedergabe. Die reguläre Meet-App und ihre Bridge akzeptieren weiterhin nur die vier Stufen für Jev. Der Bildtest benötigt zusätzlich Python mit Pillow und requests sowie Tesseract mit deutschem Sprachpaket.

Der Test sendet bis zu 40 einzelne Bildausschnitte bzw. die zusammengesetzte Seite mit verfügbaren OCR-Zeilen, Positionen und Messwerten an TypeSafe. Für die Strategie wird das aktuelle Bild lokal gelesen. Frühere Browser-Lesungen dienen bei Bedarf als zusätzlicher Kontext. Wenn das aktuelle Kamerabild keinen lesbaren Text liefert, entfällt die Strategieanfrage. Für die Textprüfung werden zwei lokale Lesungen desselben Bildes verglichen. Jev kann je Anfrage bis zu zwölf strittige Zeilen beurteilen. Eine Alternative erfordert mindestens 0,85 Entscheidungssicherheit, vergleichbare Wörter, mindestens gleich hohe OCR-Konfidenz und unveränderte Ziffernfolgen. Unsichere Zeilen bleiben als Prüfstellen markiert. Es findet kein Import statt. Die aggregierten Kosten im Testprotokoll enthalten auch die Bild- und Textprüfungen, die Anzeige im Scanner erfasst nur Strategieaufrufe.

### Kleine Schrift und Vergleichsfoto ab v27

Beim Durchziehen weist die App bei weniger als 1000 Pixeln erkannter Blattbreite auf die geringe Auflösung hin. Der Wert dient als Orientierung für kleine Schrift. Die laufende Serie wird nicht unterbrochen. In der Seitenprüfung öffnet „Mit besserem Foto vergleichen“ die Dateiauswahl. Ein JPEG, PNG oder WebP bis 16 MB wird lokal mit Beleuchtungskorrektur und automatischer Seitensegmentierung gelesen. OCR-Werte, Foto und Text stehen vor der Übernahme zur Prüfung bereit. Bis zur Auswahl bleiben Senden und Sortieren gesperrt. „Seite durch Foto ersetzen“ übernimmt die Originaldatei mit vorläufiger OCR an derselben Stelle. „Bisherige Seite behalten“ verwirft den Vorschlag. Der Vergleich löst weder einen Upload noch eine Jev-Anfrage aus.

„Testvideo ohne Markierungen im Kamerabild“ ist voreingestellt. Auf dem Bildschirm und in der freigegebenen Live-Vorschau bleiben die Markierungen sichtbar. Die Analyse unter dem Video bleibt erhalten.

Für alle drei Testmodi kann ANANTA_SCAN_REFERENCE auf ein lokales Foto derselben Seite zeigen. Dazu SB_STRATEGY_ROOT setzen. Im lokalen Modus testet Firefox außerdem die Fotoprüfung und das Ersetzen im Arbeitsspeicher. Zwei lokale deutsche Tesseract-Durchläufe lesen das Foto mit unterschiedlicher Beleuchtungskorrektur und Segmentierung. Der Test zählt übereinstimmende Wortvorkommen ab drei Zeichen einschließlich Zahlen und begrenzt Wiederholungen auf die gemeinsame Häufigkeit. Das ist eine Vergleichshilfe. Für eine belastbare Messung der Wortfehlerrate braucht man eine manuell korrigierte Abschrift.

Das Referenzfoto bleibt auch im Bildtest lokal. Nur für ein separat freigegebenes Foto lässt sich mit ANANTA_TEST_IMAGE_DECISIONS=1 und `python3 test/photo_check.py /pfad/zum/foto.jpg --send-photo-to-jev` eine eigene kostenpflichtige Prüfung starten. Sie übermittelt drei überlappende Bildbereiche mit OCR-Varianten. Das Protokoll enthält aggregierte Ergebnisse. Überlappungen können einzelne Zeilen doppelt zählen.

Im Video-Bildtest werden zwei lokale OCR-Varianten direkt am aktuellen Frame erzeugt. Wenn Jev bei mehr als der Hälfte der geprüften Varianten beide Lesungen verwirft, schaltet der Test von Standard auf Detail. Hinweise zum Ausrichten oder Stabilisieren haben Vorrang. Die endgültige Textprüfung verwendet die Browser-OCR der zusammengesetzten Seite.

### Durchziehen mit Bereichs-OCR ab v28

Blaue Rahmen zeigen Kontrastbereiche vor der Texterkennung. Große horizontale Lücken trennen mögliche Tabellenspalten. Der Scanner liest die Ausschnitte einzeln und bevorzugt wiederholt sichtbare Stellen. Die Einordnung als Zelle, Überschrift, Textzeile oder Textblock basiert auf der Anordnung und Größe. Sie erkennt keine Feldbedeutung. Zahlen neben erkannten Zeilen kommen aus der lokalen OCR. Bei wenig Platz zeigt die Kamera nur eine Auswahl dieser Zahlen.

Die zehn Segmente der Qualitätskarte entsprechen je etwa 30 mm auf A4, von links nach rechts von der Oberkante bis zur Unterkante. Grau bedeutet keine Beobachtung, Blau noch offene OCR, Rot mindestens ein schwacher oder unlesbarer Bereich, Grün alle geprüften Bereiche dieses Abschnitts im Ziel und keine offenen. Vor Erreichen der Unterkante kann man den genannten Abschnitt langsam zurückführen und kurz ruhig halten. Eine bessere Aufnahme kann eine weitere Lesung auslösen. Die Segmente zeigen den Stand der beobachteten Stellen. Sie bestätigen keine Vollständigkeit des Textes.

Die Seite nutzt bis zu 2100 Pixel Breite. Die zusätzlichen lokalen Kacheln verwenden einen Maßstab von 1200 bis 2100 Pixeln pro Blattbreite. Pro Blatt begrenzen 150 Bereiche und 4,6 Millionen Quellpixel den Bildvorrat. Wiederkehrende Textkanten stützen die Ausrichtung schwacher Überlappungen und legen Nahtstellen bevorzugt zwischen Zeilen. Der Scanner behält schärfere Ausschnitte und schätzt kleine Versätze über die Korrelation der Helligkeitswerte. Eine Mischung erfordert hohe Übereinstimmung und eine anschließende Schärfeprüfung. Für die Schlussprüfung werden nur wiederholt beobachtete, gut ausgerichtete und schärfere Kacheln in die OCR-Kopie eingesetzt. Das zusammengesetzte Original bleibt separat erhalten. Die Gesamtseiten-OCR erfasst auch Bereiche, die während der Bewegung noch nicht einzeln gelesen wurden.

Der Firefox-Replay protokolliert unter „Regions“ die Anzahl der gespeicherten Kacheln, der abgeschlossenen Bereichslesungen, der Bereiche mit Text sowie der Mischungen und eingesetzten Kacheln. Diese Werte messen keine Textrichtigkeit. Die Bildverarbeitung funktioniert ohne Jev und ohne zusätzliche Übertragung.

### Übersicht & Details ab v29

Im Tab Live-Scan die Erkennung „Übersicht & Details“ wählen. „Mit Testvideo starten“ startet die Kamera und die lokale Diagnoseaufnahme gemeinsam. „Live-Scan starten“ öffnet die Kamera ohne Aufnahme. Zuerst ein einzelnes Blatt im Hochformat mit etwas dunklem Hintergrund rundherum ruhig halten. Nach „Übersicht gesichert“ langsam näher kommen und Bereiche mit Überlappung in beide Richtungen abfahren. Bei verlorener Position das Blatt wieder vollständig zeigen. Für einen Blattwechsel „Blatt neu beginnen“ oder „Seite übernehmen“ verwenden. Letzteres beendet die Aufnahme und öffnet die Prüfung ohne Import.

Die feste A4-Karte hat 2100 × 2970 Pixel und 7 × 9 Teilflächen. Die Erkennung vergleicht Kontrastmerkmale mit der ersten Ansicht, verwirft widersprüchliche Verschiebungen und schätzt eine affine Abbildung. Grün markiert verfeinerte Bereiche, die blaue Kontur das Sichtfeld. Leere Flächen oder zu wenig gemeinsame Merkmale können die Übernahme verhindern. Starke Perspektive, Knicke und verdeckte Textstellen begrenzen die Zuverlässigkeit. Geraden und geschlossene Rechtecke dienen zur Aufteilung der OCR. Sie sind keine Zuordnung von Feldnamen zu Werten. Der Modus arbeitet lokal.

Die Datei Ananta-A4-Detail-*.webm enthält oben das Kamerabild bis 1600 Pixel Kantenlänge ohne aufgezeichnete Markierungen. Die unteren 622 Pixel zeigen die Diagnose. Das Video ist stumm und die Kamerasequenz auf 90 Sekunden begrenzt. Für das Ergebnis im Video frühzeitig „Seite übernehmen“ wählen und den Abschluss abwarten. Die VTT-Datei ist optional. Vor dem Verlassen speichern.

Lokaler Firefox-Test im gepatchten Meet-Projekt mit ANANTA_ATLAS_TEST=1 und ANANTA_SCAN_REPLAY=atlas-fixture. Die Testdatei lässt sich über ANANTA_FIXTURE_OUT an einen bislang freien Pfad schreiben. Für die Wiedergabe einer tatsächlichen Aufnahme ANANTA_SCAN_REPLAY auf den WebM-Pfad setzen. Die unteren 622 Pixel werden vollständig ausgeschlossen. Optional liest ANANTA_ATLAS_REFERENCE eine private UTF-8-Abschrift und zählt geordnete Worttreffer. Nur Summen werden protokolliert. Die Testdaten gehören außerhalb des Repositories. Der Wiedergabetest erlaubt keine Jev-Optionen und überträgt keine Dokumente ins Second Brain.

### Dynamische OCR-Blöcke und Wiedererkennung ab v30

Die 63 Bildkacheln bleiben intern für die Detailkarte erhalten. In „Übersicht & Details“ zeigt die A4-Ansicht die unabhängig davon erkannten Felder, Textzeilen, Überschriften und Absätze. Das Layout wird bei Bildverbesserungen neu ermittelt. Tabellenzellen werden einzeln untersucht. Abstand, gemeinsame linke Kante und Spaltenüberlappung bestimmen die Gruppierung von Zeilen. Die Analyse ist heuristisch.

Das Ziel lässt sich während der Aufnahme ändern. Grün bedeutet, dass jede erwartete Zeile im erkannten Block den Zielwert erreicht hat. Eine fehlende Zeile hält den Block offen. Widersprüchliche Ziffernfolgen bleiben zur Prüfung markiert. Offene Blöcke können über die Liste oder auf der A4-Karte fixiert und durch erneutes Tippen gelöst werden. Ein Block wird zunächst mit zwei verschiedenen lokalen Bildaufbereitungen untersucht, sofern nötig. Für weitere Versuche braucht er neue Bilddetails. Die Auswertung kann derweil andere offene Blöcke lesen. Die Schaltfläche „Prüfen“ erlaubt einen bewussten Abschluss mit offenen Blöcken. Die Prüfung speichert noch nichts im Second Brain. Die Live-Blockwerte und die abschließende Gesamtseiten-OCR sind unterschiedliche Messungen.

Bei einem größeren Positionssprung sucht der Scanner mit verkleinerten Kontrastbildern über verschiedene Maßstäbe und Versätze. Nur geometrisch bestätigte Treffer dürfen die Karte verändern. Während die Zuordnung pausiert, kann die OCR auf dem vorhandenen Bild weiterarbeiten. Das Wiederfinden wird in test/atlas-motion.test.js mit einem künstlichen Blatt geprüft. test/form-layout.test.js deckt unter anderem Absatzbildung, schwache und fehlende Zeilen sowie widersprüchliche Zahlen ab.

### Live-Blöcke und Jev ab v31

Unter Live-Scan in „Übersicht & Details“ zeigt die Kamera die Rahmen der vermuteten Absätze, Überschriften, Zeilen und Formularfelder. Blau bedeutet noch ungeprüft. Ein dicker Rahmen markiert den Fokus, dünne Striche die Zeilen eines Absatzes. Orange Unterstreichungen markieren unsichere Wörter vor dem zweiten Durchgang. Beim erneuten Lesen schärft der Scanner diese Stellen in einer Kopie und liest die schwächste Zeile mit Wortkontext. Die Gesamtprüfung liest weiterhin die Seite. Konfidenzen sind Schätzungen. Bei der Übersicht können viele vorläufige Fragmente entstehen.

In „Durchziehen“ und „Übersicht & Details“ einen Jev-Modus wählen und „Live an TypeSafe senden“ einschalten. Ein Moduswechsel oder Kamerastopp beendet die Freigabe. Bereits versandte Ausschnitte können nicht zurückgerufen werden. Die lokale OCR läuft in jedem Modus.

- Nur Messwerte übermittelt vier Stufen zu Bewegung, Neigung, Überlappung und OCR-Qualität.
- Bild übermittelt den aktuellen OCR-Bildausschnitt als JPEG. Der sichtbare Inhalt kann persönliche Daten enthalten.
- Bild + OCR ergänzt bis zu acht Zeilen aus demselben Ausschnitt. Bei gemeldetem Widerspruch bleibt der A4-Block zur Prüfung offen. Jev kann Text weder ersetzen noch seine OCR-Konfidenz erhöhen.

Der Live-Bildmodus nutzt die lokale Dokumenten-Bridge mit scan_vision.py. Jev erhält eine Auswahlfrage zur Lesbarkeit und bei Bedarf eine zweite zum exakten Textvergleich einschließlich Zahlen und Satzzeichen. Identische Bilddaten werden pro Blatt und Modus dedupliziert. Frühestens alle drei Sekunden startet ein Bildversuch. Das Budget zählt auch fehlgeschlagene Versuche. Verbrauch und Hochrechnung beruhen auf den von TypeSafe gemeldeten Tokens und den im Anbieteradapter hinterlegten Preisen.

### Nahaufnahmen und Bewegung ab v32

In „Übersicht & Details“ zeigt die Anzeige neben dem Zoom die verfeinerte Fläche, die Zahl der Kachelupdates und die Zahl der erneuten Blockprüfungen. Auch bei gleichbleibender Fläche können vorhandene Kacheln bessere Details erhalten. Die Fläche beschreibt den Bildaufbau. Ob Text lesbar ist, zeigt der OCR-Zielwert gesondert.

Die Detailkarte prüft 14 × 18 Teilflächen. Der Vergleich der Druckmerkmale gleicht Änderungen von Helligkeit und Kontrast aus. Auf gleicher Seitenskala bewertet der Scanner die feinen Kanten im Verhältnis zu breiteren Kanten. Eine dunklere, schärfere Nahaufnahme kann eine helle Übersicht ersetzen. Für die Blockerkennung wird die Beleuchtung auf einer Arbeitskopie ausgeglichen. In sehr dunklen, verwischten oder strukturlosen Feldern fehlen weiterhin verlässliche Bezugspunkte.

Die Kamera nutzt nach Möglichkeit neue Videoframes direkt. Eine kurze Bewegungsvorhersage, dichter liegende Bezugspunkte im Nahbereich und mehrere Suchpositionen helfen nach Sprüngen. Die ursprüngliche Übersicht bleibt die Referenz. Bei verlorener Position weiter überlappende Schrift oder die Übersicht zeigen. Die lokale OCR kann währenddessen mit der gespeicherten Karte weiterarbeiten.

Die Tests in test/atlas-motion.test.js prüfen abrupte Positionswechsel, Zoom, leere Bilder und die Schärfe bei unterschiedlicher Helligkeit. Der Firefox-Test atlas-fixture dimmt die Nahaufnahmen ab 1,8-fachem Zoom auf 58 Prozent. Die Diagnose nearUpdates zählt übernommene Teilflächen bei mindestens zweifachem Zoom einschließlich mehrmaliger Verbesserungen derselben Stelle.

### A4-Bildspeicher und Layout ab v33

Vor dem Kamerastart in „Übersicht & Details“ die virtuelle Auflösung wählen. Die drei angebotenen Raster sind 2.100 × 2.970, 2.520 × 3.564 und 4.200 × 5.940 Pixel. Die dpi-Angaben beziehen sich auf das Seitenraster. Die tatsächlich nutzbare Auflösung hängt von der Kamera, dem Abstand und der Schärfe ab. Allein eine unkomprimierte RGBA-Fläche der größten Stufe belegt rund 95 MiB. Bei der Verarbeitung entstehen weitere Kopien.

Die registrierten Kamerakacheln bleiben die Quelle. Aus ihnen schätzt der Scanner beim Seitenaufbau in 252 Bereichen Papierhelligkeit und Druckkontrast. Er gleicht die Werte zwischen benachbarten Bereichen an. Vorschau, OCR-Ausschnitte und die als JPEG übernommene Seite nutzen die Korrektur. Ein erneuter Durchgang startet mit den gespeicherten Kamerapixeln. Die Vorschau zur Layoutsuche bleibt bei 840 × 1.188 Pixeln, die Block-OCR kann auf die gewählte Auflösung zugreifen. Die abschließende Gesamt-OCR nutzt höchstens 2.700 Pixel Höhe. Die virtuelle A4-Karte lebt nur bis zum Ende der Aufnahme.

„Rahmen“ schaltet die geometrischen Markierungen auf dem A4-Blatt ein oder aus. Die Markierungen sind nicht ins JPEG eingebrannt. Unter „Absätze & Sätze“ gruppiert der Browser örtlich passende Zeilen, trennt an erkannten Lücken und überspringt Formularfelder. Die deutsche Satztrennung nutzt Intl.Segmenter und verändert den OCR-Text nicht. Nicht erkannte Lücken und falsche Zeilen können die Gruppierung beeinflussen.

Der Knickausgleich unterstützt eine dominante waagerechte oder senkrechte Falte. Mindestens drei übereinstimmende gebogene Drucklinien und eine Bestätigung in einem weiteren Kartenstand sind erforderlich. Zwei affine Teilflächen werden an der Falte ausgerichtet. Komplexe Faltungen, verdeckte Buchstaben oder beliebig gewellte Seiten bleiben Grenzen des Verfahrens.

Für lokale Firefox-Vergleiche mit ANANTA_ATLAS_TEST=1 und ANANTA_SCAN_REPLAY die Variable ANANTA_PAGE_WIDTH auf 2100, 2520 oder 4200 setzen. Die Diagnose rawChanges zählt bisherige Blöcke, die bei der nächsten Layoutprüfung keinen Block gleichen Typs mit über 60 Prozent Flächenüberdeckung mehr haben. changes nutzt dasselbe Maß nach der Stabilisierung. Die Werte hängen von der Anzahl der Layoutprüfungen ab und sind keine Aussage zur inhaltlichen Richtigkeit. Die Diagnose fold gibt an, ob die Korrektur aktiv war.

### Abschlussprüfung auf der korrigierten A4-Seite ab v34

„Prüfen“ bzw. „Seite übernehmen“ hält die A4-Karte an. Der Scanner wartet auf den Abschluss eines laufenden OCR-Auftrags. Die zuletzt registrierten Kamerakacheln werden mit der aktuellen Geometrie, Helligkeit und dem Kontrast zu einer Seite zusammengesetzt. Dieses Bild wird für die JPEG-Ausgabe, die Gesamtprüfung und alle Blockausschnitte verwendet. Positionen und Prozentangaben aus der Live-Vorschau sind vorläufig.

Der Abschluss bestimmt Textbereiche und Tabellenränder neu. Die Linienerkennung arbeitet auf zwei Größen. Für die Blockbildung werden die Zeilen der Gesamt-OCR und zusätzliche Bildbereiche zusammengeführt. Anschließend wird jeder gefundene Block mit seiner ursprünglichen Pixelauflösung separat durch die lokale OCR gelesen. Bei vielen Bereichen dauert dieser Schritt länger. Der Fortschritt wird über die Anzahl der geprüften Blöcke angezeigt.

Die Ergebnisliste ist mit der A4-Ansicht verknüpft. Jeder Eintrag zeigt den gelesenen Text und die niedrigste Konfidenz der gelesenen Zeilen des Blocks. „Kein Text“ bedeutet leer oder unlesbar. Fehlende Zeilen und widersprüchliche Zahlen bleiben prüfpflichtig. Die Prozentangabe für die Gesamtseite kommt aus dem separaten Ganzseitenlauf. Nur eindeutig zugeordnete bessere Lesungen mit identischen Ziffern können dessen Text ersetzen. Die Ergebnisliste ist eine lokale Prüfansicht und wird nicht in das Bild eingebrannt.

Im Firefox-Replay zählen finalBlocks und finalChecked die erkannten und einzeln geprüften Bereiche, finalText die Bereiche mit Text und finalGoal die Bereiche im Ziel. finalCells zählt die geometrisch erkannten Tabellenzellen. Diese Zahlen sind von der laufenden Vorschau getrennt.

### Orientierung über Freiräume und Aufnahmetipp

Bei „Freiräume geprüft“ hat der Scanner das Muster bedruckter und leerer Bereiche innerhalb des sichtbaren Ausschnitts mit der Übersicht verglichen. Es ergänzt die Prüfung von Bezugspunkten. Weißer Rand außerhalb der Kamera wird ausgenommen. Ein leeres Blatt reicht nicht aus, um eine Position zu bestimmen.

Der orange Rahmen markiert einen Ausschnitt mit Schriftmerkmalen. Der Scanner zerlegt lange Zeilen in kleinere Ziele und berücksichtigt lokale Bildschärfe, Vergrößerung und OCR-Konfidenz. Ein angehefteter Block hat Vorrang. Die Pfeile gelten für die Bewegung des Blatts vor einer festen Kamera. Bei unsicherer Position zuerst wieder einen bekannten Bereich zeigen.

### Vergleich mit Jev im Modus „Bild + OCR“

Das normale Firefox-Replay mit ANANTA_ATLAS_TEST=1 bleibt lokal. Nur für eine ausdrücklich für TypeSafe freigegebene Aufnahme zusätzlich ANANTA_ATLAS_JEV_CROPS=1 setzen. Dazu werden die lokale Bridge mit scan_vision.py, SB_STRATEGY_ROOT und TYPESAFE_API_KEY_FILE benötigt. Der Test nutzt einen isolierten Raum, aktiviert den kostenpflichtigen Modus „Bild + OCR“ über die Oberfläche und setzt das Limit auf 100. Nicht mit ANANTA_TEST_JEV oder ANANTA_TEST_IMAGE_DECISIONS kombinieren.

Im A4-Modus werden ausschließlich ausgewählte, für OCR vorbereitete Ausschnitte der virtuellen Seite mit höchstens acht zugehörigen Textzeilen verarbeitet. Der Abschlusslauf bleibt lokal. Die Diagnose vision zählt Versuche, Antworten, angewandte Entscheidungen, geschätzte Kosten und Antwortzeiten einschließlich Bridge. Veraltete Entscheidungen haben keine Wirkung. Die Kamera kann bei jedem Replay andere Zwischenbilder erfassen. Deshalb sind einzelne Läufe keine Messung der tatsächlichen Textgenauigkeit.

### A4 in Schichten ab v35

Unter „Übersicht & Details“ ist „Erst Bild · OCR beim Prüfen“ voreingestellt. Beim Bewegen entstehen die virtuelle Seite, ihre Struktur und die Detailkarte. „Prüfen · OCR starten“ liest anschließend die eingefrorene Seite und die einzelnen Blöcke. Die Auswahl „OCR auch live“ erhält die laufende Erkennung. Die optionalen Jev-Bildmodi aktivieren ebenfalls die Live-OCR. Die Freigabe bleibt beim Start aus. Der Abschlusslauf bleibt lokal.

- Türkis zeigt geometrisch erkannte Felder. Horizontalen Linien folgen Prüfungen auf senkrechte Trennstriche im tatsächlichen Bild. Benachbarte Zeilen stützen die Position von unterbrochenen Kanten. Eine bereits bestätigte Spalte übersteht kurze Aussetzer. Neue Details an einer anderen Stelle lassen sie nicht verfallen.
- Während des Bildaufbaus kennzeichnet Grün ausreichend vergrößerte, scharfe Bildteile und Blau noch offene Bereiche. Orange markiert den nächsten Ausschnitt, der möglichst näher gezeigt werden soll. Tabellenfelder können einzeln angeheftet werden. Im Live-OCR-Modus steht Grün für das erreichte Leseziel.
- Die OCR-Konfidenz bewertet ausschließlich gelesenen Text. Fehlende Zeilen, leere Felder und Zahlenkonflikte bleiben prüfpflichtig. Die Anzahl der Felder ist kein Nachweis einer vollständigen Tabelle. Bei Knicken, starken Schatten oder fehlenden Außenkanten können Felder zusammenfallen.

#### Vergleich mit identischen Aufnahmebildern

Im gebauten Meet-Projekt startet der folgende Befehl einen lokalen Test mit Firefox und FFmpeg. Er erwartet die A4-Aufzeichnung mit VP8 und 1600 × 1522 Pixeln. Pfade für die aufgenommene Datei und die optionale, passende Teilabschrift außerhalb des Projekts setzen.

```sh
ANANTA_SCAN_REPLAY="$VIDEO" ANANTA_ATLAS_REFERENCE="$REFERENCE" node test/atlas-fixed.mjs
```

Der Test übernimmt die komprimierten Frames ohne erneute Kodierung. Firefox dekodiert jedes Bild. Nur die oberen 900 Pixel gelangen in die Erkennung. Der Test ruft die Bildverarbeitung mit den aufgezeichneten Zeitstempeln auf und kontrolliert die Anzahl der dekodierten Frames. Interne Mindestabstände für die Übernahme neuer Details bleiben aktiv. Damit beide Versionen dieselbe Ausgangslage haben, entfällt die asynchrone Live-OCR im Vergleich. Der echte lokale OCR-Abschluss läuft in beiden Versionen. Das Ergebnis enthält Zähler und eine Zeitreihe, keinen erkannten Text. Die Zahl geordneter Treffer ist die Länge der längsten gemeinsamen Teilfolge der normalisierten Referenz- und OCR-Tokens. Zusätzliche Wörter werden hierbei nicht abgezogen.

Der Echtzeittest mit ANANTA_ATLAS_TEST=1 und test/replay-scanner.test.js prüft weiterhin den Kamerapfad samt Bedienoberfläche. Er vergleicht den ausgelieferten Scanner mit dem Quellcode. Für „OCR auch live“ zusätzlich ANANTA_ATLAS_LIVE=1 setzen. Für einen isolierten Vergleich einer anderen gebauten Version können ANANTA_ATLAS_PUBLIC auf das Verzeichnis browser und ANANTA_ATLAS_SOURCE auf dessen second-brain/camera.js gesetzt werden.

### Nachfokussieren und lokale Ausrichtung ab v36

Für jede geeignete Teilfläche werden zusätzlich zur Mitte vier Eckpunkte gegen das erste Übersichtsbild abgeglichen. Nachbarflächen teilen sich die Messungen an ihren gemeinsamen Ecken. Daraus entsteht eine lokal begrenzte affine Korrektur für Scherung und Maßstab in beiden Richtungen. Schwache oder widersprüchliche Eckpunkte fallen auf die Verschiebung der Mitte zurück. Die Originalaufnahme wird direkt in die virtuelle Seite gezeichnet. Es erfolgt keine wiederholte Interpolation bereits korrigierter Schrift. Das Verfahren schätzt die Geometrie im Bild ohne Tiefensensor.

Eine Nachaufnahme kann auch nach einem Schritt zurück gewinnen. Die Bewertung schützt die lokale Kantenschärfe vor den Auswirkungen schärferer Nachbarfelder. Im Modus „Erst Bild“ prüft die Führung die bedruckten Abschnitte einer Zeile einzeln auf fehlende Details. Die orange Markierung kann so auch ein noch unscharfes Wort am Rand einer sonst scharfen Zeile ansteuern.

Der Test atlas-fixed.mjs protokolliert die mittlere absolute Helligkeitsänderung über Kachelgrenzen und zum Vergleich über parallele Schnitte vier und sieben Pixel daneben. Die Differenz ist ein Indikator für sichtbare Übergänge. Sie misst keinen geometrischen Fehler in Millimetern. ANANTA_ATLAS_PAGE_ONLY=1 ermöglicht einen Vorvergleich per Ganzseiten-OCR ohne Abschlussprüfung der Einzelblöcke.

### Matrixcodes und Auflösung ab v37

In „Übersicht & Details“ prüft ein lokaler Worker bei aktivierter Option „QR und Data Matrix auch live suchen“ während der Aufnahme einzelne Kamerabilder bis 1.920 Pixel Kantenlänge und unabhängig davon beim Abschluss die verkleinerte Gesamtseite bis 2.560 Pixel. Für den Kameratest aktiviert ANANTA_LIVE_CODES=1 die zusätzliche Suche. Bei dicht benachbarten horizontalen und vertikalen Kontrastwechseln versucht er zusätzlich bis zu drei Ausschnitte mit zweifacher Interpolation und mehreren Schärfestufen. Der Worker gibt ausschließlich Format, Länge und Eckpunkte erfolgreich gelesener QR- und Data-Matrix-Codes zurück. Der Scanner öffnet keine Links. Ein aktivierter Bildversand kann weiterhin sichtbare Codes enthalten.

Grüne Umrisse markieren die gespeicherte Position auf dem Blatt. Beim Wiederfinden muss zuerst die normale Blattausrichtung stimmen. Anschließend können die Ecken bei ausreichender lokaler Übereinstimmung die Auswahl benachbarter Detailkacheln stützen. Ein Code bestätigt keine OCR-Konfidenz und ist keine Voraussetzung für die Erfassung.

Der Offline-Reader ist in camera.js enthalten. Verwendet werden zxing-wasm 3.1.9 aus dist/iife/reader/index.js und dist/reader/zxing_reader.wasm als Base64. Lizenzen und Versionsstand stehen beim Worker. Der Firefox-Test in test/atlas-motion.test.js verwendet ausschließlich synthetische Codes und ein leeres Kontrollbild.

Die virtuelle Seitenbreite von 4.200 Pixeln bewahrt Details aus Nahaufnahmen bei höherem Speicherbedarf. Allein eine RGBA-Fläche belegt rund 100 MB gegenüber 36 MB bei 2.520 Pixeln. Weitere Arbeitsflächen und die OCR kommen hinzu. Die Auflösung ist kein Maß für die tatsächlich vorhandene optische Schärfe.

Für einen Vergleich mit identischen Einzelbildern beim Aufruf von test/atlas-fixed.mjs ANANTA_PAGE_WIDTH=2520 bzw. ANANTA_PAGE_WIDTH=4200 setzen. Das Verfahren vergleicht den Seitenaufbau und die OCR. Für die zeitabhängige Code-Erkennung ist der Kameratest test/replay-scanner.test.js erforderlich.

### Dynamisches Gitternetz ab v38

Unter „Übersicht & Details“ vor dem Kamerastart „Dynamisches Gitternetz“ wählen. Die Einstellung gilt für das nächste Blatt. Der Scanner registriert die Nahaufnahmen zunächst auf der unveränderten Übersicht. An den gemeinsamen inneren Eckpunkten der 14 × 18 Kacheln kann er zusätzlich einen kontrastreichen Ausschnitt aus einem früheren Kamerabild speichern. Die Graustufenkarte belegt knapp 1 MB pro laufender Seite. Jede gespeicherte Position stammt aus dem Abgleich mit der Übersicht. Bei ausreichend guter Übereinstimmung fließt auch die relative Verschiebung zwischen den Aufnahmen ein.

Wenn die vier Ecken unterschiedliche lokale Verzerrungen belegen, zerlegt der Scanner eine Kachel bei moderater Abweichung in vier Teilflächen. Jede Teilfläche wird direkt aus dem Kamerabild gezeichnet. Schwache Belege und extreme Verzerrungen fallen auf die bisherige lokale Ausrichtung zurück. Das Verfahren schätzt Verschiebungen in der Bildebene. Es liefert keine metrische Tiefenkarte und kann verdeckte Zeichen nicht wiederherstellen.

Für den Vergleich mit test/atlas-fixed.mjs oder test/replay-scanner.test.js setzt ANANTA_MESH=0 die vorherige Ausrichtung und ANANTA_MESH=1 die zusätzliche Rekonstruktion. Die Zusammenfassung unter mesh zählt gespeicherte Punkte (nodes), bestätigte Abgleiche mit früheren Aufnahmen (hits) und Unterteilungen (splits). Die letzten beiden Zähler können denselben Bereich mehrfach enthalten.

### Gemeinsame Entzerrung von Schrift und Tabellen ab v39

„Übersicht & Details“ bietet vor dem Start die Option „Schrift und Tabellen gemeinsam entzerren“. Die Voreinstellung ist aktiv und unabhängig vom experimentellen Gitternetz. Während der Aufnahme zeigt „entzerrt“ die aktive Verarbeitung an.

Bei einer neuen Bildrevision misst der Scanner in 70 überlappenden Bereichen die Richtung von Schrift und Linien. Die Korrektur beschreibt die vertikale Verschiebung in der Bildebene, auch wenn eine Zeile über die Breite ihre Neigung ändert. Aus der ersten entzerrten Vorschau gewinnt der Scanner Textbereiche und Rahmen. Bei mindestens vier Textbereichen prüft er die Restneigung erneut, gewichtet bestätigte Tabellenkanten stärker und begrenzt die zweite Korrektur. Jeder Durchgang verwendet dieselbe zugrunde liegende Aufnahmefläche. Die hochaufgelöste Ausgabe wird mit den zusammengeführten Verschiebungen einmal abgetastet. Live-Markierungen, Positionshinweise und OCR-Ausschnitte berücksichtigen die geänderten Koordinaten.

Für benachbarte Tabellenzeilen sucht der Scanner drei lange horizontale Kanten und senkrechte Trennlinien mit Unterstützung in beiden Zeilen. Die Abschlussprüfung vergleicht mögliche Unterteilungen aus der Vorschau mit den Pixeln des letzten Bilds. Anzahl und Lage der Felder sowie die zugehörigen Textinhalte müssen vor dem Senden geprüft werden. Starke Überdeckung, fehlende Details und Knicke ohne brauchbare Kanten bleiben Grenzen des Verfahrens.

Für test/atlas-fixed.mjs aktiviert ANANTA_STRAIGHT=1 die Korrektur und ANANTA_STRAIGHT=0 schaltet sie aus. Das Protokoll enthält die Anzahl der Messdurchgänge unter passes und die geometrischen Grenzen der Formularfelder in Einheiten der Seitenbreite unter Frames fields. Die letzten beiden Werte pro Feld sind Zeilenzahl und OCR-Konfidenz. Der Helligkeitssprung an starren Kachelgrenzen ist nach der Entzerrung kein vergleichbares Maß mehr und wird dann nicht ausgegeben.

### A4 Live v40 · Wörter, Zahlen und Blattränder

In „Übersicht & Details“ sind zwei neue Optionen vor der Aufnahme eingeschaltet.

- „Oberen und unteren Blattrand mit erfassen“ misst die Enden der zusammenhängenden Papierfläche nach der Ausrichtung über viele Spalten. Einzelne Ausreißer werden verworfen. Die Erweiterung ist auf etwa fünf Prozent je Seite begrenzt. Die erste und letzte Bildzeile bleiben bei der lokalen Entzerrung fest. Bei falscher Zuordnung von Hintergrund zum Papier die Option vor einer neuen Aufnahme abschalten. Bereits außerhalb der Kamera liegende Teile lassen sich so nicht zurückholen.
- „Wörter und Zahlen einzeln nachlesen“ hält beim Aktualisieren der Kacheln bis zu zwei frühere Graustufenstände im Arbeitsspeicher (bis zu 17,2 MiB zusätzlich für Pixeldaten). Die Einzelprüfung beginnt bei „Prüfen“ nach der Seiten- und Blockerkennung. Der Scanner priorisiert Zahlen, richtet frühere Ausschnitte am Druckbild aus und wählt schärfere Strichgruppen zwischen geeigneten Zwischenräumen. Diese Ausschnitte dienen nur der lokalen OCR. Das gespeicherte Seitenbild wird dadurch nicht überschrieben.

Unterhalb des gewählten Ziels (voreingestellt 85 %) folgen je geeignetem Kandidaten höchstens drei OCR-Aufrufe. Bei einem akzeptierten Ergebnis endet die Prüfung dieses Kandidaten früher. Geänderte Zahlen brauchen übereinstimmende Lesungen aus dem aktuellen und einem früheren Bildstand bei unverändertem Format. Widersprüche sind zu prüfen. Konfidenz ist ein Modellwert und keine Garantie für korrekte Ziffern. Die Seitenkonfidenz bleibt die ursprüngliche Messung. Die Blockdetails zeigen Einzelwerte. „Einzelprüfung beenden“ beendet nach dem laufenden Aufruf die Zusatzprüfung und erhält die bisherigen Ergebnisse.

Für den lokalen Firefox-Vergleich mit test/atlas-fixed.mjs wählen ANANTA_ENDS=0 oder 1 die Randerfassung und ANANTA_WORDS=0 oder 1 die Einzelprüfung. Ohne Vorgabe gelten die Schalter in der Oberfläche. Die Wiedergabe verwendet die aufgezeichneten Zeitstempel, setzt die asynchrone Live-Blockerkennung aus und führt die Abschlussprüfung aus. Die Messwerte unter summary.wordStats zählen Kandidaten aus Seiten- und Blockerkennung. Sie sind keine Anzahl eindeutig identifizierter Wörter. Die Referenzvergleiche zählen exakte Treffer in Reihenfolge, getrennt für Wörter, Zahlen und den Gesamttext. Zusätzliche OCR-Fragmente und die Position im Formular werden dabei nicht bewertet.

### A4 Live v41 · Automatische Bild- und Zeichenerkennung

Ab v41 entfallen die fünf früheren Schalter in „Übersicht & Details“. Der Scanner prüft die Ränder, verwendet das lokale Gitternetz, entzerrt Schrift und Tabellen, sucht live nach QR und Data Matrix und prüft schwache Wörter und Zahlen automatisch. Die vorigen Abschnitte dokumentieren die historischen Einstellungen. Die externe Jev-Freigabe bleibt getrennt.

Standard ist „Live-OCR mit Wortankern“. Bei „Erst Bild · OCR beim Prüfen“ bleibt die Texterkennung während der Aufnahme aus. Im Live-Modus liest der lokale Worker einzelne Ausschnitte. Derselbe Bildstand liefert die Umrechnung von Wortpositionen in die Seitenkoordinaten. Ab 85 Prozent OCR-Konfidenz kann ein Wort eine lokale Verschiebung stützen. Dazu muss der zugehörige Bildausschnitt in zwei weiteren Beobachtungen wiedererkannt werden. Der Positionsvergleich verwendet die Übersicht und ein 840 Pixel breites Detailraster. Die höchstens 36 Anker speichern Position und Bilddaten im Arbeitsspeicher. Bestätigte Anker ändern nie allein die Lage des Blatts. Widersprechen sich die Positionen, entfällt die lokale Verschiebung. Die Live-Anzeige zählt bestätigte Anker.

Die Papierkorrektur sucht außen zusammenhängende Hintergrundstreifen und hebt helle Flächen an. Lange untere Linien mit hellen Zwischenräumen dienen als lokale Bezugspunkte. Die Korrektur klingt vor benachbarten Zeilen ab. Der Scan bleibt im A4-Format. Die Bereinigung kann blasse Druckstellen oder randnahe Elemente beeinflussen. Vor dem Import besonders Randangaben und Ziffern prüfen.

Ab v42 führt der Browser zusätzlich eine lokale Leseschicht mit maximal 2.520 Pixeln Breite. Sie nutzt dieselben Kamerabilder, richtet Kacheln wie in v40 affin aus und lässt rein durch Wortanker oder Nachbelichtung zugelassene Kacheln aus. Das sichtbare Bild, die Blockprüfung und der Export behalten die lokale Geometrie und die Nacherfassung aus v41. Die Leseschicht benötigt bei Standardgröße rund 34 MiB zusätzlichen Bildspeicher, bei Faltkorrektur kann ein weiterer Puffer hinzukommen. Sie wird beim Abschluss freigegeben. Ohne Detailbilder dient die Seite vor der Papierkorrektur als Ersatz.

Die Abschlussprüfung liest die Seite mit maximal 2.560 Pixeln Höhe. Bei zu wenig verwertbarem Text wird eine Kontrastlesung mit der ersten Lesung verglichen. Die Gewichtung der Wortlängen ist auf acht Zeichen begrenzt. Zusätzliche Lesungen dürfen eine Kandidatur an derselben Position stützen. Sie gelten nie als unabhängige frühere Belichtung. Die Zeilen-, Wort- und Zeichenpositionen werden über die jeweilige Schriftlinien- und Faltkorrektur umgerechnet. Kleine lokale Abweichungen sind möglich. Die Zeilenerkennung verbindet kurze Lücken nur auf vergleichbaren Grundlinien. Mehrfach beobachtete Tabellenteilungen werden am fertigen Bild erneut geprüft. Bei erfolgloser Codesuche auf der verkleinerten Seite prüft der lokale Decoder das Bild vor der Schriftentzerrung mit bis zu 3.584 Pixeln Kantenlänge. Der Scanner zeigt nur erfolgreich gelesene Codes an.

Bei der automatischen Einzelprüfung liefert die lokale OCR auch Zeichenrahmen. Die Zuordnung prüft Reihenfolge und Wortgrenzen und erhält so auch wiederholte Buchstaben und Ziffern. In einem bereits ausgerichteten Wort werden je Zeichen bis zu drei Pixel Versatz je Achse geprüft. Die Suche ist zusätzlich durch die Zeichengröße begrenzt. Bei einer mehrdeutigen Position oder fehlenden Rahmen bleibt die bisherige Wortprüfung erhalten. Für Ziffern gilt eine höhere Mindestkorrelation. Nur bei genügend Schärfegewinn wird die ältere Aufnahme mit angepasstem Kontrast innerhalb des Zeichens eingeblendet. Das verändert die OCR-Vorlage, nicht das archivierte Bild oder den Konfidenzwert. Die Regeln für Änderungen an Zahlen bleiben bestehen.

Die Nacherfassung blasser Bereiche läuft bei „Übersicht & Details“ automatisch. Eine zusätzliche Auswahl oder Bestätigung ist nicht erforderlich. Die erste Übersicht bleibt die Referenz der Positionserkennung. Bei einer dort kontrastarmen Stelle dürfen zwei spätere, zueinander passende Beobachtungen den fehlenden Bildvergleich ersetzen. Beide brauchen deutlich mehr Kontrast und nahe Orientierungspunkte. Bereits regulär verbesserte Kacheln werden vor diesem Ersatz geschützt. Der neue Weg greift auch bei fehlender ursprünglicher Textmarkierung. Die übernommenen Kacheln fließen wieder in die Struktur- und Texterkennung ein. Die Anzeige nennt ihre Anzahl. Bei Reflexionen das Blatt etwas kippen und denselben Abschnitt mit benachbarter Schrift kurz ruhig zeigen. Wiederholt ausgebrannte Pixel liefern keine verwertbare Information.

Mit ANANTA_ATLAS_LIVE=1 führt test/atlas-fixed.mjs während der Videowiedergabe auch die asynchrone Block-OCR aus. Ohne diese Variable wird sie zum isolierten Bildvergleich übersprungen. ANANTA_RESOLUTION_TEST=1 vergleicht vier Bildhöhen ohne Blockprüfung. Der lokale Test zählt einzelne Buchstaben und Ziffern separat in Reihenfolge, ohne Aussagen zur Feldzuordnung. ANANTA_DISABLE_RELIGHT=1 deaktiviert die Nacherfassung für den Vergleich. ANANTA_LIGHT_MAP=1 liefert statt der OCR die Kachelnummern und den Kontrast vor und nach der Rekonstruktion. Das Raster umfasst 14 Spalten und 18 Zeilen ab Index 0. Die Messung erfolgt im Kachelinneren auf 280 × 396 Pixeln vor der Beleuchtungskorrektur. Ein höherer Kontrast belegt keine korrekte Lesung. Der Firefox-Kameratest simuliert im ersten Bild eine weiße Fläche in der unteren Tabelle.

Bei der Einzelprüfung ab v42 liest der Browser bis zu 14 Wortbilder pro OCR-Aufruf. Die vertikale Position bestimmt den ursprünglichen Ausschnitt. Bei fehlenden, geteilten oder überlappenden Ergebnissen entfällt die jeweilige Stimme. Bei Text folgen weitere Versuche nur bei einer konkurrierenden Lesung mit passender Länge und mindestens Zielwert minus 17 Punkten. Ein weiterer Schärfungsversuch entfällt bei schwachen Wörtern ohne Fusionsänderung, die mehr als 25 Punkte unter dem Ziel liegen. Ausschnitte mit Ziffern werden weiter einzeln gelesen. Eine geänderte Ziffer benötigt die Bestätigung durch eine getrennte Aufnahme und das Seitenbild. Im Testprotokoll zählt wordStats.attempts die Aufrufe, samples die darin gelesenen Ausschnitte und elapsedMs die Dauer der Einzelprüfung.

### A4 ab v43

Die lokale Block-OCR kann vor dem Lesen auf das Bildarchiv der Kacheln zurückgreifen. Je 36 × 33 Bildpunkte der Vergleichsansicht prüft sie bis zu zwei frühere Aufnahmen in einem Suchfenster von ±4 Pixeln. Strukturlose Flächen, erst durch Nachbelichtung erschlossene Kacheln und schwache Übereinstimmungen werden ausgelassen. Nur Kanten mit übereinstimmender Richtung erhalten eine begrenzte Kontrastanhebung. Die Originalkacheln bleiben unverändert. Bei einem bereits erkannten Knick erfolgt diese Korrektur erst beim Abschluss vor dem Entfalten. Die automatische Leseschicht aus v42 bleibt unabhängig, die Block- und Wortprüfung nutzt die verbesserte Seite.

Bei mehreren zusammenhängenden Feldern prüft der Scanner die durchgehenden Trennstriche und die Verbindung zu den Querlinien. So lassen sich etwa untereinander stehende Ziffern von einer Trennlinie unterscheiden. Fehlende oder verblasste Begrenzungen können weiterhin zu Fehlern führen. Für Absätze wird der wiederkehrende Zeilenabstand in derselben Spalte geschätzt. Die Satzansicht verbindet passende Fragmente und löst Trennstriche zwischen Kleinbuchstaben am Zeilenende auf. Sie ändert dabei den gespeicherten OCR-Text nicht. Zahlen und Tabellenfelder vor dem Import prüfen.

Der lokale Videotest protokolliert in „Frames layout“ Zeilenzuordnung und mehrzeilige Gruppen ohne Textinhalte. Die Werte hängen von der asynchronen OCR ab. Für einen Qualitätsvergleich zählen zusätzlich eine unabhängige Textreferenz und die Sichtprüfung der tatsächlichen Spaltengrenzen.

Die Feldprüfung liest bei fehlenden Zeilen oder unter 72 Punkten einen zuvor verkleinerten, ausreichend großen Formularausschnitt einmal in Originalauflösung. Sie vergleicht Zeichenmenge, gewichtete Konfidenz, Zahlengruppen und die Wortfolge der Zeilen ab 80 Punkten. Die zweite Lesung stammt aus derselben Aufnahme und zählt nicht als neuer Belichtungsnachweis. Das Protokoll erfasst die Wiederholungen und die übernommenen Ergebnisse getrennt als fieldChecks und fieldWins.

### A4 ab v45

Im Modus „Übersicht & Details“ dient der erste Durchgang als Strukturgrundlage. Sobald Textbereiche erkannt sind, gibt es neben dem Abschluss die optionale Taste „2. Durchgang · Details“. Vor dem Abschluss drücken, dasselbe Blatt erneut ganz zeigen und die orange empfohlenen Stellen näher überfahren. Das ursprüngliche Bezugssystem, Tabellenfelder, Lesungen und die besten Kacheln bleiben erhalten. Die Anzeige zählt die wieder gesehenen Zielkacheln mit nutzbaren neuen Aufnahmen. Das ist keine OCR-Konfidenz. Nicht zu einem anderen Dokument wechseln. Die geometrische Verfolgung ist keine Dokumentidentifikation.

Bei unsicherer Zuordnung setzt die Detailaufnahme aus. Nach einem Positionsverlust sind erneut zwei räumlich verteilte Zuordnungen nötig. Gute zusätzliche Nahaufnahmen können als Vergleichsbild in das bestehende Archiv eingehen, auch wenn sie die stärkste Kachel nicht ersetzen. Der Abschluss prüft frühere Feldgrenzen am aktuellen Bild.

Für schwache Wörter schätzt der Scanner nach der ersten Block- und Seitenlesung den Restversatz pro Zeichen anhand der Helligkeitsgradienten. Kopierte Ränder und nicht erfasste Bildteile gelten nicht als neue Beobachtungen. Nur bei genügend unabhängigen Kantenrichtungen und einer verwertbaren Verschiebung wird das Zeichen auf einem lokal doppelt so feinen Raster rekonstruiert. Vier Rückprojektionsschritte gleichen die Messwerte aus bis zu drei Ansichten ab. Die lokale OCR nutzt dieses Raster in der Wortprüfung. „2×“ in den Wortdetails kennzeichnet diese Prüfung. Es ist keine Zusicherung doppelter optischer Auflösung. Der Export der Seite behält die gewählte Auflösung und die ursprünglichen Druckformen. Die Zahlenprüfung benötigt für eine Korrektur weiter eine frühere Aufnahme und die Seitenlesung.

Zum lokalen Test mit zwei Aufnahmen desselben Blatts kann test/atlas-fixed.mjs zusätzlich zu ANANTA_SCAN_REPLAY die Variable ANANTA_DETAIL_REPLAY erhalten. Der Test startet den zweiten Durchgang über dieselbe Schaltfläche und spielt den zweiten Clip mit eigenen Zeitstempeln ab. srWords, srChars und srDouble zählen Wortprüfungen, rekonstruierte Zeichen und davon Zeichen mit zwei früheren Ansichten. Dieselbe Druckstelle kann in Seiten- und Block-OCR vorkommen. srConfirmed zählt Entscheidungen mit der Rekonstruktion als gewählter Lesung, keine unabhängigen Treffer.

Dauerlicht wird nur für Kameras mit entsprechender Browserfreigabe angeboten, getrennt für Einzelbilder und Live-Scan. Der Fotoblitz ist nur bei ausdrücklich gemeldeter Unterstützung für manuelle Fotos auswählbar. Das Abschalten der Kamera beendet die Lichtsteuerung. Mehrfaches Antippen von „Foto aufnehmen“ erzeugt getrennte Fotos. Eine zweite Erfassung derselben virtuellen Seite erfolgt über den zweiten Durchgang im Live-Scan.

### A4 ab v46

Die Nahsuche im Modus „Übersicht & Details“ läuft lokal. Zuerst das ganze Blatt mit Rand zeigen. Nach einem Sprung in einen kleinen Ausschnitt sucht der Scanner Schriftmuster und Zwischenräume auf der bisher aufgebauten A4-Seite. Ein blauer Punkt im Kamerarahmen markiert die bestätigte Mitte. Die Millimeteranzeige bezieht sich auf die linke obere Blattecke. Der Faktor bezieht sich auf die erste Übersicht.

Wenn die Position offen bleibt, kurz ruhig halten und dann etwas zurückgehen, bis ein Zeilenanfang oder eine markante Ecke sichtbar wird. Wiederholte Zeilen, leere Flächen oder einzelne Ziffern reichen oft nicht aus. Während der Suche bleibt das Bild erhalten. Ein neuer Nahbereich muss in einem weiteren Bild bestätigt werden. Erst danach greifen die lokalen Qualitätsprüfungen für den Einbau.

Mit ANANTA_CLOSE_TEST=1 prüft test/atlas-fixed.mjs nach einem Video-Durchlauf zwölf direkte Sprünge in die rekonstruierte Seite bei vier Vergrößerungen. Die ausgegebene Abweichung der Mitte ist in Millimetern angegeben. Ein fehlender Treffer bleibt null. Der Test misst die Wiedererkennung bereits bekannter Bildteile und ersetzt weder einen Kameratest noch eine Messung der OCR-Qualität.

### A4 ab v47 · Zwischenbilder beim Nähergehen

Der Scanner merkt sich während der Annäherung eine verkleinerte Graustufenansicht und die letzte Kamerabewegung. Bei starker Vergrößerung prüft er die vorhergesagte Position mit verteilten Merkmalen des vorherigen Kamerabilds und mit der aufgebauten A4-Seite. Nach einer längeren Bildpause oder beim Wechsel zum zweiten Durchgang beginnt die Orientierung neu.

Ein orangefarbener Kamerarahmen mit „Position geschätzt“ bedeutet, dass die Bewegung noch nachvollziehbar ist, aber die Bestätigung auf der Seite fehlt. In dieser Phase bleibt der Bildeinbau angehalten. Kurz ruhig halten oder etwas zurückgehen, bis ein markanter Zeilenbeginn oder eine Feldecke sichtbar wird. Die blaue Markierung zeigt die bestätigte Lage. Die einzelnen Kacheln werden weiterhin auf Übereinstimmung und Schärfe geprüft.

Der Firefox-Test in test/atlas-motion.test.js prüft eine Annäherung mit seitlicher Verschiebung. Nur die beiden Anfangspositionen sind bekannt. Anschließend muss der Tracker zwölf Kamerabilder zuordnen und bei Verdeckung oder veralteter Position aussetzen.

### A4 ab v48 · Übersicht bei Gegenlicht

Wenn eine helle Wand oder ein Fenster mit dem Papier verschmilzt, sucht die Übersicht zusätzlich nach vier kontrastreichen Kanten. Die Suche prüft A4-Proportionen, Papierfarbe und verteilte Druckspuren. Sie läuft nur, wenn die normale Erkennung kein passendes Blatt liefert. Bei großen überstrahlten Flächen ohne erkennbares Blatt erscheint ein Hinweis zum Gegenlicht. Die Vorschau und die Kameraeinstellungen bleiben unverändert.

Für die erste Übersicht hilft es, das Blatt kurz vor einer dunkleren Fläche zu halten. Auch zwischen Oberkante und Bildrand muss etwas Hintergrund sichtbar bleiben.

### A4 ab v49 · kleine Ausschnitte und durchscheinende Rückseiten

Im Modus „Übersicht & Details“ beträgt die virtuelle Seitenbreite standardmäßig 3.360 Pixel (4.752 Pixel Höhe, rund 406 dpi). Die Optionen 2.100, 2.520 und 4.200 Pixel bleiben verfügbar. Bei knappen Speicherreserven hilft die kleinere Stufe. Die Leseebene für den laufenden OCR-Abgleich bleibt auf 2.520 Pixel Breite begrenzt. Die höhere Auflösung hilft nur, soweit die Kamera tatsächlich zusätzliche Details liefert.

Bei einem schnellen Richtungswechsel vergleicht der Scanner auch gedrehte und unterschiedlich große Ausschnitte. Er prüft die beste Position anhand verteilter Merkmale. Ab 2,4-facher Vergrößerung kann ein vollständig sichtbares Viertel einer angeschnittenen Kachel aktualisiert werden. Voraussetzung sind eine bestätigte Lage, ausreichende Schärfe und passende Druckspuren. Orange bleibt eine vorläufige Schätzung.

„Durchscheinen“ lässt sich vor dem Abschluss der Seite zwischen „Aus“, „Sanft“ und „Stark“ umschalten. Sanft ist voreingestellt. Der Filter wirkt auf die Bildvorschau und die fertige JPEG-Seite. Die interne Kamerakarte dient weiterhin als ungefilterte Quelle. Eine abgeschlossene JPEG-Seite lässt sich damit nicht rückwirkend ändern. Die starke Stufe kann auch blasse Vorderseitenschrift abschwächen. Bei schwach gedruckten Beträgen vor dem Abschluss mit „Aus“ vergleichen.

ANANTA_TRAVEL_TEST=1 im lokalen Firefox-Test test/atlas-fixed.mjs liefert pro Video Zähler zu Positionsverfolgung, Teilflächen und Kartenaufbau. ANANTA_PAGE_WIDTH bestimmt die Breite. Die Kantenauswertung arbeitet auf einer gemeinsamen Breite von 2.520 Pixeln und zwei festen Textstreifen. Die Kennzahlen messen weder die exakte geometrische Lage noch korrekt gelesene Wörter.

### A4 ab v50 · Näherkommen und Formularstruktur

Zuerst das Blatt einmal mit Rand zeigen. Für die folgenden Nahaufnahmen reichen überlappende Ausschnitte mit erkennbaren Druckmerkmalen. Der Scanner prüft bei schnellen Bewegungen zusätzliche Größenwechsel in beide Richtungen. Er vergleicht den Vorschlag aus dem letzten Kamerabild mit dem Seitenbild. Bei wiederholten gleichartigen Zeilen hilft es, einen Spaltenwechsel oder den Zeilenanfang mit ins Bild zu nehmen.

Die Layoutanalyse prüft angrenzende Zeilen zusammen, sucht auch nach schwachen Außenrahmen und folgt schrägen Kanten an unvollständig erfassten Tabellen. Durchgehende Trennlinien und wiederholte Textgrundlinien liefern unterschiedliche Hinweise. Die Zahl der Rechtecke ist deshalb kein Qualitätsmaß. Der lokale Test in test/atlas-motion.test.js prüft auch Ausschnitte ohne sichtbaren Papierrand, schnelle Zoomwechsel, unterbrochene Tabellen und freie Spaltenzwischenräume.

### Ab v51 · A4 als Einstieg und Rückkehr in Meet

„Übersicht & Details“ ist beim Live-Scan vorausgewählt. „Durchziehen“ bleibt nur für Regressionstests im Code. Bei aufgeschobener OCR lädt der lokale Worker seine Sprachdaten bereits nach der ersten erkannten Übersicht. Das startet keine Bildübertragung. Die lokale Nachprüfung in der Bridge beginnt weiterhin erst mit dem Senden.

Meet speichert im Browser für jedes bestätigte Konto den zuletzt betretenen Raum, den Modus und die Einstellung zur Rückkehr. Beim nächsten Aufruf oder nach erneuter Anmeldung prüft der Server die Zugangsrechte wie bei einem manuellen Beitritt. Kamera, Mikrofon und Bildschirm starten nicht automatisch. Ein ausdrücklich gewählter anderer Raum, eine Einladung und direkte Links zu anderen Bereichen haben Vorrang. „Raum verlassen“ pausiert die automatische Rückkehr bis zum nächsten erfolgreichen Beitritt. Wer sich abmeldet, behält die Raumauswahl für sein Konto. Bei gesperrtem Browserspeicher entfällt die automatische Rückkehr.

Der Firefox-Test „Meet resumes“ in test/replay-scanner.test.js verwendet ANANTA_ROOM_REPLAY mit dem Pfad zur gebauten Browser-App und zwei lokale Testkonten mit gleichem Anzeigenamen.

### Ab v52 · Hybrid-OCR und Kameralicht

Im Live-Scan unter „Übersicht & Details“ lässt sich „Hybrid-OCR · lokale Bridge“ für den aktuellen Kamerastart einschalten. Bei aktiver Live-OCR schickt der Browser höchstens alle 4,5 Sekunden einen schwachen Block. Beim Prüfen der Seite kann er bis zu 40 Ausschnitte der entzerrten A4-Seite senden. Auch Ausschnitte können große Teile des Dokuments enthalten. Der Austausch läuft über die verschlüsselte Raumkopplung mit der eigenen Bridge. Jev ist unabhängig davon und für den Hybridbetrieb entbehrlich.

Die Bridge liest die Ausschnitte in zwei Bildvarianten mit nativem Tesseract im Arbeitsspeicher. Der Browser prüft Übereinstimmung und Zahlenkonflikte. Bei Zeitüberschreitung oder Ausfall liest er selbst weiter. Die Nachprüfung allein importiert keine Dokumente. Zum Beenden den Haken entfernen oder die Kamera stoppen. Bereits übertragene Ausschnitte können noch verarbeitet werden.

Auf der Letters-Basis 4372304 mit vorhandener Scanstrategie im Repository-Stamm git apply mit dem absoluten Pfad zu scan-hybrid.patch ausführen. Pillow, tesseract und die Sprachdaten deu und eng installieren. In meet_bridge mit `python3 -m unittest test_scan_hybrid test_scan_strategy test_scan_vision test_session_renewal` prüfen und den betroffenen Bridge-Dienst neu starten.

Zum Vergleich im gepatchten Meet-Projekt denselben A4-Aufbau und die erste Seitenlesung für beide Abschlussprüfungen verwenden. ANANTA_ATLAS_PUBLIC verweist auf den Ordner mit second-brain. ANANTA_HYBRID_FIRST=1 kehrt die Reihenfolge um. Der Test ruft die Bridge-Funktion direkt auf. Der separate Integrationstest mit ANANTA_HYBRID_TEST=1 und der synthetischen Atlas-Seite prüft den Raumtransport.

```sh
ANANTA_HYBRID_PAIR=1 ANANTA_BRIDGE_DIR=/pfad/letters/meet_bridge \
ANANTA_SCAN_REPLAY=/pfad/test.webm ANANTA_ATLAS_REFERENCE=/pfad/referenz.txt \
ANANTA_ATLAS_PUBLIC=/pfad/browser ANANTA_WORDS=1 ANANTA_MESH=1 \
ANANTA_ATLAS_LIVE=1 ANANTA_PAGE_WIDTH=3360 node test/atlas-fixed.mjs
```

Für Live-Video die Rückkamera auswählen. „Dauerlicht testen“ erscheint bei unklarer Unterstützung. „Licht angefordert“ bedeutet, dass die Kamera den tatsächlichen Zustand nicht bestätigt hat. Bei Problemen die Kamera stoppen und eine andere Rückkamera wählen. Fotoblitz gilt nur für Einzelfotos.

### Ab v53 · OpenCV und PP-OCRv5 in der lokalen Abschlussprüfung

Für „Übersicht & Details“ die Hybrid-OCR vor dem Prüfen aktivieren. Der Browser überträgt zusätzlich eine verkleinerte Übersicht der ganzen Seite (1260 × 1782 Pixel) und pro ausgewähltem Ausschnitt bis zu zwei frühere Graustufenbilder aus dem Kachelspeicher. Verschiedene Kacheln können von unterschiedlichen Zeitpunkten stammen. Die Daten gehen über die verschlüsselte Meet-Kopplung an die eigene Bridge. Während des Live-Scans bleibt die schnelle Einzelblockprüfung aus v52 aktiv.

OpenCV erkennt geschlossene Felder anhand langer waagerechter und senkrechter Linien. Zusätzliche Felder ohne Überschneidung mit vorhandenen Zellen gelangen in die OCR-Liste. Für die mehrbildbasierte Superresolution verfolgt die Bridge Schriftmerkmale vorwärts und rückwärts und korrigiert eine zweifach vergrößerte Schätzung durch drei Rückprojektionen. Die ursprüngliche Helligkeit je Pixel bleibt dabei der Anker. Nur passende Aufnahmen liefern Korrekturen. Die hochaufgelösten Ausschnitte dienen der Texterkennung. Das gespeicherte Original behält die Auflösung und Pixel des Browser-Scans.

Die lokale CPU liest bis zu 192 unsichere Wortpositionen zusätzlich mit dem Modell latin_PP-OCRv5_rec_mobile über ONNX Runtime. Die Zahl in der Anzeige zählt verwertbare Vorschläge vor der Abstimmung. Ziffernkonflikte benötigen weiterhin zusätzliche Evidenz. Die Bridge rechnet in einem separaten Prozess mit Zeitlimit. Bei Ausfall setzt der Browser seine eigene Prüfung fort.

**Einrichtung auf Ubuntu mit Python 3.12**

1. Den kumulativen Patch scan-hybrid.patch auf Letters 4372304 anwenden. Bei vorhandenem v52-Patch nur die Differenz zwischen den beiden gepatchten Ständen übernehmen. Die v52-Abhängigkeiten bleiben erforderlich.
2. Im Ananta-Repository als Benutzer des Dienstes `sh desktop/second-brain/install-scan-detail.sh` ausführen. Das Skript benötigt python3-venv und curl. Es installiert die Abhängigkeiten isoliert in ~/.local/share/ananta-ocr und prüft das Modell gegen die Prüfsumme aus der RapidOCR-Modellliste 3.10.1.
3. In meet_bridge die oben genannten Tests und `~/.local/share/ananta-ocr/env/bin/python -m unittest test_scan_detail` ausführen. Anschließend den lokalen Bridge-Dienst neu starten.

Der v52-Paarvergleich erfasst nun auch die Anzahl der fusionierten Blöcke, der erkannten und ergänzten Felder sowie der PP-OCR-Vorschläge. Für die Auswertung die Treffer gegen eine unabhängige Textreferenz vergleichen. Die Vorschlagsanzahl allein sagt nichts über die Lesegenauigkeit aus.

### Automatische lokale LightRAG-Indexierung

In einem dafür aktivierten Brieftresor stellt der Import den erkannten Text in die lokale Warteschlange. Der Importbeleg bestätigt die Speicherung und den Volltextindex. Die semantische Verarbeitung läuft anschließend im Hintergrund. Auch mehrere direkt nacheinander importierte Scans werden einzeln verarbeitet. Unter „Dokumente“ stehen die Zustände queued (wartet), indexing (in Arbeit), indexed (bereit) oder failed (fehlgeschlagen). Eine bewusst entfernte Freigabe bleibt bei der nächsten Suche nach fehlenden Scans erhalten.

Im privaten Desktop-Chat von Ananta ermöglichen „Volltext · FTS5“ und „Semantisch · LightRAG“ zusammen die sofortige Recherche und später zusätzlich die semantische Suche. „Was steht auf meinem letzten Scan?“ beschränkt die Suche auf den zuletzt importierten Scan. Bei ähnlichen Schreiben kann man den Dateinamen der Detailkarte in der Frage angeben. Ananta zitiert den gespeicherten OCR-Text. Datumsangaben und Beträge bitte im Original prüfen.

Für die Installation im separaten Letters-Projekt ab 39a6d35 die Datei auto-lightrag.patch anwenden, im übergeordneten Pilot-Ordner zusätzlich lightrag-bridge-timeout.patch. Der Adapter übernimmt für diesen Dienst die Zeitgrenze für den lokalen Modellaufruf. Die Tests im Letters-Ordner mit `python3 -m unittest test_auto_lightrag` starten. Einmalig je freigegebenem Tresor die leere Datei `auto-lightrag` direkt neben letters.sqlite3 anlegen. Beim Standardpfad genügt `touch ~/.local/state/second-brain-letters/auto-lightrag`. Danach den lokalen Tresor neu starten. Die Automatik nimmt auch bereits gespeicherte Bilder, PDF- und mehrseitige Scanpakete auf, für die noch kein Indexstatus existiert. Nach einem Neustart verwendet sie vorhandene Auftragskennungen weiter. Das Entfernen der Datei und ein Neustart beenden die Automatik. Die bisherigen Indexdaten bleiben lokal erhalten.

Die CPU-Dienste laufen im isolierten Netzwerk-Namensraum. Es werden weder Belege noch Modellschlüssel im Repository abgelegt.
