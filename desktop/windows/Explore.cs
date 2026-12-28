using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using D = System.Drawing;
using F = System.Windows.Forms;

partial class Trio
{
    // One session-only, explicit permission. No connection to the chat, OCR or diagnostics pipeline.
    static bool exploring;
    static DateTime nextSensor;
    static F.MenuItem explorationItem;
    const int LocalWidth = 240, LocalHeight = 180;
    static void ToggleExplore()
    {
        if (pets.Exists(p => p.JevRunning))
        {
            MessageBox.Show("Bitte zuerst Jev Live stoppen.", "Gemeinsame Erkundung");
            return;
        }
        if (!exploring)
        {
            string models = "";
            foreach (var pet in pets) models += pet.LiveNotice();
            var answer = MessageBox.Show(
                "Dürfen alle drei Schlangen auf allen Monitoren ihre direkte Umgebung erkunden?\n\nJe Figur " +
                    "höchstens 240 × 180 Pixel pro Blick, etwa einmal pro Sekunde. " + RouteNotice() +
                    (models == "" ? "" : "\nLokale Vision Decision erhält regelmäßig diese kleinen Ausschnitte von\n" +
                     models + "Eine laufende Anfrage kann nach dem Stopp noch enden.\n") +
                    "Nur Felder, Kanten und Bildtypen bleiben im Arbeitsspeicher. Keine Bilder im " +
                    "Diagnoseordner.\n\nZum " +
                    "Beenden erneut auf „Erkundung“ klicken.",
                "Erkundung für diese Sitzung", MessageBoxButton.YesNo, MessageBoxImage.Question,
                MessageBoxResult.No);
            if (answer != MessageBoxResult.Yes)
                return;
            Stop();
        }
        SetExplore(!exploring);
    }
    static void SetExplore(bool enabled)
    {
        exploring = enabled;
        foreach (var p in pets)
            p.ResetExplore();
        if (explorationItem != null)
        {
            explorationItem.Checked = enabled;
            explorationItem.Text =
                enabled ? "Erkundung beenden und Karte löschen" : "Erkundung für alle drei erlauben …";
        }
        if (tray != null)
            tray.Text = enabled ? "Ananta · Erkundung aktiv" : "Ananta · Desktop-Trio";
    }
    static void ForgetMap()
    {
        foreach (var p in pets)
            p.ResetExplore();
    }
    [Flags]
    enum BorderHint
    {
        None = 0,
        Vertical = 1,
        Horizontal = 2
    }
    sealed class Visit
    {
        public int count;
        public string surface;
        public BorderHint edges;
        public DateTime seen;
    }
    sealed class LocalMap
    {
        public readonly Dictionary<D.Point, Visit> cells = new Dictionary<D.Point, Visit>();
        static D.Point Cell(D.Point p)
        {
            return new D.Point((int)Math.Floor(p.X / 96.0), (int)Math.Floor(p.Y / 96.0));
        }
        public Visit Lookup(D.Point p, DateTime now)
        {
            Visit v;
            return cells.TryGetValue(Cell(p), out v) && (now - v.seen).TotalMinutes < 30 ? v : null;
        }
        public Visit Remember(D.Point p, BorderHint edges, DateTime now)
        {
            var key = Cell(p);
            var v = Lookup(p, now) ?? new Visit();
            v.seen = now;
            v.edges = edges;
            v.count = Math.Min(8, v.count + 1);
            if (!cells.ContainsKey(key) && cells.Count >= 512)
            {
                var oldest = DateTime.MaxValue;
                var first = D.Point.Empty;
                foreach (var e in cells)
                    if (e.Value.seen < oldest)
                    {
                        oldest = e.Value.seen;
                        first = e.Key;
                    }
                cells.Remove(first);
            }
            cells[key] = v;
            return v;
        }
    }

    // Long, aligned changes in luminance are weak edge hints. No pixels survive this call.
    static BorderHint Contrast(D.Bitmap patch)
    {
        const int stride = 6;
        int cols = patch.Width / stride, rows = patch.Height / stride;
        var above = new int[cols];
        var vertical = new int[cols];
        var result = BorderHint.None;
        for (int j = 0; j < rows; j++)
        {
            int left = 0, horizontal = 0;
            for (int i = 0; i < cols; i++)
            {
                var pixel = patch.GetPixel(i * stride, j * stride);
                int luma = (pixel.R * 3 + pixel.G * 6 + pixel.B) / 10;
                if (i > 0 && Math.Abs(left - luma) > 48)
                    vertical[i]++;
                if (j > 0 && Math.Abs(above[i] - luma) > 48)
                    horizontal++;
                left = above[i] = luma;
            }
            if (horizontal * 10 >= cols * 7)
                result |= BorderHint.Horizontal;
        }
        foreach (int n in vertical)
            if (n * 10 >= rows * 7)
                result |= BorderHint.Vertical;
        return result;
    }
    static BorderHint FrameHint(D.Rectangle view, D.Rectangle frame)
    {
        if (!view.IntersectsWith(frame))
            return BorderHint.None;
        BorderHint result = BorderHint.None;
        if (frame.Left >= view.Left || frame.Right <= view.Right)
            result |= BorderHint.Vertical;
        if (frame.Top >= view.Top || frame.Bottom <= view.Bottom)
            result |= BorderHint.Horizontal;
        return result;
    }
    [DllImport("user32.dll")]
    static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("kernel32.dll")]
    static extern uint GetCurrentProcessId();
    static BorderHint ObservePatch(D.Rectangle view, bool encode, out string png)
    {
        BorderHint edges = BorderHint.None;
        // Only probe windows under points inside the patch, without names or contents.
        foreach (int dx in new[] { 3, view.Width / 2, view.Width - 4 })
            foreach (int dy in new[] { 3, view.Height / 2, view.Height - 4 })
            {
                var handle = GetAncestor(WindowFromPoint(new D.Point(view.Left + dx, view.Top + dy)), 2);
                uint pid;
                Box rect;
                if (handle == IntPtr.Zero || handle == GetShellWindow() ||
                    GetWindowThreadProcessId(handle, out pid) == 0 || pid == GetCurrentProcessId() ||
                    !GetWindowRect(handle, out rect))
                    continue;
                edges |= FrameHint(view, D.Rectangle.FromLTRB(rect.l, rect.t, rect.r, rect.b));
            }
        using (var patch = new D.Bitmap(view.Width, view.Height, D.Imaging.PixelFormat.Format24bppRgb))
        {
            using (var g = D.Graphics.FromImage(patch))
                g.CopyFromScreen(view.Location, D.Point.Empty, view.Size, D.CopyPixelOperation.SourceCopy);
            png = encode ? Pet.PatchPng(patch) : null;
            return edges | Contrast(patch);
        }
    }
    static void CheckExplore()
    {
        var view = new D.Rectangle(-240, 30, 240, 180);
        if (FrameHint(view, new D.Rectangle(-300, 10, 140, 800)) != BorderHint.Vertical ||
            FrameHint(view, new D.Rectangle(-500, 90, 600, 300)) != BorderHint.Horizontal ||
            FrameHint(view, new D.Rectangle(42, 32, 55, 55)) != BorderHint.None)
            throw new Exception("Window edges");
        using (var patch = new D.Bitmap(240, 180))
        {
            using (var g = D.Graphics.FromImage(patch))
            {
                g.Clear(D.Color.White);
                g.FillRectangle(D.Brushes.Black, 120, 0, 120, 180);
            }
            if (Contrast(patch) != BorderHint.Vertical)
                throw new Exception("Local contrast");
        }
        var map = new LocalMap();
        var t = DateTime.UtcNow;
        var a = new D.Point(-1, 15);
        map.Remember(a, BorderHint.Vertical, t);
        if (map.Lookup(new D.Point(1, 15), t) != null || map.Lookup(a, t.AddMinutes(31)) != null ||
            map.Remember(a, BorderHint.None, t).count != 2)
            throw new Exception("Local memory");
        for (int n = 0; n < 540; n++)
            map.Remember(new D.Point(120 * n, 2), BorderHint.None, t.AddSeconds(n));
        if (map.cells.Count != 512)
            throw new Exception("Unbounded map");
        foreach (var pet in pets)
            pet.TestLocalRoute();
    }
    partial class Pet
    {
        readonly LocalMap visited = new LocalMap();
        DateTime nextLook;
        int samples;
        double heading;
        string terrain = "open";
        Button exploreSwitch;
        Expander mapPanel;
        Footprints footprints;
        sealed class Footprints : FrameworkElement
        {
            readonly Pet owner;
            public Footprints(Pet pet)
            {
                owner = pet;
                Height = 130;
                Margin = new Thickness(5);
            }
            protected override void OnRender(System.Windows.Media.DrawingContext dc)
            {
                var bounds = F.SystemInformation.VirtualScreen;
                double ratio = Math.Min((ActualWidth - 8) / Math.Max(1, bounds.Width),
                                        (ActualHeight - 8) / Math.Max(1, bounds.Height));
                if (ratio <= 0)
                    return;
                double left = (ActualWidth - ratio * bounds.Width) / 2 - bounds.Left * ratio;
                double top = (ActualHeight - ratio * bounds.Height) / 2 - bounds.Top * ratio;
                foreach (var display in F.Screen.AllScreens)
                {
                    var b = display.Bounds;
                    dc.DrawRectangle(
                        System.Windows.Media.Brushes.AliceBlue,
                        new System.Windows.Media.Pen(System.Windows.Media.Brushes.SlateGray, 1),
                        new Rect(left + b.X * ratio, top + b.Y * ratio, b.Width * ratio, b.Height * ratio));
                }
                double unit = 96 * ratio;
                var now = DateTime.UtcNow;
                foreach (var item in owner.visited.cells)
                {
                    var entry = item.Value;
                    if ((now - entry.seen).TotalMinutes >= 30)
                        continue;
                    var color = entry.edges != BorderHint.None ? System.Windows.Media.Brushes.Teal
                                                               : System.Windows.Media.Brushes.MediumAquamarine;
                    if (entry.surface != null && entry.surface != "ohne Vision-Zuordnung")
                        color = System.Windows.Media.Brushes.MediumPurple;
                    double sx = left + item.Key.X * unit, sy = top + item.Key.Y * unit;
                    dc.DrawRectangle(color, null, new Rect(sx, sy, Math.Max(1, unit - .5), Math.Max(1, unit - .5)));
                }
                dc.DrawEllipse(
                    new System.Windows.Media.SolidColorBrush(tints[owner.id]),
                    new System.Windows.Media.Pen(System.Windows.Media.Brushes.Black, 1),
                    new Point(left + (owner.x + owner.size * .5) * ratio, top + (owner.y + owner.size * .5) * ratio), 4,
                    4);
            }
        }
        TextBlock exploreInfo;
        // WPF dispatcher owns the gate. Never queue frames behind another inference.
        static bool liveBusy;
        DateTime nextLive;
        string liveResult;
        ComboBox liveSwitch;
        const int DefaultLiveModel = 1; // Inkling 2 Mini
        int liveModel = DefaultLiveModel;
        bool liveEnabled { get { return liveModel >= 0 && liveModel < visionKeys.Length; } }
        public string LiveNotice()
        {
            return liveEnabled && navigator != 5 ? names[id] + " · " + visionNames[liveModel] + "\n" : "";
        }
        bool CanObserve(DateTime now)
        {
            return ExploreNow && liveEnabled && navigator != 5 && !closing && !liveBusy && now >= nextLive &&
                   !pets.Exists(p => p.working || p.Compact || p.DeskVisible || p.menuOpen);
        }
        public static string PatchPng(D.Bitmap patch)
        {
            if (patch.Width > LocalWidth || patch.Height > LocalHeight)
                throw new ArgumentException("Local patch too large");
            using (var buffer = new System.IO.MemoryStream())
            {
                patch.Save(buffer, D.Imaging.ImageFormat.Png);
                return "data:image/png;base64," + Convert.ToBase64String(buffer.ToArray());
            }
        }
        async void StartLive(string png, Visit cell)
        {
            await ObserveLive(png, cell);
        }
        async Task ObserveLive(string png, Visit cell)
        {
            int ticket = generation, model = liveModel;
            string device = visionNames[model];
            liveBusy = true;
            liveResult = device + " · prüft …";
            nextLive = DateTime.UtcNow.AddSeconds(model == 0 || visionKeys[model] == "nanbeige" ? 5 : 20);
            try
            {
                string kind = await ClassifyImage(png, s => device = s, model);
                if (ticket != generation || !exploring || model != liveModel || closing)
                    return;
                cell.surface = Describe(kind);
                liveResult = DateTime.Now.ToString("HH:mm:ss") + " · " + device + " · " + cell.surface;
            }
            catch
            {
                if (ticket == generation && exploring && !closing)
                {
                    nextLive = DateTime.UtcNow.AddSeconds(30);
                    liveResult = device + " · neuer Versuch in 30 s";
                }
            }
            finally
            {
                liveBusy = false;
                if (!closing) UpdateExploreInfo();
            }
        }
        public async Task<int> TestLive(string profile)
        {
            liveModel = profile == null ? DefaultLiveModel : Array.IndexOf(visionKeys, profile);
            if (!liveEnabled) return 28;
            navigator = 0;
            ResetExplore();
            if (CanObserve(DateTime.UtcNow)) return 21;
            exploring = true;
            try
            {
                var cell = new Visit();
                if (!CanObserve(DateTime.UtcNow.AddSeconds(1))) return 22;
                using (var patch = new D.Bitmap(LocalWidth, LocalHeight))
                {
                    using (var g = D.Graphics.FromImage(patch))
                    {
                        g.Clear(D.Color.White);
                        g.DrawString("Save changes?", System.Drawing.SystemFonts.CaptionFont, D.Brushes.Black, 20, 40);
                        g.DrawRectangle(D.Pens.Black, 20, 85, 65, 26);
                        g.DrawString("OK", System.Drawing.SystemFonts.CaptionFont, D.Brushes.Black, 30, 90);
                    }
                    var task = ObserveLive(PatchPng(patch), cell);
                    if (CanObserve(DateTime.UtcNow.AddMinutes(1))) return 23;
                    await task;
                }
                if (liveBusy || cell.surface == null) return 24;
                if (CanObserve(nextLive.AddMilliseconds(-1))) return 27;
                liveModel = visionKeys.Length;
                if (CanObserve(DateTime.UtcNow.AddMinutes(1))) return 26;
                liveModel = DefaultLiveModel;
                navigator = 5;
                if (CanObserve(DateTime.UtcNow.AddMinutes(1))) return 25;
                return 0;
            }
            finally
            {
                exploring = false;
                ResetExplore();
            }
        }
        bool ExploreNow
        {
            get {
                return exploring && following == null && !hidden && !locked && !pinned && !reading && !drag &&
                       !menuOpen && !Compact && !DeskVisible;
            }
        }
        public void ResetExplore()
        {
            ResetNavigator();
            nextLive = DateTime.UtcNow.AddMilliseconds(350 * id);
            liveResult = null;
            visited.cells.Clear();
            samples = 0;
            heading = (id + 1) * 2.1;
            terrain = "open";
            nextLook = DateTime.UtcNow.AddMilliseconds(350 * id);
            if (following != this)
            {
                tx = x;
                ty = y;
            }
            UpdateExploreInfo();
        }
        void UpdateExploreInfo()
        {
            if (exploreSwitch == null || mapPanel == null)
                return;
            liveSwitch.IsEnabled = !exploring;
            mapPanel.Visibility = exploring ? Visibility.Visible : Visibility.Collapsed;
            footprints.InvalidateVisual();
            exploreSwitch.Content =
                exploring ? "Erkundung beenden und Karte löschen" : "Erkundung für alle drei erlauben …";
            exploreInfo.Text = exploring ? "Aktiv · " + visited.cells.Count + " Felder für " + names[id] +
                                               " · pausiert im Einstellungsfenster\n" +
                                               (LiveNotice() == "" ? "Vision aus" : liveResult ?? "Vision wartet auf den nächsten Blick")
                                         : "Aus · keine automatische Bildübertragung";
        }
        void ExplorePanel(StackPanel config)
        {
            config.Children.Add(Label("Gemeinsame Erkundung · 240 × 180 Pixel pro Schlange"));
            exploreSwitch = Btn("Erkundung", ToggleExplore);
            config.Children.Add(exploreSwitch);
            exploreInfo = Label("");
            config.Children.Add(exploreInfo);
            config.Children.Add(Label("Vision Decision bei der Erkundung · " + names[id]));
            var options = new List<string>(visionNames) { "Aus · nur Kanten erkennen" };
            options[DefaultLiveModel] += " (Standard)";
            liveSwitch = new ComboBox { ItemsSource = options, SelectedIndex = liveModel, Margin = new Thickness(5) };
            config.Children.Add(liveSwitch);
            config.Children.Add(Label("Inkling 2 Mini, Qwen4 und Basalt frühestens alle 20 s, Qwen3-VL und Nanbeige alle 5 s. Nur lokale Bildtypen. Bei „Nur lokale Regeln“ bleibt Vision aus. Vor dem Start speichern."));
            NavigatorPanel(config);
            footprints = new Footprints(this);
            mapPanel = new Expander { Header = "Meine Karte · hell besucht, dunkel Kante, violett Bildtyp", Content = footprints,
                                      Margin = new Thickness(4) };
            config.Children.Add(mapPanel);
            UpdateExploreInfo();
        }
        public void TestLocalRoute()
        {
            var box = new D.Rectangle(-1920, 0, 1920, 1080);
            var origin = new D.Point(-960, 540);
            var now = DateTime.UtcNow;
            var next = Destination(origin, box, D.Point.Empty, now, BorderHint.Vertical, rules.actions["explore/edge"]);
            if (!box.Contains(next) || next == origin)
                throw new Exception("Local route");
            visited.Remember(next, BorderHint.None, now);
            var fresh =
                Destination(origin, box, D.Point.Empty, now, BorderHint.Vertical, rules.actions["explore/edge"]);
            if (visited.Lookup(fresh, now) != null)
                throw new Exception("Revisit");
            ResetExplore();
            if (visited.cells.Count != 0 || ExploreNow)
                throw new Exception("Exploration must default to off.");
        }
        D.Point Destination(D.Point origin, D.Rectangle b, D.Point mouse, DateTime now, BorderHint edges,
                            ActionRule rule)
        {
            double best = double.MinValue;
            D.Point choice = origin;
            string turn = now < adviceExpires ? advice : null;
            advice = null;
            double preferred = heading + (turn == "LEFT" ? -Math.PI / 2 : turn == "RIGHT" ? Math.PI / 2 : 0);
            double direction = heading;
            for (int k = 0; k < 16; k++)
            {
                double angle = k * Math.PI / 8, ax = Math.Cos(angle), ay = Math.Sin(angle);
                int radius = rule.kind == "fast_target" ? 182 : rule.kind == "lurk_near" ? 98 : 132;
                int half = size / 2;
                var target = new D.Point(
                    Math.Max(b.Left + half, Math.Min(b.Right - size + half, origin.X + (int)(radius * ax))),
                    Math.Max(b.Top + half, Math.Min(b.Bottom - size + half, origin.Y + (int)(radius * ay))));
                if (Math.Abs(target.X - origin.X) + Math.Abs(target.Y - origin.Y) < 55)
                    continue;
                var prior = visited.Lookup(target, now);
                double score = prior == null ? 9 : -prior.count * 3 + (prior.edges != BorderHint.None ? 1 : 0);
                score += (turn == null ? 2.5 : 6) * Math.Cos(angle - preferred) + rng.NextDouble();
                if ((edges & BorderHint.Vertical) != 0)
                    score += (turn == "EDGE" ? 9 : 4) * Math.Abs(ay);
                if ((edges & BorderHint.Horizontal) != 0)
                    score += (turn == "EDGE" ? 9 : 4) * Math.Abs(ax);
                if (Math.Abs(target.X - mouse.X) + Math.Abs(target.Y - mouse.Y) < size + 90)
                    score -= 18;
                foreach (var p in pets)
                    if (p != this && Math.Abs(target.X - (p.tx + p.size / 2)) < (size + p.size) / 2 + 10 &&
                        Math.Abs(target.Y - (p.ty + p.size / 2)) < (size + p.size) / 2 + 10)
                        score -= 20;
                if (score > best)
                {
                    best = score;
                    choice = target;
                    direction = angle;
                }
            }
            heading = direction;
            return choice;
        }
        ActionRule Explore(F.Screen screen, D.Point mouse)
        {
            var now = DateTime.UtcNow;
            if (now >= nextLook && now >= nextSensor)
            {
                nextSensor = now.AddMilliseconds(240);
                nextLook = now.AddMilliseconds(1200);
                var origin = new D.Point((int)x + size / 2, (int)y + size / 2);
                var view = Crop(screen.Bounds, origin, LocalWidth, LocalHeight);
                if (view.Width * 2 > screen.Bounds.Width || view.Height * 2 > screen.Bounds.Height)
                    return rules.actions["still/idle"];
                BorderHint edges;
                string png;
                try
                {
                    edges = ObservePatch(view, CanObserve(now), out png);
                }
                catch (System.ComponentModel.Win32Exception)
                {
                    nextLook = now.AddSeconds(5);
                    tx = x;
                    ty = y;
                    return rules.actions["still/idle"];
                }
                catch (ExternalException)
                {
                    nextLook = now.AddSeconds(5);
                    tx = x;
                    ty = y;
                    return rules.actions["still/idle"];
                }
                var visit = visited.Remember(origin, edges, now);
                if (png != null) StartLive(png, visit);
                terrain = visit.count > 1 ? "revisit" : edges == BorderHint.None ? "open" : "edge";
                var rule = rules.actions["explore/" + terrain];
                Consult(now, edges);
                var target = Destination(origin, screen.WorkingArea, mouse, now, edges, rule);
                samples++;
                var displays = F.Screen.AllScreens;
                if (displays.Length > 1 && samples % (26 + id * 4) == 0)
                {
                    int index = Array.FindIndex(displays, d => d.DeviceName == screen.DeviceName);
                    var next = displays[(index + 1) % displays.Length];
                    if (!Full(next))
                    {
                        var bounds = next.WorkingArea;
                        target = new D.Point(bounds.Left + bounds.Width * (id + 1) / 4, bounds.Top + bounds.Height / 2);
                        x = target.X - size / 2;
                        y = target.Y - size / 2;
                        Place();
                    }
                }
                tx = target.X - size / 2;
                ty = target.Y - size / 2;
            }
            return rules.actions["explore/" + terrain];
        }
    }
}
