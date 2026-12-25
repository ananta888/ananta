# Ananta-Trio

Das Trio ist ein Standardteam für Entscheidungen, die nachvollziehbare Belege brauchen. Der Hub behält die Kontrolle über Zuweisungen und Rechte.

| Rolle | Auftrag | Übergabe |
| --- | --- | --- |
| ![Infinity](../frontend-angular/src/assets/ananta-trio/Infinity.webp) **Infinity · Entdeckerin** | Untersucht die freigegebenen Quellen, vergleicht zwei Lösungswege und beschreibt einen Test. | Quellenmatrix und offene Fragen |
| ![Ananta](../frontend-angular/src/assets/ananta-trio/Ananta.webp) **Ananta · Koordinatorin** | Ordnet Abhängigkeiten, benennt die nötigen Rechte und formuliert Abnahmekriterien. | Arbeitsplan und Entscheidungsvorlage |
| ![Luna](../frontend-angular/src/assets/ananta-trio/Luna.webp) **Luna · Prüferin** | Prüft Belege und Randfälle unabhängig von den beiden anderen Rollen. | Prüfentscheidung und Lückenbericht |

## Team einrichten

1. Im aktualisierten Hub unter **Teams → Blueprints** den Eintrag **Ananta-Trio** auswählen und ein Team daraus anlegen.
2. Die Rollen mit passenden Agenten besetzen. Für Luna eine von Infinity und Ananta unabhängige Identität verwenden.
3. Eine Entscheidungsfrage und die erlaubten Quellen angeben. Bei fehlenden Belegen blockiert die Prüfung. Produktionsfreigaben und Schreibrechte bleiben außerhalb des Auftrags.

Ein möglicher erster Auftrag ist die Frage, wann ein lokales Modell bei einem Ausfall übernehmen kann. Infinity vergleicht Messdaten, Ananta formuliert Grenzwerte und Luna prüft den Fall einer verspäteten Antwort des ersten Modells.

Die Rollen sind im Vorlagenkatalog hinterlegt. Bei reduzierter Bewegung zeigt die Oberfläche ruhende Porträts. Die Teamvorlage setzt keine ChatGPT-Pets-Installation voraus.

## Modellzuordnung im Worker

Die Zuordnung gilt für zugelassene Worker-Aufträge mit passender Workflow-Version, Organisation, Team, Rollenplatz, Vorlage und Dispatch-Lease. Das Anlegen eines Teams allein startet keine Modellaufrufe.

| Schritt | Anbieter | Modell im Worker | Denkaufwand |
| --- | --- | --- | --- |
| Infinity | DeepSeek | `deepseek-flash` | Standard |
| Ananta | Codex | `gpt-6.3-astra` | niedrig |
| Luna | Codex | `gpt-6.3-astra` | hoch |

Die Modellnamen sind Konfigurationsvorgaben. Der Worker braucht Zugriff auf diese Modelle und eine Anmeldung bei ChatGPT für Codex beziehungsweise einen lokal bereitgestellten DeepSeek-Schlüssel. Die Anbieter erhalten den jeweiligen Prompt. Dabei können Kosten entstehen. Keine Zugangsdaten ins Repository oder in einen Auftrag schreiben.

Bei einer gesperrten externen Verwendung oder einem Widerspruch zwischen Auftrag und Rolle verweigert der Worker die Zuordnung. Fehlt der Anbieter, meldet der Worker einen Fehler. Die Tests in `tests/team/test_trio_model_routing.py` verwenden lokale Testdoubles und prüfen keine Live-Verfügbarkeit.

## Windows 11

Das [Desktop-Trio](../desktop/windows/README.md) verbindet jedes WPF-Fenster mit dem jeweiligen Rollenprofil.
Die POST-Routen /api/chat/trio/{infinity,ananta,luna} und deren Unterpfad /ocr erfordern eine Benutzeranmeldung.
Der Hub kann für den Chat über ANANTA_TRIO_CHAT_MODEL ein eigenes Modell wählen.
Der optionale Vision-Decision-Task screen-region-v1 klassifiziert einen Ausschnitt. Die Modellantwort erteilt keine Berechtigung.
