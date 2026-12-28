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
        ComboBox jevArea, jevRate, liveProvider;
        static readonly string[] liveKeys = { "jev", "qwen", "inkling", "qwen4", "nanbeige" };
        static readonly string[] liveNames = { "Jev", "Qwen3-VL", "Inkling 2", "Qwen4", "Nanbeige" };
        int providerIndex, localReplies;
        bool LiveLocal { get { return providerIndex != 0; } }
        bool LivePaused { get { return pets.Exists(p => p.DeskVisible || p.Compact || p.InBrain || p.working || p.menuOpen); } }
        bool meterPaused;
        CheckBox jevMotion;
        Button jevToggle;
        TextBlock jevInfo;
        string JevFile { get { return Config + ".jev-live"; } }
        string jevSpace = "stay";
        D.Rectangle jevView;
        int jevAdviceMode = -1;
        int JevMode { get { return following == this && (mode == 0 || mode == 4) ? 1 : mode; } }
        bool Guided { get { return jevOn && jevMove && JevMode != 4 && JevMode == jevAdviceMode; } }
        static string Quadrant(D.Rectangle view, D.Point pt)
        {
            if (!view.Contains(pt)) return "unknown";
            return (pt.Y < view.Y + view.Height/2 ? "top_" : "bottom_") +
                   (pt.X < view.X + view.Width/2 ? "left" : "right");
        }
        static string Price(long tokens)
        {
            return (tokens * usdPerMillion / 1000000m).ToString("F6");
        }

        // Separate click-through window. Never include the meter in change detection or uploads.
        Window meter;
        TextBlock meterTitle, meterAmount;
        int meterMode = -1;
        bool OpenMeter()
        {
            var stack = new StackPanel();
            meterTitle = new TextBlock { Foreground = Ink(147, 238, 198), FontSize = 11, FontWeight = FontWeights.SemiBold };
            meterAmount = new TextBlock { Foreground = System.Windows.Media.Brushes.White, FontSize = 12 };
            stack.Children.Add(meterTitle);
            stack.Children.Add(meterAmount);
            meter = new Window {
                WindowStyle = WindowStyle.None, ResizeMode = ResizeMode.NoResize, ShowInTaskbar = false,
                ShowActivated = false, Topmost = true, AllowsTransparency = true,
                Background = System.Windows.Media.Brushes.Transparent, Width = 224, Height = 45,
                Content = new Border { CornerRadius = new CornerRadius(10), Background = Ink(10,55,49),
                    Padding = new Thickness(10,5,8,4), Child = stack, Opacity = .94 }
            };
            var handle = new WindowInteropHelper(meter).EnsureHandle();
            SetWindowLong(handle, -20, GetWindowLong(handle, -20) | 0x20 | 0x8000000);
            if (!SetWindowDisplayAffinity(handle, 0x11u))
            {
                CloseMeter();
                return false;
            }
            meterMode = -1;
            return true;
        }
        void CloseMeter()
        {
            if (meter != null) meter.Close();
            meter = null;
        }
        void MeterText()
        {
            if (meter == null) return;
            meterMode = JevMode;
            meterPaused = LivePaused;
            bool shared = shareView != null && shareView.IsChecked == true;
            meterTitle.Text = (shared ? "MEET · " : "") + names[id] + " · " + liveNames[providerIndex] + " · " + (jevMove ? labels[meterMode] : "Hinweise");
            meterAmount.Text = meterPaused ? "Aufnahme pausiert" :
                LiveLocal ? "Lokal · " + localReplies + " Antworten · 0 USD" :
                "≈ " + Price(jevSessionTokens) + " USD · " + jevSessionTokens.ToString("N0") + " Tok.";
        }
        public void PlaceMeter()
        {
            if (meter == null) return;
            if (!jevOn || hidden || !win.IsVisible || reading || Selecting || closing)
            {
                if (meter.IsVisible) meter.Hide();
                return;
            }
            if (meterMode != JevMode || meterPaused != LivePaused) MeterText();
            var b = F.Screen.FromPoint(new D.Point((int)x+size/2,(int)y+size/2)).WorkingArea;
            double w = meter.Width*scale, h = meter.Height*scale;
            double u = Math.Max(b.Left, Math.Min(b.Right-w, x+(size-w)/2));
            double v = y+size+h+3 <= b.Bottom ? y+size+3 : Math.Max(b.Top,y-h-3);
            if (meter.Left != u/scale) meter.Left = u/scale;
            if (meter.Top != v/scale) meter.Top = v/scale;
            if (!meter.IsVisible) meter.Show();
        }
        public bool JevRunning { get { return jevOn; } }
        void JevPanel(StackPanel config)
        {
            config.Children.Add(Label("Live-Unterstützung · " + names[id] + " · Modell für Bewegung und Hinweise"));
            liveProvider = new ComboBox { Margin = new Thickness(4), ItemsSource = new[] {
                "TypeSafe Jev · Cloud · kostenpflichtig", "Lokal · Qwen3-VL 2B",
                "Lokal · Inkling 2 Mini", "Lokal · Qwen4 35B", "Lokal · Nanbeige 4.3 3B" }, SelectedIndex = 0 };
            config.Children.Add(liveProvider);
            jevArea = new ComboBox { Margin = new Thickness(4), ItemsSource = new[] {
                "Umgebung · 640 × 360", "Umgebung · 960 × 540", "Umgebung · 1280 × 720",
                "Maximale Umgebung · 1600 × 1000", "Ganzer Monitor der Schlange" }, SelectedIndex = 1 };
            config.Children.Add(jevArea);
            jevRate = new ComboBox { Margin = new Thickness(4), ItemsSource =
                Array.ConvertAll(intervals, n => "Änderungen prüfen · alle " + n + " s"), SelectedIndex = 3 };
            config.Children.Add(jevRate);
            jevMotion = new CheckBox { Content = "Modell mit Bewegung koppeln · Still bleibt am Platz", IsChecked = true, Margin = new Thickness(5) };
            config.Children.Add(jevMotion);
            try
            {
                var a = Json().Deserialize<long[]>(File.ReadAllText(JevFile));
                if (a.Length >= 6 && a[0] >= 0 && a[0] < widths.Length && a[1] >= 0 && a[1] < intervals.Length)
                {
                    jevArea.SelectedIndex = (int)a[0]; jevRate.SelectedIndex = (int)a[1];
                    jevMotion.IsChecked = a[2] == 1;
                    if (a.Length >= 7 && a[6] >= 0 && a[6] < liveKeys.Length)
                        liveProvider.SelectedIndex = (int)a[6];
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
            config.Children.Add(Label("Start schließt die Einstellungen. Jev sendet an TypeSafe. Meet teilt das Sichtfeld nur nach separater Freigabe. Zum Wechsel Live stoppen. Manuelle Bilder haben unten eine eigene Auswahl."));
            liveProvider.SelectionChanged += (s, e) => { if (!jevOn) { SaveJev(); ShowJev(); } };
            ShowJev();
        }
        void SaveJev()
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(JevFile));
                File.WriteAllText(JevFile, Json().Serialize(new long[] { jevArea.SelectedIndex,
                    jevRate.SelectedIndex, jevMotion.IsChecked == true ? 1 : 0, jevCalls, jevTokens, jevOutput, liveProvider.SelectedIndex }));
            }
            catch { jevMessage = "Kostenstand nur im Speicher"; }
        }
        void ShowJev()
        {
            if (jevInfo == null) return;
            MeterText();
            liveProvider.IsEnabled = jevArea.IsEnabled = jevRate.IsEnabled = jevMotion.IsEnabled = !jevOn && !jevBusy;
            jevToggle.IsEnabled = jevOn || !jevBusy;
            jevToggle.Content = jevOn ? "Live stoppen" : liveProvider.SelectedIndex == 0 ? "Jev Live starten" : "Lokal starten";
            if (liveProvider.SelectedIndex > 0)
            {
                jevInfo.Text = (jevOn ? "Live · Aufnahme bei offenem Fenster pausiert · " : "") + jevMessage +
                    "\nLokal · " + localReplies + " Antworten · " + jevSkipped + " übersprungen · 0 USD API-Kosten";
                return;
            }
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
            if (!ExcludePets(true) || !OpenMeter())
            {
                if (!pets.Exists(p => p.jevOn)) ExcludePets(false);
                jevMessage = "Kein Start · Schlangen nicht ausblendbar"; ShowJev(); return;
            }
            providerIndex = liveProvider.SelectedIndex;
            localReplies = 0;
            jevSpace = "stay"; jevAdviceMode = -1;
            jevEpoch++; jevOn = true; jevSkipped = 0; jevSessionTokens = 0;
            if (following != this) { tx = x; ty = y; }
            jevScope = jevArea.SelectedIndex; jevSeconds = intervals[jevRate.SelectedIndex];
            jevMove = jevMotion.IsChecked == true;
            jevDue = jevHintDue = DateTime.MinValue;
            previousHint = null;
            jevMessage = "bereit";
            if (jevMove) pinned = false;
            if (DeskVisible) desk.Hide();
            SaveJev(); ShowJev(); RefreshJevTray();
        }
        public void StopJevLive()
        {
            if (!jevOn) return;
            CloseMeter();
            jevSpace = "stay"; jevAdviceMode = -1;
            jevEpoch++; jevOn = false; jevLast = null;
            if (shareView != null) shareView.IsChecked = false;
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
            tray.Text = active == "" ? "Ananta · Desktop-Trio" : "Live ·" + active;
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
                   !LivePaused;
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
                tray.ShowBalloonTip(3000, names[id] + " · " + liveNames[providerIndex], tip, F.ToolTipIcon.Info);
                React(hint == "error" ? "failed" : "review");
            }
            previousHint = hint;
            jevAdviceMode = JevMode;
            jevView = area;
            jevSpace = Convert.ToString(info["space"]);
            if(snapshot!=null && backdrop!=null && backdrop.IsChecked==true){zone=jevSpace;Scene();}
            nextLurk = DateTime.MinValue;
            if (!Guided || jevAdviceMode != 0) return;
            PlayInJevZone(work);
        }
        void PlayInJevZone(D.Rectangle work)
        {
            change = DateTime.Now.AddSeconds(rng.Next(12, 25));
            var area = jevView;
            string space = jevSpace;
            if (!jevMove || space == "stay" || following != null || pinned || locked || win.IsMouseOver ||
                (F.Control.ModifierKeys & F.Keys.Control) != 0 || !area.Contains((int)x+size/2, (int)y+size/2))
                return;
            var bounds = D.Rectangle.Intersect(area, work);
            if (bounds.Width < size+24 || bounds.Height < size+24) return;
            int dx = 12 + rng.Next(Math.Max(1, Math.Min(size, bounds.Width / 2 - size - 12)));
            int dy = 12 + rng.Next(Math.Max(1, Math.Min(size, bounds.Height / 2 - size - 12)));
            int u = space.EndsWith("left") ? bounds.Left+dx : bounds.Right-size-dx;
            int v = space.StartsWith("top") ? bounds.Top+dy : bounds.Bottom-size-dy;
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
            int requestedMode = jevMove ? JevMode : 4;
            string anchor = requestedMode >= 1 && requestedMode <= 3 ?
                Quadrant(view, requestedMode == 2 ? cursor.Ahead(lead, F.Screen.FromPoint(F.Cursor.Position).WorkingArea)
                                                  : F.Cursor.Position) : "unknown";
            var last = jevLast;
            JevFrame frame = null;
            int revision = viewRevision;
            bool publish = videoReady && shareView.IsChecked == true;
            string captured = null;
            try
            {
                var png = await Task.Run(() => {
                    using (var bmp = new D.Bitmap(view.Width, view.Height, D.Imaging.PixelFormat.Format24bppRgb))
                    {
                        using (var g = D.Graphics.FromImage(bmp))
                            g.CopyFromScreen(view.Location, D.Point.Empty, view.Size, D.CopyPixelOperation.SourceCopy);
                        frame = new JevFrame(bmp, view);
                        bool changed = frame.Changed(last);
                        string encoded = changed || publish ? EncodeJev(bmp) : null;
                        if (publish) captured = encoded.Split(',')[1];
                        return changed ? encoded : null;
                    }
                });
                if (!CanJev(ticket)) return;
                if (publish && revision == viewRevision && videoReady && shareView.IsChecked == true) {
                    snapshot = captured;
                    snapshotExpires = DateTime.UtcNow.AddSeconds(jevSeconds + 2);
                }
                if (png == null)
                {
                    if (jevLast.area != view) jevLast = frame;
                    jevSkipped++;
                    return;
                }
                var info = new Dictionary<string, object>();
                bool local = LiveLocal;
                string model = liveKeys[providerIndex];
                string kind = await Task.Run(() => Call("vision", id, new {
                    image = png, live_jev = !local, local_live = local, gpu = local ? model : "qwen",
                    motion = modes[requestedMode], anchor = anchor }, null, info));
                if (local)
                {
                    if (Convert.ToString(info["mode"]) == "jev") throw new IOException();
                    localReplies++;
                }
                else
                {
                    jevCalls++;
                    long tokens = Convert.ToInt64(info["input_tokens"]);
                    jevTokens += tokens;
                    jevSessionTokens += tokens;
                    jevOutput += Convert.ToInt64(info["output_tokens"]);
                    SaveJev();
                }
                if (ticket != jevEpoch) return;
                jevLast = frame;
                if (CanJev(ticket) && (!jevMove || requestedMode == JevMode)) JevAdvice(kind, info, view, screen.WorkingArea);
                else jevMessage = "Pausiert · " + Describe(kind);
            }
            catch
            {
                if (ticket == jevEpoch)
                {
                    StopJevLive();
                    jevMessage = LiveLocal ? "Gestoppt · lokales Modell belegt oder nicht verfügbar. Kein Cloud-Wechsel." :
                        "Gestoppt · Aufnahme oder Jev fehlgeschlagen. Abrechnung ggf. unvollständig.";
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
            if (Price(1000000) != 0.042m.ToString("F6") ||
                Quadrant(monitor, new D.Point(-1900,20)) != "top_left" ||
                Quadrant(monitor, new D.Point(-1,1030)) != "bottom_right" ||
                Quadrant(monitor, new D.Point(2,20)) != "unknown") throw new Exception("Jev meter");
            var near = JevBounds(monitor, new D.Point(-1, 0), 3);
            if (!monitor.Contains(near) || near.Width != 1600 || JevBounds(monitor, D.Point.Empty, 4) != monitor)
                throw new Exception("Jev bounds");
            using (var bmp = new D.Bitmap(640, 360, D.Imaging.PixelFormat.Format24bppRgb))
            {
                var box = new D.Rectangle(-1203, 5, 640, 360);
                using (var g = D.Graphics.FromImage(bmp)) g.Clear(D.Color.White);
                CheckMeetFrame(bmp);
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
