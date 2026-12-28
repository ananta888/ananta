using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using D = System.Drawing;
using F = System.Windows.Forms;

partial class Trio
{
    [DllImport("user32.dll")]
    static extern bool SetWindowDisplayAffinity(IntPtr hwnd, uint affinity);
    static void StopJev()
    {
        foreach (var p in pets) p.StopJevLive();
    }
    static bool ExcludePets(bool on)
    {
        bool ok = true;
        foreach (var p in pets)
        {
            var handle = new WindowInteropHelper(p.win).EnsureHandle();
            if (!SetWindowDisplayAffinity(handle, on ? 0x11u : 0u)) ok = false;
        }
        return ok;
    }

    // Samples sit on a desktop-aligned grid. Moving the crop does not move
    // the comparison points in the overlapping part of the two rectangles.
    sealed class JevFrame
    {
        public D.Rectangle area;
        int stride;
        byte[] rgb;
        const int pitch = 4;
        public JevFrame(D.Bitmap bmp, D.Rectangle bounds)
        {
            area = bounds;
            var data = bmp.LockBits(new D.Rectangle(D.Point.Empty, bmp.Size),
                D.Imaging.ImageLockMode.ReadOnly, D.Imaging.PixelFormat.Format24bppRgb);
            try
            {
                stride = ((bmp.Width + pitch - 1) / pitch) * 3;
                rgb = new byte[stride * ((bmp.Height + pitch - 1) / pitch)];
                var row = new byte[data.Stride];
                for (int j = (-area.Y) & (pitch-1); j < bmp.Height; j += pitch)
                {
                    Marshal.Copy(IntPtr.Add(data.Scan0, j * data.Stride), row, 0, row.Length);
                    for (int i = (-area.X) & (pitch-1); i < bmp.Width; i += pitch)
                    {
                        int k = j/pitch*stride + i/pitch*3;
                        rgb[k] = row[i*3]; rgb[k+1] = row[i*3+1]; rgb[k+2] = row[i*3+2];
                    }
                }
            }
            finally { bmp.UnlockBits(data); }
        }
        public bool Changed(JevFrame prev)
        {
            if (prev == null) return true;
            var both = D.Rectangle.Intersect(area, prev.area);
            if (both.Width < area.Width / 3 || both.Height < area.Height / 3) return true;
            int samples = 0, changed = 0;
            for (int j = (both.Top + pitch - 1) & -pitch; j < both.Bottom; j += pitch)
                for (int i = (both.Left + pitch - 1) & -pitch; i < both.Right; i += pitch)
                {
                    int a = (j-area.Y)/pitch*stride + (i-area.X)/pitch*3;
                    int b = (j-prev.area.Y)/pitch*prev.stride + (i-prev.area.X)/pitch*3;
                    samples++;
                    if (Math.Abs(rgb[a]-prev.rgb[b]) + Math.Abs(rgb[a+1]-prev.rgb[b+1]) +
                        Math.Abs(rgb[a+2]-prev.rgb[b+2]) > 60) changed++;
                }
            return changed >= Math.Max(8, Math.Min(120, samples / 1000));
        }
    }

    partial class Pet
    {
        static readonly int[] intervals = { 1, 2, 3, 5, 10, 15, 30, 60 };
        static readonly int[] widths = { 640, 960, 1280, 1600, 0 };
        static readonly int[] heights = { 360, 540, 720, 1000, 0 };
        const decimal usdPerMillion = 0.042m;
        bool jevOn, jevBusy, jevMove;
        int jevEpoch, jevScope, jevSeconds, jevSkipped;
        long jevCalls, jevTokens, jevOutput, jevSessionTokens;
        DateTime jevDue, jevHintDue;
        string jevMessage = "Aus", previousHint;
        JevFrame jevLast;
        ComboBox jevArea, jevRate;
        CheckBox jevMotion;
        Button jevToggle;
        TextBlock jevInfo;
        string JevFile { get { return Config + ".jev-live"; } }
        public bool JevRunning { get { return jevOn; } }
        void JevPanel(StackPanel config)
        {
            config.Children.Add(Label("Jev Live · " + names[id] + " · TypeSafe Cloud"));
            jevArea = new ComboBox { Margin = new Thickness(4), ItemsSource = new[] {
                "Umgebung · 640 × 360", "Umgebung · 960 × 540", "Umgebung · 1280 × 720",
                "Maximale Umgebung · 1600 × 1000", "Ganzer Monitor der Schlange" }, SelectedIndex = 1 };
            config.Children.Add(jevArea);
            jevRate = new ComboBox { Margin = new Thickness(4), ItemsSource =
                Array.ConvertAll(intervals, n => "Änderungen prüfen · alle " + n + " s"), SelectedIndex = 3 };
            config.Children.Add(jevRate);
            jevMotion = new CheckBox { Content = "Jev darf diese Schlange bewegen", IsChecked = true, Margin = new Thickness(5) };
            config.Children.Add(jevMotion);
            try
            {
                var a = Json().Deserialize<long[]>(File.ReadAllText(JevFile));
                if (a.Length == 6 && a[0] >= 0 && a[0] < widths.Length && a[1] >= 0 && a[1] < intervals.Length)
                {
                    jevArea.SelectedIndex = (int)a[0]; jevRate.SelectedIndex = (int)a[1];
                    jevMotion.IsChecked = a[2] == 1;
                    jevCalls = a[3]; jevTokens = a[4]; jevOutput = a[5];
                }
            }
            catch { }
            var row = Row();
            jevToggle = Btn("Live starten", ToggleJev);
            row.Children.Add(jevToggle);
            row.Children.Add(Btn("Alle Live-Modi stoppen", StopJev));
            config.Children.Add(row);
            jevInfo = Label("");
            config.Children.Add(jevInfo);
            config.Children.Add(Label("Erstes Bild und Änderungen gehen kostenpflichtig an TypeSafe. Start gilt für diese Sitzung. Fenster schließen zum Beobachten. Keine Maus- oder Tastatureingaben."));
            ShowJev();
        }
        void SaveJev()
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(JevFile));
                File.WriteAllText(JevFile, Json().Serialize(new long[] { jevArea.SelectedIndex,
                    jevRate.SelectedIndex, jevMotion.IsChecked == true ? 1 : 0, jevCalls, jevTokens, jevOutput }));
            }
            catch { jevMessage = "Kostenstand nur im Speicher"; }
        }
        void ShowJev()
        {
            if (jevInfo == null) return;
            jevArea.IsEnabled = jevRate.IsEnabled = jevMotion.IsEnabled = !jevOn;
            jevToggle.IsEnabled = jevOn || !jevBusy;
            jevToggle.Content = jevOn ? "Live stoppen" : "Live starten";
            jevInfo.Text = (jevOn ? "Aktiv · bei offenem Fenster pausiert · " : "") + jevMessage + "\n" +
                jevCalls + " Live-Antworten · " + jevTokens + " Eingabe- und " + jevOutput + " Ausgabetokens" +
                "\n≈ " + (jevTokens * usdPerMillion / 1000000m).ToString("F6") + " USD gesamt · " +
                jevSkipped + " Bilder übersprungen" +
                "\nSeit Live-Start ≈ " + (jevSessionTokens * usdPerMillion / 1000000m).ToString("F6") + " USD";
        }
        public void ToggleJev()
        {
            if (jevOn) { StopJevLive(); return; }
            if (jevBusy) return;
            if (exploring) { jevMessage = "Zuerst gemeinsame Erkundung beenden"; ShowJev(); return; }
            if (!ExcludePets(true))
            {
                if (!pets.Exists(p => p.jevOn)) ExcludePets(false);
                jevMessage = "Kein Start · Schlangen nicht ausblendbar"; ShowJev(); return;
            }
            jevEpoch++; jevOn = true; jevSkipped = 0; jevSessionTokens = 0;
            if (following != this) { tx = x; ty = y; }
            jevScope = jevArea.SelectedIndex; jevSeconds = intervals[jevRate.SelectedIndex];
            jevMove = jevMotion.IsChecked == true;
            jevDue = jevHintDue = DateTime.MinValue;
            previousHint = null;
            jevMessage = "bereit";
            SaveJev(); ShowJev(); RefreshJevTray();
        }
        public void StopJevLive()
        {
            if (!jevOn) return;
            jevEpoch++; jevOn = false; jevLast = null;
            if (jevMove && following != this) { tx = x; ty = y; }
            if (!pets.Exists(p => p.jevOn)) ExcludePets(false);
            jevMessage = jevBusy ? "Aus · letzte Anfrage läuft aus" : "Aus";
            ShowJev(); RefreshJevTray();
        }
        static void RefreshJevTray()
        {
            if (tray == null) return;
            string active = "";
            foreach (var pet in pets) if (pet.jevOn) active += " " + names[pet.id];
            tray.Text = active == "" ? "Ananta · Desktop-Trio" : "Jev Live ·" + active;
        }
        static D.Rectangle JevBounds(D.Rectangle screen, D.Point center, int scope)
        {
            if (widths[scope] == 0) return screen;
            int w = Math.Min(widths[scope], screen.Width), h = Math.Min(heights[scope], screen.Height);
            return new D.Rectangle(Math.Max(screen.Left, Math.Min(screen.Right-w, center.X-w/2)),
                Math.Max(screen.Top, Math.Min(screen.Bottom-h, center.Y-h/2)), w, h);
        }
        static string EncodeJev(D.Bitmap source)
        {
            double ratio = Math.Min(1, 1280.0 / Math.Max(source.Width, source.Height));
            using (var small = new D.Bitmap(source, Math.Max(1, (int)(ratio*source.Width)),
                                                       Math.Max(1, (int)(ratio*source.Height))))
            using (var stream = new MemoryStream())
            {
                small.Save(stream, D.Imaging.ImageFormat.Png);
                return "data:image/png;base64," + Convert.ToBase64String(stream.ToArray());
            }
        }
        bool CanJev(int ticket)
        {
            return jevOn && ticket == jevEpoch && !closing && !hidden && !reading && !Selecting &&
                   !exploring && win.IsVisible && !drag && !menuOpen && pointing == null &&
                   !pets.Exists(p => p.DeskVisible || p.Compact || p.working || p.menuOpen);
        }
        void JevAdvice(string kind, Dictionary<string, object> info, D.Rectangle area, D.Rectangle work)
        {
            string hint = Convert.ToString(info["help"]);
            string tip = hint == "error" ? "Fehlermeldung · zur Diagnose Ausschnitt senden" :
                         hint == "dialog" ? "Dialog · Auswahl und Folgen vor dem Bestätigen prüfen" :
                         hint == "review" ? "Code · Ausschnitt für ein Review markieren" :
                         hint == "read" ? "Text oder Tabelle · Ausschnitt zum Zusammenfassen senden" : "";
            jevMessage = DateTime.Now.ToString("HH:mm:ss") + " · " + Describe(kind) + " · " +
                         Convert.ToDouble(info["confidence"]).ToString("P0") + (tip == "" ? "" : "\n" + tip);
            if (tip != "" && hint != previousHint && !quiet && DateTime.UtcNow >= jevHintDue && tray != null)
            {
                jevHintDue = DateTime.UtcNow.AddSeconds(60);
                tray.ShowBalloonTip(3000, names[id] + " · Jev", tip, F.ToolTipIcon.Info);
                React(hint == "error" ? "failed" : "review");
            }
            previousHint = hint;
            string space = Convert.ToString(info["space"]);
            if (!jevMove || space == "stay" || following != null || pinned || locked || win.IsMouseOver ||
                (F.Control.ModifierKeys & F.Keys.Control) != 0 || !area.Contains((int)x+size/2, (int)y+size/2))
                return;
            var bounds = D.Rectangle.Intersect(area, work);
            if (bounds.Width < size+24 || bounds.Height < size+24) return;
            int u = space.EndsWith("left") ? bounds.Left+12 : bounds.Right-size-12;
            int v = space.StartsWith("top") ? bounds.Top+12 : bounds.Bottom-size-12;
            var dest = new D.Rectangle(u, v, size, size);
            dest.Inflate(15, 15);
            if (dest.Contains(F.Cursor.Position) || pets.Exists(p => p != this &&
                dest.IntersectsWith(new D.Rectangle((int)p.tx, (int)p.ty, p.size, p.size)))) return;
            tx = u; ty = v;
        }
        async void CheckJev(F.Screen screen)
        {
            int ticket = jevEpoch;
            if (!jevOn || jevBusy || DateTime.UtcNow < jevDue || !CanJev(ticket)) return;
            jevBusy = true;
            jevDue = DateTime.UtcNow.AddSeconds(jevSeconds);
            var view = JevBounds(screen.Bounds, new D.Point((int)x+size/2, (int)y+size/2), jevScope);
            var last = jevLast;
            JevFrame frame = null;
            try
            {
                var png = await Task.Run(() => {
                    using (var bmp = new D.Bitmap(view.Width, view.Height, D.Imaging.PixelFormat.Format24bppRgb))
                    {
                        using (var g = D.Graphics.FromImage(bmp))
                            g.CopyFromScreen(view.Location, D.Point.Empty, view.Size, D.CopyPixelOperation.SourceCopy);
                        frame = new JevFrame(bmp, view);
                        return frame.Changed(last) ? EncodeJev(bmp) : null;
                    }
                });
                if (!CanJev(ticket)) return;
                if (png == null)
                {
                    if (jevLast.area != view) jevLast = frame;
                    jevSkipped++;
                    return;
                }
                var info = new Dictionary<string, object>();
                string kind = await Task.Run(() => Call("vision", id, new { image = png, live_jev = true }, null, info));
                jevCalls++;
                long tokens = Convert.ToInt64(info["input_tokens"]);
                jevTokens += tokens;
                jevSessionTokens += tokens;
                jevOutput += Convert.ToInt64(info["output_tokens"]);
                SaveJev();
                if (ticket != jevEpoch) return;
                jevLast = frame;
                if (CanJev(ticket)) JevAdvice(kind, info, view, screen.WorkingArea);
                else jevMessage = "Pausiert · " + Describe(kind);
            }
            catch
            {
                if (ticket == jevEpoch)
                {
                    StopJevLive();
                    jevMessage = "Gestoppt · Aufnahme oder Jev fehlgeschlagen. Abrechnung ggf. unvollständig.";
                    if (tray != null) tray.ShowBalloonTip(4000, names[id], jevMessage, F.ToolTipIcon.Warning);
                }
            }
            finally
            {
                jevBusy = false;
                if (!jevOn && ticket != jevEpoch && jevMessage.StartsWith("Aus")) jevMessage = "Aus";
                if (!closing) ShowJev();
            }
        }
        public static void CheckJevFrames()
        {
            var monitor = new D.Rectangle(-1920, 0, 1920, 1080);
            var near = JevBounds(monitor, new D.Point(-1, 0), 3);
            if (!monitor.Contains(near) || near.Width != 1600 || JevBounds(monitor, D.Point.Empty, 4) != monitor)
                throw new Exception("Jev bounds");
            using (var bmp = new D.Bitmap(640, 360, D.Imaging.PixelFormat.Format24bppRgb))
            {
                var box = new D.Rectangle(-1203, 5, 640, 360);
                using (var g = D.Graphics.FromImage(bmp)) g.Clear(D.Color.White);
                var a = new JevFrame(bmp, box);
                if (!a.Changed(null) || new JevFrame(bmp, box).Changed(a)) throw new Exception("Jev identical");
                box.Offset(90, 23);
                if (new JevFrame(bmp, box).Changed(a)) throw new Exception("Jev movement");
                using (var g = D.Graphics.FromImage(bmp)) g.FillRectangle(D.Brushes.Black, 20, 20, 120, 42);
                if (!new JevFrame(bmp, box).Changed(a)) throw new Exception("Jev change");
                var pattern = new JevFrame(bmp, box);
                box.Offset(9, -7);
                using (var g = D.Graphics.FromImage(bmp))
                {
                    g.Clear(D.Color.White);
                    g.FillRectangle(D.Brushes.Black, 11, 27, 120, 42);
                }
                if (new JevFrame(bmp, box).Changed(pattern)) throw new Exception("Jev shifted pattern");
            }
        }
    }
}
