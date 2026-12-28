# Ananta für Windows 11

## Ananta Meet pro Schlange

Oben die Schlange auswählen. **Konfiguration → Ananta Meet · Raum koppeln** öffnen oder im Kontextmenü **Ananta Meet · Raum koppeln** wählen. Der Startparameter `--meet` öffnet Anantas Raumwahl.

1. **Bei Ananta Meet anmelden** und die Anmeldung im Browser bestätigen.
2. Einen eigenen privaten Raum auswählen. Falls die Liste leer ist, in Meet einen privaten Raum anlegen und **Aktualisieren** wählen.
3. **Ananta koppeln**, **Luna koppeln** oder **Infinity koppeln** wählen. Die Anzeige trennt die gespeicherte Zuordnung vom Online-Status der Framework-Bridge.

Die Zuordnung betrifft das Second Brain des Meet-Raums. Sie startet keinen Audio- oder Videoanruf. **Zuordnung lösen** entfernt die Verknüpfung der ausgewählten Schlange. **Abmelden** beendet die lokale Anmeldung und erhält vorhandene Zuordnungen.

Erfordert die separat installierte persönliche Meet-Bridge in Ubuntu unter `~/Projekte/Ananta/second-brain-pilot/letters/meet_bridge/ui_helper.py`. Der Desktop verwendet deren JSON-Schnittstelle über Standard-Ein- und -Ausgabe. Zugangsdaten und Bridge-Zustand bleiben außerhalb des Repositories.

### Eigener Teilnehmer und Freigabe

**Mit Avatar beitreten** startet für die gewählte, gekoppelte Schlange eine eigene KI-Sitzung mit animiertem WebRTC-Video. Der Server vergibt den KI-Namen. Die Teilnehmerliste behält die KI-Kennzeichnung. Die Videokachel zeigt die Three.js-Welt ohne weitere Beschriftung. `--meet-avatar` startet Anantas Beitritt direkt. Kamera und Mikrofon bleiben aus.

- **Arbeitsstatus und Aufgabentitel teilen** zeigt den aktuellen Modus oder eine Tätigkeit wie „Bearbeitet Anfrage“. Optional vorher einen kurzen öffentlichen Aufgabentitel eingeben. Chatverlauf, RAG-Dokumente und Modellantworten werden dafür nicht ausgelesen.
- **Live-Sichtfeld teilen** setzt eine laufende Live-Unterstützung voraus. Zuerst Modell, Ausschnitt und Intervall wählen, Live starten und die Raumwahl wieder öffnen. Die Auswahl kann den **ganzen Monitor** umfassen. Nach dem Schließen der Einstellungen sehen alle Teilnehmer das nächste Live-Bild. Auch bei lokalem Modell verlässt dieses Bild den Rechner. Es gibt keine zusätzliche Aufnahme oder Modellanfrage. Das jeweilige Bild bleibt bis zum nächsten Intervall sichtbar. Während der Aufnahme-Pause wird es aus der Freigabe entfernt.
- Beide Schalter starten aus. Zusammen ergeben sie eine zweite Videospur mit Bild und Statuszeile. **Live stoppen** beendet die Bildfreigabe. Ein separat freigegebener Arbeitsstatus bleibt aktiv. **Meet verlassen** beendet beide Spuren. Bei Ablauf der Anmeldung erneut anmelden und manuell beitreten.

### Browser-Mikrofon in Meet

1. Im aktuellen Meet-Tab dem Raum mit Ananta beitreten und **Mikrofon starten** wählen. Das gibt den Ton für den Raum frei.
2. **Mit Ananta sprechen** in der Live-Ansicht oder in der 3D-Welt anklicken. Erst bei **Ananta hört zu** sprechen. Der Schalter zeigt auch die Verarbeitung und Sprachausgabe an.
3. In kurzen Sätzen sprechen (maximal zehn Sekunden pro Abschnitt). Whisper läuft lokal auf dem Windows-Rechner der Schlange. Nur der erkannte Text geht an das konfigurierte Modell, ohne privaten Chatverlauf. Die Antwort hören alle im Raum. Der Windows-Sprachdialog muss dafür nicht geöffnet sein.
4. Über **Stopp** die KI-Verarbeitung beenden. Das Raum-Mikrofon bei Bedarf gesondert stoppen.

Die Serverfähigkeit `audio.receive` autorisiert grundsätzlich den Audioempfang für die Raumsitzung. Der Trio-Client beschränkt die Auswertung zusätzlich auf einen freigegebenen Mikrofonkanal mit laufender persönlicher Bestätigung über den Peer-Kanal. Bildschirmton ist ausgeschlossen. Eine abgelaufene oder beendete Freigabe verwirft ausstehende Antworten. Bei bereits an das Chatmodell übergebenen Texten ist ein Rückruf nicht möglich. Die Option `microphone` im privaten Profil aktiviert den Empfänger nur für Ananta.

### Dschungelwelt und Sprache

- Ananta begrüßt neu verbundene Personen einmal je offenem Chatkanal. Der Link **Zur 3D-Welt am Wasserfall** vergrößert die laufende WebRTC-Kamera im gleichen Raum. Der Link enthält nur die Raum-ID. Die normale Anmeldung und Raumprüfung bleiben erforderlich. Die Welt wird im Maschinenclient gerendert. Zuschauer erhalten das Live-Bild und den Raumton. Sie steuern keine eigene Kamera in der Szene.
- Über **3D-Bühne** ein Modell wählen, drehen, vergrößern und erklären lassen. Unterstützt werden Atom, DNA, Würfel, Kugel, Pyramide und Torus. Beispiel für den Chat oder Sprachdialog ist „Zeige mir ein Atom und erkläre den Kern“.
- **Ananta wählt Gäste automatisch** lässt das Chatmodell über Luna, Infinity, beide oder keinen Gast entscheiden. Bei fehlender Kennzeichnung werden Schlüsselwörter ausgewertet. Für die manuelle Wahl die Automatik ausschalten und **Trio holen** wählen. Die Gäste sind Figuren in derselben Videokachel. Separate Teilnehmer können über ihre eigene Raumkopplung beitreten.
- **Sprachdialog** öffnet das lokale Mikrofon. Eine kurze Pause startet die Offline-Erkennung durch Whisper. Der Text geht an das ausgewählte Chatmodell. Die Windows-Stimme antwortet, danach hört die Schlange wieder zu. **Stopp** schließt das Mikrofon. Die Installation nutzt die Python-Umgebungen des bisherigen Sprachdienstes. Bei installiertem whisper.cpp und Large-v3-Turbo Q5 wird der kurze Kontext verwendet, sonst faster-whisper. Zum Testen ohne Mikrofon unterstützt live_voice.py den Aufruf mit ananta --test.
- **Gesprochene Antworten im Raum** gibt synthetische Sprache und Sprechblasen für alle frei. Bei automatischer Einladung wird Anantas öffentliche Antwort an die Gäste weitergegeben. Für eine separate Runde zuerst den Sprachdialog stoppen, ein gemeinsames Thema eingeben und **Gespräch starten** wählen. Dabei werden nur das Thema, das ausgewählte Objekt und der Verlauf dieser Runde verwendet.
- **Sichtfeld als 3D-Hintergrund** nutzt das ausdrücklich freigegebene Live-Bild direkt hinter den Figuren. Bei geöffnetem Chat oder Menü pausiert die Bildaufnahme. Eine gesprochene Frage wie „Was siehst du?“ sendet den aktuellen Ausschnitt an das lokale Bildmodell, sofern ein freigegebenes Bild vorliegt.

### Installation der Bühne

Die Datei meet-trio.patch ist der zum Stand d642364 des separaten Meet-Projekts gehörende Quellpatch. Im Meet-Checkout mit git apply --ignore-space-change anwenden und die Angular-App neu bauen. Alte gehashte Dateien für laufende Sitzungen verfügbar halten. Nur die drei geprüften Clip-Hashes aktivieren das neue Format. Bei neuen Clips die Hashliste im Meet-Renderer synchronisieren.

Den Szenencode aus diesem Verzeichnis mit Three.js 0.186.1 und esbuild zu einem lokalen Skript bündeln. NODE_PATH muss auf das node_modules-Verzeichnis mit three zeigen. Das Ziel ist eine private Datei des Ubuntu-Benutzers.

```sh
esbuild trio-stage.js --bundle --minify --outfile="$HOME/.local/state/ananta/trio/stage.js"
```

Voraussetzungen in Ubuntu sind die Meet-Bridge, die lokale Hub-Datenbank, Python mit Pillow und Hub-Abhängigkeiten, die gebaute Bühne und Node mit Playwright und Chromium. Die private Betreiberdatei `~/.local/state/ananta/trio/meet-publisher.json` (0600) enthält die Pfade `bridge`, `modules` und `key` (Verweis auf den Hub-Signaturschlüssel), `kid`, `issuer`, `tenant`, `project`, `principal`, den Kontobezug `owner`, die feste private Raum-ID `room`, die Liste `roles` und die booleschen Rechte `screen`, `speech` und `welcome`. Das Projekt benötigt serverseitig `avatar.publish` sowie für beide optionalen Freigaben `screen.publish`. Für den optionalen Raumton ist zusätzlich `speech.publish` nötig, für Anantas Begrüßung `chat.send`. Es ist kein Lesezugriff auf Chat oder Mikrofone anderer Personen erforderlich. Pro Rolle wird nur eine Sitzung zugelassen. Zugangsdaten und Bilddaten gehören nicht ins Repository.


## Bewegung und Live-Modell pro Schlange

**Konfiguration → Bewegung** übernimmt den Modus sofort. Auch bei geöffneten Einstellungen kann die Figur folgen. Live-Bilder pausieren dabei. Unter **Live-Unterstützung** wählt jede Schlange unabhängig TypeSafe Jev oder ein lokales Modell (Qwen3-VL, Inkling 2 Mini, Qwen4, Nanbeige). Ein Start schließt die Einstellungen. Zum Wechsel die Live-Sitzung stoppen. Manuelle Bildentscheidungen, Bildchat und gemeinsame Erkundung haben eigene Einstellungen.

Der lokale Weg nutzt ausschließlich llama.cpp über die Hub-Aufgabe `trio-live-v1` mit `local_only=true`. Der Hub muss diese Aufgabe neben `screen-region-v1` in `VISION_DECISION_SCHEMAS` zulassen. Ein belegter Runner oder ein fehlendes Modell löst keinen Wechsel zur Cloud aus.

## Second Brain pro Schlange

Unter **Konfiguration → Second Brain · Quellen und RAG-Chat** Volltext (FTS5), semantische Treffer (LightRAG), beide oder keine auswählen. Beim Öffnen zeigt das Panel den Status des lokalen Brief-Tresors. Dieser muss als lokaler Dienst auf 127.0.0.1:17696 mit einer privaten Token-Datei unter `~/.local/state/second-brain-letters/local-token` laufen. Das Panel filtert die zusammengeführte Trefferliste des Tresors nach Suchverfahren. Nur gewählte Treffer gelangen an den lokalen Qwen3-4B-Runner auf Port 1234. Ein offline geschalteter LightRAG-Index wird nicht automatisch gestartet.

Das eigene Chatfenster hält den Verlauf pro Figur nur bis zum Schließen oder Quellenwechsel. Die letzten drei Fragerunden dienen als Kontext. Live-Aufnahmen pausieren während dieses Fensters. Der normale Chat und die Browserkopplung erhalten keine RAG-Nachrichten. Der Chat hat keinen Cloud-Ersatz.

## Jev Live für die Windows-Schlangen

Mit **Modell mit Bewegung koppeln** bekommt Jev bei jeder Bildänderung den aktuellen Modus und bei Folgen, Vorhersage und Lauern die grobe Zielregion im Bild. Außerhalb des Ausschnitts wird keine Position mitgeteilt. Die lokale Bewegung läuft zwischen den Antworten weiter. Bei Moduswechsel gilt die neue Jev-Empfehlung mit dem nächsten geänderten Bild.

- **Spielerisch** bewegt sich innerhalb der freien Ecke, die Jev ausgewählt hat.
- **Maus folgen** nutzt Jevs Seitenwahl für den Abstand zum Zeiger.
- **Vorhersage** nutzt die freie Seite am lokal prognostizierten Mauspunkt.
- **Lauern** wartet bei einer Halteempfehlung oder nähert sich von der gewählten Seite.
- **Still** liefert Hinweise ohne Bewegung. Explizites „Maus folgen“ aktiviert das Folgen.

Die kleine Anzeige an jeder aktiven Schlange zeigt den Modus, geschätzte Live-Kosten in USD und die Eingabetokens seit dem letzten Start dieser Schlange. Sie ignoriert Klicks und ist von der Aufnahme ausgeschlossen. Manuelle Bildanfragen zählen separat und sind in dieser Schätzung nicht enthalten. Die Konfiguration zeigt den gespeicherten Gesamtstand.

Unter **Konfiguration → Live-Unterstützung** je Schlange eine Umgebung von 640 × 360 bis 1600 × 1000 Pixeln oder den gesamten Monitor der Figur wählen. Jev kann zusätzlich einen freien Platz für die Figur vorschlagen. **Jev Live starten** aktiviert nur diese Figur für die laufende Sitzung und schließt das Fenster. Die Prüfung beginnt mit einem Bild und läuft frühestens alle 1, 2, 3, 5, 10, 15, 30 oder 60 Sekunden. Während eine Antwort aussteht, wird keine Aufnahme angestaut. **Live stoppen** beendet eine Figur, das Tray-Menü **Jev Live · alle stoppen** beendet alle. Eine bereits gestartete Anfrage kann noch Kosten verursachen.

Bei jeder erkannten Änderung wird das ganze gewählte Bild bis 1280 Pixel Kantenlänge an TypeSafe übermittelt. Auch private Inhalte im Sichtfeld können enthalten sein. Die Schlangen werden aus der Aufnahme ausgeschlossen. Der Vergleich nutzt ein Raster von vier Pixeln, berücksichtigt überlappende Ausschnitte bei Bewegung und ignoriert kleine Unterschiede. Einzelne Details können dabei übersehen werden. Bei zu wenig Überlappung zählt der neue Bereich als Änderung. Animationen und Videos können jede Prüfung auslösen. Der Prozess hält das Vergleichsraster im Speicher und löscht es beim Stopp. Live-Bilder gelangen nicht ins Diagnosearchiv.

Die Ansicht pausiert während der Auswahl, bei geöffnetem Trio-Fenster, im Schnellchat und bei ausgeblendeter Figur. Die gemeinsame lokale Erkundung und Jev Live sind getrennte Betriebsarten. Bei einem Fehler stoppt die betroffene Figur. Jev wählt aus festen Hilfekategorien und freien Ecken aus. Windows zeigt bei Bedarf einen kurzen Hinweis. Es wird nur die Figur bewegt. Manuelles Folgen, Fixierung und Bewegungspause haben Vorrang.

Für die Live-Funktion im Hub zusätzlich `ANANTA_TRIO_JEV_LIVE=1` setzen. Die Aktivierung in der App bleibt beim Start aus. Der Hub akzeptiert ausschließlich eine der beiden Freigaben `live_cloud` und `manual_cloud`. Die Live-Zähler je Figur verwenden die gemeldeten Ein- und Ausgabetokens erfolgreicher Live-Antworten. Die Schätzung verwendet 0,042 USD pro Million Eingabetokens nach der [TypeSafe-Preisliste](https://typesafe.ai/pricing). Manuelle Anfragen, Rabatte und fehlende Antworten sind nicht enthalten. Gesamtzähler und Auswahl stehen unter `%LOCALAPPDATA%/AnantaTrio/<Name>.json.jev-live`.

## TypeSafe Jev für manuelle Bildentscheidungen

Unter Windows ist **TypeSafe Jev** für die Klassifikation eines manuell ausgewählten Bildes voreingestellt. Der Hub überträgt den Ausschnitt ohne Chatverlauf oder OCR-Text an die kostenpflichtige TypeSafe-API. Das Ergebnis enthält Bildtyp und Konfidenz und erlaubt keine Steueraktion. Freie Bildantworten und automatische Bildentscheidungen der Erkundung bleiben lokal. Für rein lokale Bildentscheidungen Jev Live stoppen und manuelles Jev in der jeweiligen Oberfläche pro Schlange ausschalten. Der Jev-Schalter wird unabhängig von der Kopplung gespeichert.

Im Hub-Prozess unter Ubuntu werden `ANANTA_TRIO_JEV=1` und `TYPESAFE_API_KEY_FILE` mit dem absoluten Pfad zur privaten Schlüsseldatei benötigt. Nur für den Hub setzen. Nach dem Ändern den Hub neu starten. Die authentifizierte Route `POST /v1/vision/decision` akzeptiert für Jev nur `runner=jev`, `task=screen-region-v1`, `manual_cloud=true`, `local_only=false` und genau einen Bildausschnitt. In der Windows-Konfiguration die Auswahl speichern. Bei deaktiviertem Jev dient das lokale Bildmodell auch der Klassifikation.

Das Desktop-Trio besteht aus drei transparenten WPF-Fenstern. Die EXE enthält alle Animationen. Das Tray-Symbol öffnet das Menü für alle Figuren. Es gibt keinen Autostart.

## Gemeinsames Fenster

Im Tray öffnet **Konfiguration · alle drei** das gemeinsame Fenster. Auch der Start mit `--settings` führt direkt dorthin. Oben über das Bild zwischen Luna, Ananta und Infinity wechseln. Chat, Analyse oder Konfiguration bleibt ausgewählt. Entwürfe bleiben pro Figur im Arbeitsspeicher. Speichern gilt für das ausgewählte Profil.

Unter den Bildern lässt sich die Kopplung mit Firefox für eine oder alle Figuren ändern. **Wartet** bedeutet, dass gerade keine Anfragen aus dem Firefox-Panel eintreffen. Der Desktop speichert die Kopplung im Windows-Benutzerprofil. Details stehen in der [Firefox-Anleitung](../firefox/README.md).

## Aktionen

- Klicke auf Infinity, Ananta oder Luna für den eigenen Chat. Ziehen verschiebt die Figur. Ein Rechtsklick öffnet Chat, Analyse, Konfiguration, Maus folgen und Fixieren.
- Klicke im Fenster auf **Maus folgen**. Nur eine Figur folgt gleichzeitig. Der grüne Rahmen markiert den Bereich am Mauszeiger. Halte Umschalt gedrückt, wenn du den Rahmen festhalten und den Knopf **Lesen** anklicken möchtest.
- **Strg+Alt+L** liest den aktuellen Bereich einmalig. **Strg+Alt+X** oder **Stopp** beendet die Auswahl. Sind die Tastenkürzel bereits belegt, verwende die Schaltflächen.
- Unter **Konfiguration** speicherst du Breite (100–1600), Höhe (40–1000), OCR-Sprache, Antwortlänge und Vision je Figur. Die Werte liegen unter %LOCALAPPDATA%\AnantaTrio. Die Auswahl bleibt auf dem Monitor unter dem Mauszeiger.
- In **Analyse** kannst du den erkannten Text prüfen, bearbeiten und analysieren oder in einen Chatentwurf übernehmen. Strg+Enter sendet. Der Chat verwendet bis zu vier vorherige Frage-Antwort-Paare pro Figur. „Leeren“ löscht die jeweilige Ansicht im Arbeitsspeicher.

## Erkundung und Modellwahl

Öffne per Rechtsklick das Menü einer Schlange oder das Infobereichssymbol und wähle **Erkundung für alle drei erlauben …**. Erst nach deiner Bestätigung dürfen die drei alle angeschlossenen Monitore erkunden. Beim nächsten Start ist die Freigabe wieder aus.

Jede aktive Schlange prüft zeitversetzt höchstens alle 1,2 Sekunden ein Feld von bis zu 240 × 180 Pixeln um sich herum. Die App schätzt Fensterränder anhand von Fenstergeometrie und Kontrastwechseln. Die DSL regelt das Tempo auf freier Fläche, an Kanten und beim Wiederbesuch. Bei manueller Ausschnittwahl pausiert die Erkundung. Die Kantenerkennung läuft lokal ohne OCR, Hub oder Bilddiagnose. Für **Vision Decision bei der Erkundung** verwendet die App denselben kleinen Ausschnitt. Standard ist Inkling 2 Mini je Figur. Eine gespeicherte Wahl einschließlich **Aus** hat Vorrang. Wähle im gemeinsamen Fenster per **Strg + Rechtsklick** die Figur und vor dem Start das Modell oder **Aus**. Klicke **Erkundungsmodelle speichern**. Diese Einstellung gilt nur auf dem Desktop. **Nur lokale Regeln** schaltet auch die laufende Bildklassifikation aus.

Die lokale Vision-Decision-API erhält je Figur frühestens alle 20 Sekunden ein PNG, bei Qwen3-VL und Nanbeige frühestens alle fünf Sekunden. Es läuft immer nur eine automatische Bildanfrage gleichzeitig. Die App überspringt weitere Bilder und pausiert die Übertragung bei geöffnetem Trio-Fenster, beim Folgen und während der manuellen Auswahl. Bei Fehlern wartet sie 30 Sekunden. Unterschiedliche llama.cpp-Modelle können beim Wechsel Ladezeiten verursachen. Die Einstellungsseite zeigt die letzte Zuordnung mit Zeit und Modell. Violette Felder auf der Karte markieren erkannte Bildtypen. Die Bilder gelangen weder in den Chat noch in den Diagnoseordner. Die App verwirft die Bilddaten nach der Verarbeitung. Beim Beenden löscht sie die Karte und verwirft nachlaufende Antworten.

**Strg + Rechtsklick → Meine Karte** zeigt die besuchten Bereiche der jeweiligen Schlange. Jede merkt sich im Arbeitsspeicher bis zu 512 Rasterfelder mit 96 Pixeln Seitenlänge, Besuchshäufigkeit, Zeitpunkt und Kanten sowie den letzten erkannten Bildtyp. Nach 30 Minuten berücksichtigt sie einen alten Eintrag nicht mehr. **Erkundung beenden und Karte löschen** beendet die Freigabe und leert alle drei Karten.

Unter **Strg + Rechtsklick → Bewegungsempfehlung** wählst du bei beendeter Erkundung pro Schlange ein Modell und speicherst es. Die Bewegungsregeln funktionieren auch allein. Für Empfehlungen erhält das Modell ausschließlich eine feste Aufgabenbeschreibung, den Geländetyp (frei, Kante oder wiederbesucht) und die Kantenrichtung. Es kann geradeaus, links, rechts oder entlang der Kante vorschlagen. Ausfälle lassen die lokalen Regeln weiterlaufen.

- **Lokal** fragt standardmäßig Qwen3 4B über den Radeon-Dienst auf 127.0.0.1:1234 an, höchstens einmal pro Minute je Figur.
- **Agent übernehmen** verwendet die Zuordnung in agent/services/task_scoped/trio_models.py. Infinity nutzt DeepSeek Flash, Ananta GPT-6.3 Astra Low und Luna Astra High. Alternativ ist jedes dieser Modelle einzeln wählbar. Externe Anfragen können Kosten verursachen und erfolgen höchstens einmal in fünf Minuten pro Figur. Die Startbestätigung nennt die betroffenen Figuren.
- **Nur lokale Regeln** deaktiviert Modellanfragen für die Orientierung.

Diese Auswahl lässt das Chatmodell und die Arbeitsaufträge unverändert. **Vision Decision** hat eine eigene Wahl je Figur für manuell gesendete Bilder oder optionales Lesen. Qwen3-VL 2B ist die lokale Voreinstellung. Inkling 2 Mini und Qwen4 35B A3B benötigen mehr Speicher und Ladezeit. Speichern und dann ein Bild senden. Der Dienst wechselt beim nächsten Bild. Ein belegter Dienst meldet sich zurück, OCR bleibt verfügbar. Die Ergebniszeile zeigt Modell und Ausführungsmodus. Die Auswahl betrifft die Bildtyp-Erkennung über `screen-region-v1`. Angehängte Bilder gehen auch an das gewählte lokale Bildmodell für den Chat. Bewegungsempfehlungen und automatische Bildentscheidungen haben eigene Einstellungen.

### Nanbeige 4.3 3B Vision

Die [Vision-Vorschau von Vortexal2](https://huggingface.co/Vortexal2/Nanbeige4.3-3B-Vision/tree/9ed3fdfa951e30acb1f14b877be411da88737988) ergänzt das Textmodell um einen separat trainierten Bildanschluss. Für genaue Schrift, kleine Bedienelemente und Zahlen ist die Erkennung eingeschränkt. Prüfe Beschriftungen zusätzlich mit OCR.

Lege beide GGUF-Dateien unter `%USERPROFILE%\Projekte\Lokale-KI-Windows\native\models\Nanbeige-4.3` ab. Die Dateien werden separat verteilt. Vergleiche `Get-FileHash` mit diesen SHA-256-Werten.

| Datei | SHA-256 |
| --- | --- |
| [Nanbeige4.3-3B-Vision-Q8_0.gguf](https://huggingface.co/Vortexal2/Nanbeige4.3-3B-Vision/resolve/9ed3fdfa951e30acb1f14b877be411da88737988/Nanbeige4.3-3B-Vision-Q8_0.gguf) | `ce7e36fe9782fbe45d960d3dcca0fce46026b7cffdc7c209ddb8b10b75aad097` |
| [mmproj-Nanbeige4.3-3B-Vision-F32.gguf](https://huggingface.co/Vortexal2/Nanbeige4.3-3B-Vision/resolve/9ed3fdfa951e30acb1f14b877be411da88737988/mmproj-Nanbeige4.3-3B-Vision-F32.gguf) | `f98fd8a55e310c8e2d0f9525701c765691b19d006cb00648647399c1d1db010a` |

Wähle die Figur mit **Strg + Rechtsklick**. Für manuelle Screenshots und Bildchat nutze **Lokales Bildmodell · Chat und lokale Entscheidungen**. Für automatische Blicke nutze **Vision Decision bei der Erkundung**. Speichere die Auswahl. Inkling 2 Mini bleibt der Standard für die Erkundung. Die bisherige Einstellung **Aus** bleibt erhalten. Der Vulkan-Starter prüft vor dem Laden auf mindestens 8 GiB Spielraum oberhalb der Speicherreserve. Für den Integrationstest mit künstlichem Bild und allen drei Rollen verwende `AnantaTrio.exe --test-live nanbeige`.

### Qwen4 über Basalt (experimentell)

Für **Qwen4 35B · Basalt (RTX)** braucht das lokale Profil das NVFP4-Modell in Basalt 0.10.0 und eine verfügbare NVIDIA-Blackwell-GPU. Der Radeon-Dienst bleibt unabhängig. Die Auswahl startet keinen GPU-Wechsel und fällt bei fehlender Sitzung nicht auf llama.cpp zurück. OCR läuft separat weiter. Die Auswahl gilt für Vision Decision, nicht für das Chatmodell.

Die betreute Sitzung läuft in der vorhandenen Dockweave-Prüfstufe für 8192 Tokens. Sie beansprucht die gemeinsame GPU und kann den Inkling-Dienst vorübergehend anhalten. Nur in einem dafür vorgesehenen Zeitfenster im Ubuntu-Checkout ausführen. Die Reservierung, Modellprüfung und Wiederherstellung bleiben bei Dockweave.

```bash
python3 -m desktop.windows.basalt_session --managed-8k
```

Erst nach den regulären Prüfungen öffnet der Prozess für bis zu fünf Minuten eine benutzereigene Unix-Socket-Verbindung. Während dieser Zeit kann eine Figur ein Bild senden. Der Dienst schließt die Verbindung vor Rückgabe der GPU. Kein Schlüssel wird an die Oberfläche oder den Hub weitergereicht. Ein vorhandener Socket wird nicht überschrieben.

Der authentifizierte Hub akzeptiert `POST /v1/vision/decision/basalt` oder `runner=basalt` an der normalen Decision-Route mit `screen-region-v1` und genau einem Bild ohne Zusatztext. Das lokale Modell erhält ein festes Klassifikationsschema. Nur ein eindeutig zugeordnetes Zifferntoken mit gültiger Log-Wahrscheinlichkeit zählt. Der Abstand zur stärksten Alternative wird konservativ durch die übrige Wahrscheinlichkeitsmasse begrenzt. Das Verfahren ist nicht mit der Baumwertung des llama.cpp-Forks kalibriert. Die Hub-Prüfungen bleiben wirksam. Bei verlangter Cache-Isolation bleibt der Adapter gesperrt. Die Antwort erteilt keine Eingaberechte.

### Arbeitsspeicher für Vision Decision mit llama.cpp

Der Dienst lädt jeweils ein Bildmodell. Er nutzt die Windows-Speichermessung und die Reserve aus dem lokalen Radeon-Profil. Ohne Profil gilt eine Reserve von 20 GiB. Geschätzter freier Platz oberhalb der Reserve für Vulkan ist 5 GiB für Qwen3-VL, 23 GiB für Inkling und 38 GiB für Qwen4. Der Dienst prüft nach dem Entladen erneut und überwacht den freien Speicher während des Betriebs. Die Messung kann kurzfristige Spitzen nicht ausschließen.

Ab 10 GiB Spielraum oberhalb der Reserve verwendet der Windows-Starter im Hybridmodus für Inkling und Qwen4 den Vulkan-Experten-Cache von llama.cpp. **Radeon + RAM · Experten-Cache** bedeutet, dass die Experten im speicherabgebildeten Modell liegen. Die GPU lädt fehlende Gewichte vor ihrer Verwendung. Der Starter fordert auch für den Bildencoder Vulkan an. Die Radeon 780M teilt sich den Arbeitsspeicher mit der CPU. Die verbleibende Reserve wird während des Betriebs überwacht.

- Beim Laden zählt der kleinere Wert aus dem WSL-Ressourcenbudget und dem freien Windows-Speicher nach Abzug der Reserve. Das Cache-Budget beginnt bei 512 MiB und wächst pro 512 MiB zusätzlichem Spielraum um 256 MiB auf höchstens 4096 MiB. Der Windows-Arbeitssatz startet bei 4096 MiB und erhält höchstens ein weiteres Viertel des Spielraums für die speicherabgebildeten Gewichte. Die Größen bleiben während einer Sitzung stabil. Erst der nächste Modellstart berechnet sie neu.
- Die vorhandene ClassLRU-Strategie des Forks berücksichtigt Häufigkeit und Alter. Ein häufig genutzter Experte bleibt bevorzugt im Cache. Seine Bewertung nimmt mit der Zeit ab.
- Die optionale Erweiterung lernt die tatsächlich beobachtete Schichtfolge. Sie lädt höchstens einen kürzlich wiederholt benötigten Experten der vermuteten Folgeschicht vor, sofern ein freier oder weniger gefragter Platz verfügbar ist. Aktuell verwendete Experten sind geschützt. Die Auswahl des Modells bleibt maßgeblich. Eine Vorhersage erhöht die Nutzungszahl nicht. Nach weniger als 16 direkten Treffern bei 32 Vorhersagen pausiert das Vorladen für 512 Abfragen. Die Vorhersage nutzt nur Laufzeitdaten im Arbeitsspeicher.

#### Adaptive Windows-Version bauen

Für den vorhandenen MSVC-Release-Build mit CMake und Ninja unter `%LOCALAPPDATA%/AnantaTrio/vision-vk` im x64 Developer Prompt `python desktop/windows/build_adaptive.py` ausführen. Die Quelldatei `expert_prefetch.inc` muss neben dem Skript liegen. Der Builder prüft die beiden bearbeiteten Übersetzungseinheiten des Forks auf dem Stand `069490abb`, kompiliert Kopien und verlinkt sie mit den vorhandenen Objekten in einem separaten Verzeichnis. Der normale Build bleibt erhalten. Bei einem Wechsel des Forks müssen die Eingriffspunkte erneut geprüft werden. Der adaptive Build vermeidet das pauschale Vorladen der gesamten Modelldatei. Ohne den separaten Build bleibt der normale Vulkan-Cache mit dynamischem Budget verfügbar, die spekulative Erweiterung fehlt dann.

`curl http://127.0.0.1:8096/health` in Ubuntu zeigt die aktuelle Sitzung. `image_encoder` stammt aus der Backend-Meldung von mtmd. `expert_cache_mib` ist das Budget, `working_set_mib` die gesetzte Windows-Grenze. `prefetch` wird beim ersten Aufruf des nativen Hooks aktiv. `hits` und `misses` zählen reguläre Cache-Zugriffe. `prefetched` zählt vorab geladene Experten und `predicted_hits` deren direkte Verwendung beim nächsten Zugriff. Die vier Zähler werden alle 128 Cache-Abfragen aktualisiert und nach einer Inferenz übertragen. Sie enthalten keine Bilddaten.

Bei weniger Platz kann derselbe große Modellname auf der CPU laufen. Der separate Runner liest Gewichte bei Bedarf. Sein Windows-Arbeitssatz ist auf 3584 MiB für Inkling und 4096 MiB für Qwen4 begrenzt. Zusätzlich sind 1792 MiB Spielraum für den Start erforderlich. Reicht das nicht, bleibt die Auswahl erhalten und die Oberfläche meldet den Engpass. Inaktive CPU- und Hybridmodelle werden nach zwei Minuten entladen, vollständig geladene GPU-Modelle nach fünf. Bei einer erneuten Anfrage nach dem Entladen wird der Modus neu bestimmt.

## Größe, Bewegung und Sichtfeld

- **Strg + Mausrad** über der Schlange oder **Größer / Kleiner** im Kontextmenü ändert und speichert ihre Größe. Unter **Konfiguration** ist die Größe von 50 bis 225 Prozent einstellbar. Speichern übernimmt das Profil dieser Figur.
- **Rechtsklick → Bewegung** wählt einen Modus pro Schlange. Alle drei können unabhängig voneinander laufen. **Fixieren** parkt die Figur, **Freigeben** lässt sie weiterlaufen.
- **Rechtsklick → Sichtfeld um mich zeigen** hält die Figur an und zeigt einen Rahmen um die Schlange. Du kannst sie samt Rahmen verschieben. Bei **Maus folgen** kann der Rahmen stattdessen der Maus, der Schlange oder der kurzzeitig geschätzten Mausposition folgen. Nur eine Figur kann gleichzeitig die Auswahlleiste bedienen. Erst **Lesen** oder **Senden** nimmt den markierten Bereich auf. Der Rahmen und die Figuren werden vor der Aufnahme ausgeblendet.
- **Stopp** beendet die Auswahlleiste. Die gespeicherte Bewegung bleibt aktiv. Für einen festen Platz wähle **Still**.

| Modus | Verhalten |
|---|---|
| Spielerisch | Erkundet freie Bereiche, weicht aus und winkt gelegentlich. |
| Maus folgen | Hält Abstand zum Zeiger, auch bei Monitorwechseln. |
| Vorhersage | Schätzt bei drei gleichgerichteten Bewegungsschritten den Verlauf für 60–320 ms, höchstens 180 Pixel voraus. Bei einem Richtungswechsel setzt die Prognose aus. |
| Lauern | Prüft das Ziel in größeren Intervallen und wartet in der Nähe. |
| Still | Bleibt am gewählten Platz und lässt sich ziehen. |

### Bewegung mit der Heuristic DSL v2

[Die Desktopregeln](motion-rules.json) verwenden die [Ananta DSL v2](../../docs/architecture/heuristic-dsl-v2.md) mit den Maus- und Verlaufsquellen der TUI. Die Windows-Adaption verwendet `active_panel` für das Bewegungsprofil und `policy_state` für den Bewegungszustand. `python3 -m desktop.windows.compile_motion` im Repository-Stamm validiert die Regeln gegen das Schema und die Capability-Prüfung. Der vorhandene DslEvaluator wertet alle 15 Bewegungskombinationen und drei Erkundungszustände aus. Der Compiler übernimmt die Parameter aus den aktiven TUI-Regeln snake-follow-default-v1 und snake-lurk-default-v1.

Die erzeugte motion-table.json wird mit build.ps1 eingebettet. Änderungen an den JSON-Regeln erfordern erneutes Kompilieren und Bauen. `python3 -m pytest -q tests/team/test_trio_motion.py` prüft die Tabelle auf Aktualität. Die Windows-App schätzt Mausgeschwindigkeit und Richtung im Arbeitsspeicher. Für Bewegung und Vorhersage werden keine Screenshots erstellt und keine Zeigerverläufe gespeichert oder übertragen. Die Vorhersage ist geometrisch, keine Einschätzung der Absicht des Benutzers.

## Freie Auswahl mit der rechten Maustaste

Aktiviere **Maus folgen**. Halte auf dem Bildschirm die rechte Maustaste gedrückt und ziehe diagonal über den gewünschten Bereich. Während des Ziehens zeigt der Rahmen seine Größe in Pixeln. Nach dem Loslassen bleibt er stehen. Du kannst direkt wieder rechts ziehen, um ihn zu ersetzen.

- **Senden** nimmt den markierten Bereich auf und bespricht ihn im Chat mit Vision Decision und OCR.
- **Lesen** öffnet die Analyse zur Prüfung.
- **Neu** oder **Esc** verwirft den Rahmen. Die Schlange folgt wieder mit ihrer gespeicherten Größe. Esc funktioniert auch während des Ziehens, sofern Windows die Taste freigibt.

**Magisch** berechnet eine Vorschau aus dem ursprünglichen Rahmen. Wechsle die Strategie in der Leiste und drücke erneut **Magisch**. **Original** stellt die eigene Auswahl wieder her. Unter **Strg + Rechtsklick → Magische Auswahl** kannst du pro Figur die Strategie speichern und das automatische Anpassen nach dem Ziehen einschalten.

Die Reihenfolge ist eine Empfehlung nach Einsatzzweck, keine gemessene Genauigkeitsrangliste.

1. **Adaptiv** ist voreingestellt und vergleicht Textgruppen und durchgehende Ränder.
2. **Textblock** bündelt nahe, überlappende Zeilen eines Absatzes.
3. **Rahmen** folgt sichtbaren rechteckigen Begrenzungen, etwa bei Dialogen.
4. **Zeile** bevorzugt die Textzeile nahe der Auswahlmitte.

Die Vorschau prüft Helligkeitsunterschiede lokal bis zu 128 Pixel seitlich und 96 Pixel ober- und unterhalb des Rahmens. Sie speichert oder sendet keine Bilder. Sie verzichtet auf eine Aufnahme, wenn das Suchfeld den ganzen Monitor oder mehr als drei Millionen Pixel umfassen würde. Ohne Treffer bleibt der ursprüngliche Rahmen. Prüfe den sichtbaren Bereich vor dem Lesen oder Senden. Erst dann erfolgt eine neue Aufnahme zur Analyse.

 Die Auswahl ist auf den Monitor des Startpunkts begrenzt. Die Mindestgröße beträgt 12 × 12 Pixel. Große Bilder werden proportional auf höchstens 1600 × 1000 Pixel verkleinert. Die Klickvorschläge werden wieder auf die tatsächlichen Bildschirmkoordinaten umgerechnet.

Im Folgemodus ersetzt diese Geste das übliche Ziehen mit der rechten Maustaste. Ein kurzer Rechtsklick wird beim Loslassen an dasselbe Fenster weitergegeben. Für Programme mit eigenen Rechtsziehgesten kannst du das Folgen über **Strg+Alt+X** beenden.

## Ausschnitt im Chat besprechen

1. Wähle eine Schlange und aktiviere **Maus folgen**. Optional kannst du zuerst eine Frage in das Chatfeld schreiben und dort stehen lassen.
2. Zeige auf die gewünschte Stelle. **Strg+Alt+S** oder **Ausschnitt senden** nimmt den markierten Bereich einmalig auf. Für den Knopf kannst du die Position mit Umschalt festhalten.
3. Der Schnellchat öffnet sich. Bei einem leeren Chat stellt die Figur zum sichtbaren Bild eine kurze Einstiegsfrage. Wenn es schon Nachrichten oder einen Entwurf gibt, verwendet das Chatmodell diesen Kontext direkt. Der Entwurf wird mitgesendet.

Alternativ schneidest du ein Bild mit **Win+Umschalt+S** aus und fügst es über **+ Bild** oder **Strg+V** in das Chatfeld ein. Du kannst es vor dem Senden entfernen oder eine Frage dazuschreiben. Die Vorschau bleibt bis zum Entfernen, Ersetzen, Leeren des Chats oder Beenden im Arbeitsspeicher der App. Die Windows-Zwischenablage ist davon unabhängig.

Bei jeder Frage mit Vorschau bekommt das lokal gewählte Bildmodell den Ausschnitt als Bild und den jüngsten Gesprächsverlauf. OCR und Vision Decision liefern ergänzende Hinweise. Der Schalter **Vision beim Lesen** betrifft die Vorschau über Strg+Alt+L. Bei einem Fehler bleibt das Bild für einen weiteren Versuch angehängt. Es gibt keinen Wechsel zum Textmodell oder zu einem externen Anbieter.

## Klickziel und Schnellzugriff

Die Schlange folgt mit kleinem Abstand automatisch. Im Folgemodus öffnet **Strg + Rechtsklick an der aktuellen Mausposition** direkt die Konfiguration der aktiven Schlange. Du musst die Figur dafür nicht treffen. Nur im Folgemodus wird diese Kombination auch über anderen Programmen abgefangen. Außerhalb des Folgemodus funktioniert sie direkt auf der Schlange.

**Strg + Alt + C** oder der Chat-Knopf in der Folgeleiste öffnet den Schnellchat. Ein Klick auf eine Figur öffnet ebenfalls die Sprechblase. Sie bleibt beim Schreiben stehen und zieht beim Verschieben der Figur mit. **Enter** sendet, **Umschalt + Enter** erzeugt einen Zeilenumbruch. **Strg + Alt + L** zeigt nach dem Lesen die kompakte Analyse. **↗** wechselt ins große Fenster mit Verlauf und Klickziel. **Esc** oder **×** schließt die Sprechblase und setzt das vorherige Folgen fort, sofern keine Anfrage mehr läuft. Bei belegten Tastenkürzeln verwende die Folgeleiste.

Beim Folgen zeigt eine farbige Schwanzverlängerung auf den Mauszeiger. Erst nach **Lesen** sucht das Trio nach erkannten Beschriftungen im aufgenommenen Bereich. Ohne Vorgabe markiert die Schwanzspitze für neun Sekunden die dem Zeiger nächste bekannte Beschriftung wie „Weiter“ oder „Speichern“. Unter **Analyse → Klickziel** kannst du stattdessen den genauen Text eingeben und **Ziel zeigen** wählen. Das geht bis 45 Sekunden nach der Aufnahme. Bei Änderungen am Fenster erneut lesen.

Die Empfehlung beruht auf OCR-Positionen und Beschriftungen. Das Trio kann normalen Text mit einer Schaltfläche verwechseln und erkennt reine Symbole auf diesem Weg nicht. Die Markierung lässt Mausklicks durch und führt selbst keinen Klick aus.

## Lokale Bilddiagnose für die Entwicklung

Im Menü neben der Windows-Uhr schaltet **Gesendete Bilder lokal speichern** die Diagnose für alle drei Figuren ein oder aus. Bei einer neuen Installation ist sie aus. **Diagnoseordner öffnen** ist im selben Menü und in der Konfiguration verfügbar.

Während der Diagnose legt die App für jede explizite Bildsendung unter `%LOCALAPPDATA%\AnantaTrio\Diagnose` einen Ordner mit Zeitstempel und Figur an. Das gilt auch bei fehlgeschlagenen Sendeversuchen. Markieren, Lesen und bloßes Einfügen erzeugen keinen Eintrag.

- **Original.png** enthält den vollständigen Bildausschnitt oder die eingefügten Bildpixel in Originalgröße.
- **Verarbeitung.png** enthält die Eingabe für den Hub nach der Größenanpassung.
- **Ergebnis.json** enthält die Vision-Kategorie, den bereinigten OCR-Text und die Erkennungsversuche mit Wortkonfidenzen. Der Chatverlauf wird nicht in die Diagnosedateien geschrieben.

Die Dateien enthalten möglicherweise vertrauliche Informationen. Sie liegen unverschlüsselt im Windows-Benutzerprofil, bis du sie löschst. Das Abschalten beendet nur zukünftige Aufzeichnungen. Es gibt keinen automatischen Upload des Diagnoseordners.

## Datenfluss und Grenzen

„Lesen“ und „Ausschnitt senden“ nehmen jeweils nur den markierten Bereich auf. Die App blendet ihre Fenster aus und übergibt den Ausschnitt im Speicher an die WSL-Brücke. Tesseract im lokalen Hub liest den Text. Optional klassifiziert [Vision Decision](../../docs/vision-decision-llamacpp.md) den Ausschnitt als Text, Code, Tabelle, Dialog, Fehlermeldung oder Sonstiges. Das erfordert einen freigegebenen Dienst und bei gesetzter Schema-Liste den Task screen-region-v1. Das Ergebnis ist ein Hinweis ohne Ausführungsrechte. Bei deaktiviertem Dienst bleibt OCR nutzbar.

Nach dem Entfernen des Bildes läuft der reine Textchat wieder über das konfigurierte Hub-Modell. Dabei können frühere Bildbeschreibungen im Gesprächsverlauf enthalten sein. Je nach Hub kann es sich um einen externen Anbieter handeln. Der Hub kann Prompts und Antworten protokollieren. Prüfe den Inhalt vor dem Senden. Die Figuren verwenden ihre jeweilige Rollenbeschreibung und lösen keine Worker-Aufträge aus.

## Bauen und verbinden

1. Im Ordner desktop/windows unter Windows PowerShell ./build.ps1 ausführen. Erforderlich sind .NET Framework 4.8 und der Framework-Compiler. Der Build prüft Ressourcen, Fenster, Geometrie und Statuszuordnung. Die EXE läuft auch offline als animiertes Trio.
2. In WSL **Ubuntu** einen lokalen Ananta-Hub dieses Repository-Stands auf 127.0.0.1:5000 mit Benutzeranmeldung betreiben. Python benötigt requests und Pillow, Tesseract benötigt die Sprachpakete deu und eng. ANANTA_TRIO_CHAT_MODEL setzt optional das Chatmodell im Hub. Sonst gilt die Hub-Voreinstellung.
3. Im WSL-Checkout: mkdir -p ~/.local/state/ananta/trio und danach install -m 700 desktop/windows/{bridge.py,navigation.py} ~/.local/state/ananta/trio/ ausführen. Die Brücke nutzt das vorhandene private lokale Trio-Profil (hub/secrets/admin-password und kurzlebige session unter diesem Verzeichnis). Alternativ kann eine Datei user-token mit gültigem Benutzer-Token und Modus 600 im Profil liegen. Dieses Token hat Vorrang. Keine Zugangsdaten ins Repository legen.
4. AnantaTrio.exe starten. Der spezielle lokale Profilstarter Ananta-Start.cmd setzt das vorhandene Ubuntu-Skript ~/.local/state/ananta/trio/online voraus. Die optionale Statusanimation liest alle zehn Sekunden /api/task-engine/status und verwendet andernfalls einen Healthcheck. Die Figurenzuordnung anhand des Aufgabentyps ist eine Heuristik.

AnantaTrio.exe --test-hub sendet ein synthetisches OCR-Bild und eine kurze Testfrage an das konfigurierte Modell. Exitcode 0 bedeutet Erfolg. --smoke zeigt die Figuren für etwa zwei Sekunden, wenn noch keine Instanz läuft.

AnantaTrio.exe --test-live prüft die lokale Bildklassifikation mit Inkling 2 Mini für alle drei Figuren mit einem künstlichen Ausschnitt ohne Desktopaufnahme.

AnantaTrio.exe --test-picture prüft mit einem erzeugten Fehlerdialog die Rückfrage und die Fortsetzung mit einem Entwurf gegen den konfigurierten Hub. Der Test benötigt OCR, Vision Decision und das Chatmodell. Er nimmt keine Bildschirmdaten auf.

## Optionaler Vulkan-Dienst für Windows mit Ubuntu unter WSL

Der mitgelieferte Starter ist für das lokale Trio-Profil ausgelegt. Er verwendet den authentifizierten Endpunkt des Hubs auf 127.0.0.1:8096. Die Datei vision.env im privaten Trio-Profil muss LLAMA_API_KEY passend zum Hub enthalten. Die Datei windows-python enthält den absoluten WSL-Pfad zur Windows-python.exe. Installiere vision-start, picture_payload.py und vision_gpu.py mit Modus 700 im selben Profil. Sichere einen vorhandenen Starter vor dem Austausch.

Getestet wurde der llama.cpp-vision-decision-Fork inkling2 mit Stand 069490abb. Baue unter Windows im Developer Prompt mit Vulkan SDK per `cmake -G Ninja -S src -B build -DCMAKE_BUILD_TYPE=Release -DGGML_VULKAN=ON` und `cmake --build build --target llama-server` unter %LOCALAPPDATA%/AnantaTrio/vision-vk. Lege Qwen3-VL-2B-Instruct-Q8_0.gguf und mmproj-Qwen3-VL-2B-Instruct-Q8_0.gguf dort ab. Die genauen Namen der Dateien stehen in `model_files` in vision_gpu.py. Für [Qwen4 UD-IQ4_XS](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/85a51187d937d87d799be9a10fa30732ee31432c/UD-IQ4_XS) gehören beide GGUF-Teile und mmproj-F16.gguf in den Windows-Profilordner unter `Projekte/Lokale-KI-Windows/native/models/Qwen-4`. Für die optionale CPU-Variante im selben Developer Prompt `python desktop/windows/build_demand.py` ausführen. Es erstellt aus einer Kopie der Quellen den Runner unter `vision-vk/demand`. Für längere CPU-Läufe am lokalen Hub `VISION_DECISION_TIMEOUT_MS=150000` setzen. Das Skript setzt Vulkan0 voraus. Der Starter verwendet systemd im Benutzerkontext und beendet den Dienst nach 15 Minuten. Der nächste Aufruf startet ihn erneut. Die Windows-Prozesse sind über ein Jobobjekt an den Dienst gebunden.

## Sprache

Chat und Analyse bieten im Schnellfenster und im großen Fenster **Diktieren** und **Vorlesen**. Die Konfiguration jeder Schlange enthält einen Schalter für automatisches Vorlesen. Nach einer Änderung die Einstellungen speichern. Das Sprachfenster funktioniert unabhängig davon, ob Firefox geöffnet ist. Es verwendet das gemeinsame lokale [Sprachmodul und die dort beschriebenen Windows-Abhängigkeiten](../firefox/README.md#diktat-und-vorlesen-ab-03).

### Anantas lokale Stimme

Whisper erkennt Sprache. Für Anantas Antworten und zum Vorlesen startet Windows in WSL Ubuntu den Piper-Helfer unter `~/Projekte/Ananta/ananta/desktop/windows/trio_tts.py`. Er nutzt die Python-Umgebung `~/Daten/whisper-decision-data/tts-venv` mit piper-tts und das [deutsche Kerstin-Modell](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE/kerstin/medium) mit den Dateien `de_DE-kerstin-medium.onnx` und `de_DE-kerstin-medium.onnx.json` unter `~/KI-Modelle/Basismodelle/Audio/Piper-Stimmen`. Bei einem Fehler übernimmt die deutsche Windows-Stimme Katja, sofern installiert. Infinity und Luna behalten ihre Windows-Stimmen.

Für die erste gesprochene Antwort in Meet wird eine eigene ausgehende WebRTC-Spur eingerichtet, wenn die Mikrofonspur schon für den Empfang verhandelt wurde. Nach dem Update den Raum neu laden und „Mit Ananta sprechen“ aktivieren.
