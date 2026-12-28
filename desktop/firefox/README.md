# Ananta Trio für Firefox und das Handy

## TypeSafe Jev für manuelle Bildentscheidungen

Unter Windows ist **TypeSafe Jev** für die Klassifikation eines manuell ausgewählten Bildes voreingestellt. Der Hub überträgt den Ausschnitt ohne Chatverlauf oder OCR-Text an die kostenpflichtige TypeSafe-API. Das Ergebnis enthält Bildtyp und Konfidenz und erlaubt keine Steueraktion. Freie Bildantworten und automatische Bildentscheidungen der Erkundung bleiben lokal. Für rein lokale Bildentscheidungen Jev in der jeweiligen Oberfläche pro Schlange ausschalten. Der Jev-Schalter wird unabhängig von der Kopplung gespeichert.

Ab Version 0.10 unter Windows den aktuellen Native Host, die WSL-Brücke und den [Hub](../windows/README.md) verwenden. Bild freigeben, Ausschnitt wählen und **OCR + Jev** drücken. Das Firefox-Profil verwaltet den Schalter unter **TypeSafe Jev · Cloud**. Bei abgeschaltetem „Vision beim Lesen“ bleibt nur OCR.

Im Repository-Stamm erstellt `python3 desktop/firefox/package.py /pfad/zur/ausgabe` ein Paket mit den vorhandenen Animationen, der Erweiterung und den Python-Modulen für die lokale Anbindung. Als Ziel ein separates Verzeichnis außerhalb des Checkouts wählen.

## Nanbeige ab 0.9

Unter **Einstellungen → Bildmodell** kannst du je Figur **Nanbeige 4.3 3B · Q8 + F32 (Vorschau)** auswählen. Die Auswahl für manuelle Bilder wird bei gekoppelten Figuren mit Windows geteilt. Die laufende Erkundung hat am Desktop eine eigene Auswahl. Aktualisiere die Erweiterung, den Native Host, die Windows-App, die WSL-Brücke und den Hub zusammen. [Installation der beiden Modelldateien](../windows/README.md#nanbeige-43-3b-vision).

## Basalt ab 0.6

**Qwen4 35B · Basalt (RTX)** verwendet unter Windows eine [betreute Dockweave-Sitzung](../windows/README.md#qwen4-über-basalt-experimentell). Die Auswahl ist pro Figur gespeichert. Ohne Sitzung bleibt die Bildklassifikation aus. Das Aktivieren von Vision beim Lesen ändert keine Bildschirmfreigabe.

## Lokaler Bildchat ab 0.7

Gib der Figur den Bildschirm frei, wähle den Ausschnitt und drücke **Senden**. Eine Frage ist optional. Solange die Vorschau sichtbar bleibt, erhält das lokale Bildmodell den Ausschnitt bei jeder Rückfrage erneut. Die vorherige Analyse ist optional. Wenn der lokale Bildchat ausfällt, bleibt das Bild angehängt. Nach dem Entfernen können Beschreibungen im Textverlauf an das konfigurierte Textmodell gehen. Aktualisiere auch den Native Host, die WSL-Brücke und den Hub.

## Bildmodelle ab 0.5

Unter **Einstellungen → Bildmodell** pro Figur Qwen3-VL, Inkling 2 Mini oder Qwen4 35B A3B auswählen und **Vision beim Lesen** aktivieren. Bei einer gekoppelten Figur gilt die Auswahl auch für die Windows-App ab dieser Version. Ab 0.7 nutzt auch der Bildchat diese Einstellung. [Speicherbedarf und lokale Installation](../windows/README.md#arbeitsspeicher-für-vision-decision-mit-llamacpp) beschreibt das Windows-Profil. macOS verwendet weiterhin das Modell des dortigen Hubs.

## Gemeinsame Profile ab 0.4

Windows-App starten und die neue Python-Brücke über `install.py` einrichten. Im selben Windows-Konto koppelt sich das geöffnete Firefox-Panel standardmäßig mit allen drei Figuren. Das gilt auch für weitere Firefox-Profile dieses Windows-Kontos mit derselben Erweiterung. Die Verbindung läuft über eine lokale Named Pipe. Sie verwendet keinen Netzwerkport. Ein Ananta-Login auf einem anderen Gerät stellt keine Verbindung her.

- Oben das Bild der Figur auswählen. Unter den Freigaben steht der Verbindungsstatus. Über **Luna trennen** oder **Alle trennen** lassen sich die Profile separat verwenden und wieder koppeln.
- Gekoppelt gelten die 14 gespeicherten Desktop-Einstellungen. Änderungen in Firefox werden sofort gespeichert. Das sichtbare Panel fragt etwa alle zwei Sekunden nach Änderungen. Bei ungespeicherten Änderungen desselben Felds zuerst am Desktop speichern. Sichtfeld und Erkundungsmodell betreffen die Windows-App. Die gemeinsame Erkundung muss dort separat freigegeben werden.
- Firefox erhält die letzten acht sichtbaren Chatnachrichten je gekoppelter Figur. Das umfasst auch Text in Antworten zu einem Bild. Entwürfe, Bilddateien und Zugriffsrechte werden nicht übertragen. Das getrennte Firefox-Profil behält seine eigenen Einstellungen und während der Panel-Sitzung seinen eigenen Verlauf. Beim erneuten Koppeln gilt wieder der Desktop-Verlauf. Die Verläufe werden nicht zusammengeführt.
- Bei einer Aktualisierung die Erweiterung neu laden und die geöffneten Webseiten aktualisieren. In macOS läuft das Panel eigenständig.

## Firefox

In Firefox ab 140 unter `about:debugging#/runtime/this-firefox` über **Temporäres Add-on laden** die Datei extension/manifest.json wählen. Alternativ AnantaTrio.xpi als ZIP mit der Endung .zip laden. Eine alte temporäre Version vorher entfernen. Firefox entfernt temporäre Erweiterungen beim Neustart. Für die dauerhafte Installation ist eine [Mozilla-Signatur](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/) erforderlich.

Auf einer normalen HTTP- oder HTTPS-Seite das Ananta-Symbol anklicken. Die Figuren lassen sich ziehen. Rechtsklick öffnet das Menü der Figur. Strg + Rechtsklick führt direkt zur Konfiguration. Strg + Mausrad passt die Größe an. Für die magische Auswahl wertet Firefox die sichtbare Geometrie der Webseite aus. Umschalt beim Ziehen behält den eigenen Rahmen. Reine Textanfragen verwenden den konfigurierten Hub. Er kann externe Anbieter einsetzen. Prüfe den Text vor dem Senden.

Die Seitenleiste verwaltet die Rechte der Firefox-Sitzung. Alt + Umschalt + 1, 2 oder 3 schaltet Luna, Ananta oder Infinity um. Alt + Umschalt + Y schaltet alle. Unter Windows ist bei erfolgreicher Registrierung auch Strg + Alt + Y systemweit verfügbar. Bei aktiven Rechten sperrt der gemeinsame Schalter alle. Wenn alle gesperrt sind, gibt er alle frei. Ab 0.8 führt **Ausschnitt** bei fehlender Freigabe direkt zum Knopf **Bild** unter dem gewählten Avatar. **Bild dauerhaft erlauben** merkt die Freigabe nur für diese Figur im lokalen Firefox-Profil. Entferne den Haken für den Wechsel zur Sitzung. **Bild** ausschalten, die Figur sperren oder **Alle sperren** widerruft auch die gespeicherte Freigabe. Maus und Tastatur verfallen beim Schließen des letzten Panels. Das Entfernen des Add-ons kann die lokalen Einstellungen löschen. Das eigenständige Windows-Trio und die Handykopplung haben getrennte Freigaben.

## Lokale Anbindung

Eine eigene Python-3.12-Umgebung mit Tk und Pillow anlegen und mit ihrem Interpreter im Ausgabeverzeichnis `python install.py` ausführen. Die Registrierung erfolgt pro Benutzer und erlaubt ausschließlich die Erweiterung trio@ananta.local. Unter Windows ist das eingerichtete Ubuntu-Profil aus [der Desktop-Anleitung](../windows/README.md) erforderlich. Auf macOS zusätzlich pyobjc-framework-Quartz installieren, den lokalen Hub auf 127.0.0.1:5000 bereitstellen und das private Token mit Modus 600 in ~/.local/state/ananta/trio/user-token hinterlegen. Bildschirmaufnahme und Bedienungshilfen werden vom Betriebssystem kontrolliert. Der macOS-Adapter ist experimentell.

## Windows und Android

Für die optionale Handykopplung in der Python-Umgebung zusätzlich Flask 3.1, Waitress 3 und qrcode 8 installieren. Im Ausgabeverzeichnis `pythonw mobile_host.py` starten. Die vollständige Ausgabe einschließlich mobile/ muss zusammenbleiben.

1. Laptop und genau ein Android-Gerät müssen im gleichen privaten Tailscale-Netz online sein. Am Laptop **Handy koppeln** wählen. Der Controller startet [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) im Vordergrund auf Port 9486. Die lokale Anwendung lauscht nur auf einer zufälligen Loopback-Adresse unter 127.0.0.1. Die HTTP-Verbindung verwendet die Verschlüsselung des Tailscale-Tunnels. Kein Funnel, keine Router-Portfreigabe. Bei direktem Betrieb hinter anderen Proxys gelten die Vertrauensannahmen für die Weiterleitungsheader nicht.
2. Den QR-Code innerhalb von fünf Minuten mit dem eigenen Handy scannen. Der einmalige Code wird im URL-Fragment transportiert und beim Öffnen entfernt. Der Sitzungsschlüssel bleibt im Tab-Speicher. Den Code nicht weitergeben. Bei Verbindungsverlust denselben Tab erneut aufrufen.
3. Am Laptop die gewünschten Rechte je Schlange aktivieren. Am Handy eine Schlange wählen und die Vorschau starten. Das Bild geht an den gekoppelten Browser. Der Chat erhält nur die manuell eingegebenen Nachrichten. Ein Klick erfordert eine Zielmarkierung und die Taste **Markierung anklicken**. **Tippen** schreibt druckbaren Text ins aktive Fenster. Keine Passwörter eingeben.
4. Zum Beenden **Trennen** oder am Laptop **Verbindung beenden und sperren** wählen. Nach spätestens acht Stunden verfällt die Sitzung. Der Laptop muss für die Bedienung wach und entsperrt bleiben. Es gibt keinen Zugriff auf den Sperrbildschirm.

Die mobile Kopplung wurde mit simuliertem Proxy, Testbild und simulierten Eingaben überprüft. Für den Einsatz auf echter Hardware müssen die lokale Tailscale-Konfiguration und die Weiterleitungsheader passen.

## Diktat und Vorlesen ab 0.3

**Diktieren** öffnet unter Windows das gemeinsame Sprachfenster für Firefox und das Desktop-Trio. Auf den Aufnahmehinweis warten und sprechen. **Übernehmen** oder 45 Sekunden Aufnahme starten die lokale Erkennung. Esc verwirft die Aufnahme. Der Text landet als Entwurf im Eingabefeld. Erst Senden oder Analysieren übergibt den Text an den konfigurierten Hub. **Vorlesen** nutzt die letzte Antwort. Automatisches Vorlesen lässt sich pro Schlange einschalten. Ananta spricht mit Katja, Luna mit Hedda und Infinity mit Stefan. Fehlt eine Stimme, verwendet die App die erste installierte deutsche Windows-Stimme.

Die Windows-Brücke benötigt Tk, sounddevice, winrt-Windows.Media.SpeechSynthesis, winrt-Windows.Storage.Streams, winrt-Windows.Foundation und winrt-Windows.Foundation.Collections. Die Umgebung für WPF liegt unter %LOCALAPPDATA%/AnantaTrio/firefox/venv. Das installierte voice.py erwartet die bestehende faster-whisper-Umgebung unter ~/Projekte/Lokale-KI-Windows/.venv und das lokale Modell models/whisper-large-v3-turbo im selben Projekt. Es arbeitet offline mit CPU und INT8. Die App speichert keine Sprachdateien. Die macOS-Sprachanbindung ist noch offen.

Im gekoppelten Mobilbrowser öffnet **Diktieren** die Aufnahme oder Dateiauswahl des Handys. Wähle eine Aufnahme bis 45 Sekunden und höchstens 10 MB in einem vom Browser unterstützten Audioformat. Der Browser schickt das auf 16 kHz umgerechnete Audiosignal an den gekoppelten Laptop. **Vorlesen** überträgt die dort synthetisierte Antwort zur Wiedergabe zurück. Die Aufnahme-App auf dem Handy kann eine eigene Kopie speichern.
