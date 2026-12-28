using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;

partial class Trio
{
    static bool voiceBusy;
    static readonly string[] speakerNames = { "Stefan", "Kerstin", "Hedda" };

    static string VoiceCommand(int pet, bool record, string message)
    {
        var root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AnantaTrio",
                                "firefox");
        var python = Path.Combine(root, "venv", "Scripts", "python.exe");
        var script = Path.Combine(root, "voice.py");
        var info = new ProcessStartInfo(python, "-I \"" + script + "\"") {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true
        };
        using (var proc = Process.Start(info))
        {
            var bytes = Encoding.UTF8.GetBytes(Json().Serialize(
                new { role = names[pet].ToLowerInvariant(), op = record ? "record" : "speak", text = message }));
            proc.StandardInput.BaseStream.Write(bytes, 0, bytes.Length);
            proc.StandardInput.Close();
            var output = proc.StandardOutput.ReadToEndAsync();
            if (!proc.WaitForExit(300000))
            {
                proc.Kill();
                throw new IOException();
            }
            var result = Json().Deserialize<Dictionary<string, string>>(output.Result);
            if (result == null || result.ContainsKey("error"))
                throw new InvalidDataException(result == null ? "Sprachdienst prüfen." : result["error"]);
            return result["value"];
        }
    }

    partial class Pet
    {
        string lastReply = "";
        bool autoSpeak;
        CheckBox speakChoice;
        StackPanel VoiceRow(bool analysis)
        {
            var row = Row();
            row.Children.Add(
                Chip("Diktieren", () => Speak(true, analysis), "Whisper auf Deutsch · maximal 45 Sekunden"));
            row.Children.Add(Chip("Vorlesen", () => Speak(false, analysis), "Letzte Antwort · " + speakerNames[id]));
            if (!analysis) row.Children.Add(MicButton());
            return row;
        }
        void VoiceSettings(StackPanel panel)
        {
            panel.Children.Add(Label("Sprache · Whisper Large v3 Turbo · Deutsch"));
            speakChoice = new CheckBox { Content = "Antworten automatisch vorlesen · " + speakerNames[id],
                                         IsChecked = autoSpeak, Margin = new Thickness(5) };
            panel.Children.Add(speakChoice);
        }
        async void Speak(bool record, bool analyze)
        {
            if (voiceBusy)
            {
                note.Text = "Es läuft bereits eine Sprachaktion.";
                return;
            }
            var target = analyze ? source : draft;
            string message = record ? "" : Limit(analyze ? answer.Text : lastReply, 4000);
            if (!record && String.IsNullOrWhiteSpace(message))
            {
                note.Text = "Noch keine Antwort vorhanden.";
                return;
            }
            if (record && working)
            {
                note.Text = "Bitte die Antwort abwarten.";
                return;
            }
            voiceBusy = true;
            note.Text =
                record ? "Whisper · im Sprachfenster übernehmen oder abbrechen" : "Wiedergabe · " + speakerNames[id];
            try
            {
                string text = await Task.Run(() => VoiceCommand(id, record, message));
                if (record && !String.IsNullOrWhiteSpace(text))
                {
                    string merged = target.Text.TrimEnd();
                    merged += (merged.Length == 0 ? "" : " ") + text;
                    target.Text = Limit(merged, 4000);
                    target.CaretIndex = target.Text.Length;
                    note.Text = merged.Length > 4000 ? "Diktat auf 4000 Zeichen gekürzt." : "Diktat prüfen und senden.";
                }
                else
                    note.Text = "Bereit";
            }
            catch (InvalidDataException ex)
            {
                note.Text = ex.Message;
            }
            catch
            {
                note.Text = "Lokale Sprachinstallation prüfen.";
            }
            finally
            {
                voiceBusy = false;
            }
        }
        void ReadReply(bool analysis)
        {
            if (autoSpeak && !voiceBusy && (Compact || DeskVisible))
                Speak(false, analysis);
        }
    }
}
