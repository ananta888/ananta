using System;
using System.IO;
using System.Windows.Media.Imaging;
using System.Collections.Generic;
using System.Diagnostics;
using F = System.Windows.Forms;
using D = System.Drawing;

partial class Trio
{
    static readonly string diagnosticsRoot = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AnantaTrio", "Diagnose");
    static readonly string diagnosticsFlag = Path.Combine(Path.GetDirectoryName(diagnosticsRoot), "diagnose.enabled");
    static bool DiagnosticsEnabled
    {
        get {
            return File.Exists(diagnosticsFlag);
        }
    }
    static void OpenDiagnostics()
    {
        try
        {
            Directory.CreateDirectory(diagnosticsRoot);
            Process.Start("explorer.exe", "\"" + diagnosticsRoot + "\"");
        }
        catch
        {
            F.MessageBox.Show("Ordner nicht verfügbar: " + diagnosticsRoot);
        }
    }
    static void DiagnosticsMenu(F.ContextMenu menu)
    {
        var toggle = new F.MenuItem("Gesendete Bilder lokal speichern") { Checked = DiagnosticsEnabled };
        toggle.Click += (s, e) =>
        {
            try
            {
                if (DiagnosticsEnabled)
                    File.Delete(diagnosticsFlag);
                else
                {
                    Directory.CreateDirectory(diagnosticsRoot);
                    File.WriteAllText(diagnosticsFlag, "enabled");
                }
            }
            catch
            {
                F.MessageBox.Show("Die Diagnoseeinstellung konnte nicht geändert werden.");
            }
            toggle.Checked = DiagnosticsEnabled;
        };
        menu.MenuItems.Add(toggle);
        Add(menu, "Diagnoseordner öffnen", OpenDiagnostics);
    }

    sealed class CaptureReport
    {
        public readonly Dictionary<string, object> Ocr = new Dictionary<string, object>();
        string folder;
        public bool Failed;
        public static CaptureReport Begin(int id, string image, bool screen, D.Bitmap bitmap, BitmapSource clipboard,
                                          string testRoot = null)
        {
            if (testRoot == null && !DiagnosticsEnabled)
                return null;
            var report = new CaptureReport();
            try
            {
                var root = testRoot ?? diagnosticsRoot;
                var stamp =
                    DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss-fff", System.Globalization.CultureInfo.InvariantCulture);
                report.folder =
                    Path.Combine(root, stamp + "_" + names[id] + "_" + Guid.NewGuid().ToString("N").Substring(0, 8));
                Directory.CreateDirectory(report.folder);
                var original = Path.Combine(report.folder, "Original.png");
                if (screen && bitmap != null)
                    bitmap.Save(original, D.Imaging.ImageFormat.Png);
                else if (!screen && clipboard != null)
                {
                    var encoder = new PngBitmapEncoder();
                    encoder.Frames.Add(BitmapFrame.Create(clipboard));
                    using (var output = File.Create(original)) encoder.Save(output);
                }
                else
                    throw new InvalidOperationException();
                File.WriteAllBytes(Path.Combine(report.folder, "Verarbeitung.png"),
                                   Convert.FromBase64String(image.Substring(image.IndexOf(',') + 1)));
            }
            catch
            {
                report.Failed = true;
            }
            return report;
        }
        public void Complete(string language, string text, string surface, bool failed, bool screen)
        {
            if (Failed)
                return;
            try
            {
                var result = new { time = DateTimeOffset.Now.ToString("o"),
                                   source = screen ? "screen" : "clipboard",
                                   language = language,
                                   vision = surface,
                                   ocrFailed = failed,
                                   ocrText = text,
                                   details = Ocr };
                File.WriteAllText(Path.Combine(folder, "Ergebnis.json"), Json().Serialize(result));
            }
            catch
            {
                Failed = true;
            }
        }
    }
}
