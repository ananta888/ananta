using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Windows;
using System.Windows.Media;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Threading;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Threading.Tasks;
using F = System.Windows.Forms;
using D = System.Drawing;

partial class Trio
{
    static Pet following;
    static Window outline, bar;
    static bool reading;
    static D.Rectangle area;
    static JavaScriptSerializer Json()
    {
        return new JavaScriptSerializer { MaxJsonLength = 9000000 };
    }
    static void ToggleHidden()
    {
        Stop();
        hidden = !hidden;
        if (hidden)
            foreach (var p in pets)
                p.HideQuick();
    }
    static Button Btn(string label, Action action)
    {
        var b = new Button { Content = label,
                             Margin = new Thickness(3),
                             Padding = new Thickness(10, 6, 10, 6),
                             Background = Brushes.Teal,
                             Foreground = Brushes.White,
                             BorderThickness = new Thickness(0),
                             Cursor = System.Windows.Input.Cursors.Hand };
        b.Click += (s, e) => action();
        return b;
    }
    static StackPanel Row()
    {
        return new StackPanel { Orientation = Orientation.Horizontal };
    }
    static TextBlock Label(string text)
    {
        return new TextBlock { Text = text, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(5),
                               Foreground = Brushes.DarkSlateGray };
    }
    [DllImport("user32.dll")]
    static extern bool RegisterHotKey(IntPtr h, int id, uint modifiers, uint key);
    [DllImport("user32.dll")]
    static extern bool UnregisterHotKey(IntPtr h, int id);
    [DllImport("user32.dll")]
    static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")]
    static extern int SetWindowLong(IntPtr h, int i, int value);
    static IntPtr Handle(Window w)
    {
        return new WindowInteropHelper(w).Handle;
    }
    static IntPtr Keys(IntPtr h, int msg, IntPtr key, IntPtr param, ref bool handled)
    {
        if (msg == 0x312)
        {
            handled = true;
            if (key.ToInt32() == 85)
            {
                CancelSelection();
                return IntPtr.Zero;
            }
            if (key.ToInt32() == 84)
                ReadArea(true);
            else if (key.ToInt32() == 83 && following != null)
                following.Quick(false);
            else if (key.ToInt32() == 81)
                ReadArea();
            else
                Stop();
        }
        return IntPtr.Zero;
    }
    static void Stop()
    {
        ClearTail();
        if (following == null)
            return;
        ResetSelection();
        DisableShortcut();
        following = null;
        UnregisterHotKey(Handle(bar), 83);
        UnregisterHotKey(Handle(bar), 84);
        UnregisterHotKey(Handle(bar), 81);
        UnregisterHotKey(Handle(bar), 82);
        outline.Close();
        bar.Close();
    }
    static void ReadArea()
    {
        ReadArea(false);
    }
    static void ReadArea(bool send)
    {
        if (refining || following == null || reading || selection == SelectionState.Press || selection == SelectionState.Drag ||
            selection == SelectionState.Cancelled)
            return;
        var target = following;
        var rect = area;
        if (selection == SelectionState.Ready)
            target.FocusArea(rect);
        Stop();
        reading = true;
        foreach (var p in pets)
            p.win.Hide();
        var t = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(160) };
        t.Tick += (s, e) =>
        {
            t.Stop();
            try
            {
                using (var bmp = new D.Bitmap(rect.Width, rect.Height)) using (
                    var g = D.Graphics.FromImage(bmp)) using (var buffer = new MemoryStream())
                {
                    g.CopyFromScreen(rect.Location, D.Point.Empty, rect.Size);
                    var upload = UploadSize(rect.Size);
                    if (upload == rect.Size)
                        bmp.Save(buffer, D.Imaging.ImageFormat.Png);
                    else
                        using (var smaller = new D.Bitmap(bmp, upload)) smaller.Save(buffer, D.Imaging.ImageFormat.Png);
                    var png = "data:image/png;base64," + Convert.ToBase64String(buffer.ToArray());
                    if (send)
                        target.SendCapture(png, bmp);
                    else
                        target.Scan(rect, png);
                }
            }
            catch
            {
                MessageBox.Show("Ausschnitt konnte nicht gelesen werden.");
            }
            finally
            {
                reading = false;
            }
        };
        t.Start();
    }
    static string Call(string op, int id, object body, List<Pet.Word> layout = null,
                       Dictionary<string, object> diagnostics = null)
    {
        var psi = new ProcessStartInfo("wsl.exe",
                                       "-d Ubuntu --cd ~ --exec python3 .local/state/ananta/trio/bridge.py") {
            RedirectStandardInput = true, RedirectStandardOutput = true, UseShellExecute = false, CreateNoWindow = true
        };
        using (var proc = Process.Start(psi))
        {
            var payload = Encoding.UTF8.GetBytes(
                Json().Serialize(new { op = op, role = names[id].ToLowerInvariant(), body = body }));
            proc.StandardInput.BaseStream.Write(payload, 0, payload.Length);
            proc.StandardInput.Close();
            var output = proc.StandardOutput.ReadToEndAsync();
            if (!proc.WaitForExit(op == "brain_chat" ? 130000 : op == "picture" ? 280000 : op == "vision" ? 240000 : 115000))
            {
                proc.Kill();
                throw new IOException();
            }
            var result = Json().Deserialize<Dictionary<string, object>>(output.Result);
            if ((op == "vision" || op == "picture") && diagnostics != null && result != null)
                foreach (var key in new[] { "mode", "error", "expert_cache_mib", "confidence", "model", "input_tokens", "output_tokens", "space", "help" })
                    if (result.ContainsKey(key))
                        diagnostics[key] = result[key];
            if (op == "picture" && (result == null || !result.ContainsKey("picture") || !true.Equals(result["picture"])))
                throw new IOException();
            if (result == null || !result.ContainsKey("value"))
                throw new IOException();
            if (diagnostics != null)
                foreach (var key in new[] { "attempts", "words", "truncated" })
                    if (result.ContainsKey(key))
                        diagnostics[key] = result[key];
            if (layout != null && result.ContainsKey("words"))
                layout.AddRange(Json().ConvertToType<List<Pet.Word>>(result["words"]));
            return Convert.ToString(result["value"]) +
                   (result.ContainsKey("truncated") && (bool)result["truncated"] ? "\n[gekürzt]" : "");
        }
    }
    static D.Rectangle Crop(D.Rectangle bounds, D.Point point, int w, int h)
    {
        w = Math.Min(w, bounds.Width);
        h = Math.Min(h, bounds.Height);
        return new D.Rectangle(Math.Max(bounds.Left, Math.Min(point.X - w / 2, bounds.Right - w)),
                               Math.Max(bounds.Top, Math.Min(point.Y - h / 2, bounds.Bottom - h)), w, h);
    }
    static Process KeepUbuntu()
    {
        try
        {
            return Process.Start(new ProcessStartInfo("wsl.exe", "-d Ubuntu --exec cat") {
                UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true
            });
        }
        catch
        {
            return null;
        }
    }
    static int HubTest()
    {
        try
        {
            using (var bmp = new D.Bitmap(380, 90)) using (var g = D.Graphics.FromImage(bmp)) using (
                var font = new D.Font("Arial", 28)) using (var data = new MemoryStream())
            {
                g.Clear(D.Color.White);
                g.DrawString("ANANTA 123", font, D.Brushes.Black, 12, 12);
                bmp.Save(data, D.Imaging.ImageFormat.Png);
                var actual = new List<Pet.Word>();
                if (!Call("ocr", 0,
                          new { image = "data:image/png;base64," + Convert.ToBase64String(data.ToArray()),
                                language = "eng" },
                          actual)
                         .Contains("ANANTA") ||
                    actual.Count == 0 || actual[0].x < 40 || actual[0].x > 150)
                    return 3;
            }
        }
        catch
        {
            return 4;
        }
        try
        {
            return Call("chat", 2, new { message = "Antworte nur mit bereit.", style = "brief" }).Length > 0 ? 0 : 5;
        }
        catch
        {
            return 6;
        }
    }
    static void SelfTest()
    {
        TestSelection();
        Pet.CheckJevFrames();
        Pet.CheckChoice();
        CheckExplore();
        CheckMotion();
        var rect = Crop(new D.Rectangle(-1920, 0, 1920, 1080), new D.Point(-1, 5), 640, 320);
        var list = new List<Pet.Word> { new Pet.Word { label = "Weiter", x = 85, y = 42, line = 1 },
                                        new Pet.Word { label = "Speichern", x = 490, y = 81, line = 2 },
                                        new Pet.Word { label = "unter", x = 570, y = 81, line = 2 } };
        var focus = new D.Point(-90, 88);
        if (Pet.PickTarget(list, "", rect, focus).x != -150 ||
            Pet.PickTarget(list, "Speichern unter", rect, focus).x != -110 ||
            Pet.PickTarget(list, "Unbekannt", rect, focus) != null)
            throw new Exception();
        if (rect.Right != 0 || rect.Top != 0 || rect.Width != 640)
            throw new Exception();
        foreach (var p in pets)
        {
            p.Build();
            p.CheckPreferences();
            p.CheckTail();
            p.CheckQuick();
            p.CheckPicture();
        }
        Pet.CheckProfiles();
    }
    partial class Pet
    {
        bool menuOpen, working;
        TabControl tabs;
        TextBox log, draft, source, answer, width, height;
        ComboBox language, detail;
        CheckBox vision, jev;
        bool useJev = true;
        int visionModel;
        ComboBox visionPicker;
        string visionStatus = "";
        static readonly string[] visionKeys = { "qwen", "inkling", "qwen4", "basalt", "nanbeige" };
        static readonly string[] visionNames = { "Qwen3-VL 2B", "Inkling 2 Mini", "Qwen4 35B · llama.cpp", "Qwen4 35B · Basalt (RTX)", "Nanbeige 4.3 3B · Q8 + F32 (Vorschau)" };
        static string DeviceName(Dictionary<string, object> info)
        {
            object mode;
            info.TryGetValue("mode", out mode);
            if (Convert.ToString(mode) == "cpu") return "CPU";
            if (Convert.ToString(mode) == "basalt") return "RTX";
            if (Convert.ToString(mode) != "vulkan") return "lokal";
            return info.ContainsKey("expert_cache_mib") ? "Radeon + RAM · Experten-Cache" : "Radeon";
        }
        async Task<string> ClassifyImage(string image, Action<string> report = null, int profile = -1)
        {
            if (report == null) report = s => visionStatus = s;
            int index = profile < 0 ? visionModel : profile;
            var gpu = visionKeys[index];
            var info = new Dictionary<string, object>();
            bool cloud = profile < 0 && useJev;
            string provider = cloud ? "TypeSafe Jev" : visionNames[index];
            report(provider + " · nicht verfügbar");
            try
            {
                string value = await Task.Run(() => Call("vision", id, new { image = image, gpu = gpu, manual_jev = cloud }, null, info));
                report(cloud ? "TypeSafe " + info["model"] + " · " + Convert.ToDouble(info["confidence"]).ToString("P0")
                             : provider + " · " + DeviceName(info));
                return value;
            }
            catch
            {
                object error;
                info.TryGetValue("error", out error);
                string reason;
                switch (Convert.ToString(error))
                {
                case "basalt_offline": reason = "Keine aktive Basalt-Sitzung"; break;
                case "vision_memory": reason = "Zu wenig freier Speicher"; break;
                case "vision_missing": reason = "Modelldatei fehlt"; break;
                case "vision_busy": reason = "Vision belegt, bitte erneut versuchen"; break;
                case "vision_start": reason = "Start fehlgeschlagen"; break;
                default: reason = "Vision nicht verfügbar"; break;
                }
                report(provider + " · " + reason);
                throw;
            }
        }
        TextBlock note;
        int w = 640, h = 320;
        List<object> history = new List<object>();
        string Config
        {
            get {
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                    "AnantaTrio", names[id] + ".json");
            }
        }
        void Menu()
        {
            var menu = new ContextMenu();
            Action<string, Action> add = (title, fn) =>
            {
                var it = new MenuItem { Header = title };
                it.Click += (s, e) => fn();
                menu.Items.Add(it);
            };
            add("Schnellchat", () => Quick(false));
            add("Ananta Meet · Raum koppeln", OpenMeetPairing);
            add("Second Brain · RAG-Chat", () => ShowSecondBrain());
            add("Schnellanalyse", () => Quick(true));
            add("Großes Fenster", () => Open(0));
            add("Konfiguration", () => Open(2));
            if (jevOn) add("Live stoppen", StopJevLive);
            else add("Live konfigurieren …", () => Open(2));
            add(exploring ? "Erkundung beenden und Karte löschen" : "Erkundung für alle drei erlauben …",
                ToggleExplore);
            add("Sichtfeld um mich zeigen", () => BeginScope(true));
            var styles = new MenuItem { Header = "Bewegung" };
            for (int k = 0; k < labels.Length; k++)
            {
                int n = k;
                var item = new MenuItem { Header = labels[n], IsChecked = mode == n };
                item.Click += (o, e) => SetMode(n);
                styles.Items.Add(item);
            }
            menu.Items.Add(styles);
            add("Größer   +10 %", () => Zoom(10));
            add("Kleiner   −10 %", () => Zoom(-10));
            add(following == this ? "Folgen beenden" : "Maus folgen", Follow);
            add(pinned ? "Freigeben" : "Fixieren", () =>
                                                   {
                                                       pinned = !pinned;
                                                       React("waving");
                                                   });
            menuOpen = true;
            menu.Closed += (s, e) =>
            {
                menuOpen = false;
                avoid = DateTime.Now.AddSeconds(2);
            };
            menu.IsOpen = true;
        }
        public void Open(int tab)
        {
            Stop();
            SwitchProfile(tab);
            desk.Show();
            if (desk.WindowState == WindowState.Minimized)
                desk.WindowState = WindowState.Normal;
            desk.Activate();
            if (tab == 0)
                draft.Focus();
        }
        public void FocusArea(D.Rectangle rect)
        {
            aim = new D.Point(rect.Left + rect.Width / 2, rect.Top + rect.Height / 2);
        }
        void Track(D.Point point)
        {
            var b = F.Screen.FromPoint(point).Bounds;
            aim = here || center == 0 ? new D.Point((int)x + size / 2, (int)y + size / 2)
                  : center == 2       ? cursor.Ahead(lead, b)
                                      : point;
            area = Crop(F.Screen.FromPoint(aim).Bounds, aim, w, h);
            outline.Width = area.Width / scale + 4;
            outline.Height = area.Height / scale + 4;
            outline.Left = area.Left / scale - 2;
            outline.Top = area.Top / scale - 2;
        }
        void Follow()
        {
            BeginScope(false);
        }
        void BeginScope(bool stationary)
        {
            if (following == this)
            {
                bool same = stationary == here;
                Stop();
                if (same)
                    return;
            }
            if (page == null)
                Build();
            if (pendingPng != null)
            {
                Quick(false);
                note.Text = "Bitte das eingefügte Bild senden oder entfernen.";
                return;
            }
            if (working || reading)
            {
                Open(0);
                note.Text = "Bitte die laufende Antwort abwarten.";
                return;
            }
            if (!Save())
            {
                Open(2);
                return;
            }
            Stop();
            hidden = false;
            if (desk != null)
                desk.Hide();
            foreach (var p in pets)
                p.HideQuick();
            here = stationary;
            nextLurk = DateTime.MinValue;
            aim = F.Cursor.Position;
            following = this;
            outline = new Window { Topmost = true,
                                   ShowInTaskbar = false,
                                   AllowsTransparency = true,
                                   Background = Brushes.Transparent,
                                   WindowStyle = WindowStyle.None,
                                   ShowActivated = false,
                                   ResizeMode = ResizeMode.NoResize,
                                   Content = new Border { BorderBrush = Brushes.MediumSpringGreen,
                                                          BorderThickness = new Thickness(2) } };
            var row = Row();
            row.Children.Add(Label(names[id] + (here ? " · Umgebung" : " · Rechts ziehen")));
            var chatButton = Btn("Chat · Strg+Alt+C", () => Quick(false));
            row.Children.Add(chatButton);
            var capture = Btn("Lesen  ·  Strg+Alt+L", ReadArea);
            row.Children.Add(capture);
            var sendArea = Btn("Ausschnitt senden · Strg+Alt+S", () => ReadArea(true));
            sendArea.ToolTip =
                "Ausschnitt lokal an Bildchat, Vision Decision und OCR senden. Das Bild bleibt bis zum Entfernen angehängt.";
            row.Children.Add(sendArea);
            row.Children.Add(Btn("Einstellungen", () => Open(2)));
            row.Children.Add(Btn("Stopp", Stop));
            var b = F.Screen.FromPoint(F.Cursor.Position).WorkingArea;
            bar = new Window { Title = names[id] + " · Maus folgen",
                               Topmost = true,
                               WindowStyle = WindowStyle.ToolWindow,
                               ResizeMode = ResizeMode.NoResize,
                               SizeToContent = SizeToContent.WidthAndHeight,
                               Left = b.Left / scale + 16,
                               Top = b.Top / scale + 12,
                               Content = row,
                               ShowActivated = false };
            area = Crop(b, F.Cursor.Position, w, h);
            outline.Width = area.Width / scale + 4;
            outline.Height = area.Height / scale + 4;
            outline.Left = area.Left / scale - 2;
            outline.Top = area.Top / scale - 2;
            Track(F.Cursor.Position);
            outline.Show();
            var handle = Handle(outline);
            SetWindowLong(handle, -20, GetWindowLong(handle, -20) | 0x20 | 0x8000000);
            bar.PreviewMouseRightButtonDown += (s, e) =>
            {
                if ((F.Control.ModifierKeys & F.Keys.Control) != 0)
                {
                    e.Handled = true;
                    Open(2);
                }
            };
            bar.Show();
            handle = Handle(bar);
            bar.Closing += (s, e) =>
            {
                if (following != null && !closing)
                {
                    e.Cancel = true;
                    bar.Dispatcher.BeginInvoke(new Action(Stop));
                }
            };
            HwndSource.FromHwnd(handle).AddHook(Keys);
            if (!RegisterHotKey(handle, 81, 0x4003, 0x4C))
                capture.Content = "Lesen";
            RegisterHotKey(handle, 82, 0x4003, 0x58);
            if (!RegisterHotKey(handle, 83, 0x4003, 0x43))
                chatButton.Content = "Chat";
            if (!RegisterHotKey(handle, 84, 0x4003, 0x53))
                sendArea.Content = "Ausschnitt senden";
            shortcutHandle = SetWindowsHookEx(14, shortcut, GetModuleHandle(null), 0);
        }
        TextBox Box(double heightValue, bool readOnly)
        {
            return new TextBox { Height = heightValue,
                                 IsReadOnly = readOnly,
                                 AcceptsReturn = true,
                                 TextWrapping = TextWrapping.Wrap,
                                 VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
                                 Padding = new Thickness(9),
                                 Margin = new Thickness(4),
                                 BorderBrush = Brushes.LightGray,
                                 MaxLength = 4000 };
        }
        StackPanel Tab(string title)
        {
            var p = new StackPanel { Margin = new Thickness(9) };
            tabs.Items.Add(new TabItem { Header = title, Padding = new Thickness(14, 9, 14, 9),
                                         Content = new ScrollViewer { Content = p, VerticalScrollBarVisibility =
                                                                                       ScrollBarVisibility.Auto } });
            return p;
        }
        public void Build()
        {
            if (page != null)
                return;
            var root = page = new DockPanel { Visibility = Visibility.Collapsed };
            note = Label("Bereit · Der Hub kann gesendete Texte und Antworten protokollieren.");
            DockPanel.SetDock(note, Dock.Bottom);
            root.Children.Add(note);
            tabs = new TabControl();
            tabs.SelectionChanged += (sender, e) => { if (e.OriginalSource == tabs) RefreshFooter(); };
            root.Children.Add(tabs);
            var chat = Tab("Chat");
            log = Box(300, true);
            draft = Box(88, false);
            chat.Children.Add(log);
            chat.Children.Add(PictureRow(false));
            EnableImagePaste(draft);
            chat.Children.Add(draft);
            chat.Children.Add(VoiceRow(false));
            var buttons = Row();
            buttons.Children.Add(Btn("Senden", () => Ask(false)));
            buttons.Children.Add(Chip("+ Bild", PastePicture, "Bild aus der Zwischenablage einfügen"));
            buttons.Children.Add(Btn("Chat analysieren", () =>
                                                         {
                                                             if (working)
                                                                 return;
                                                             source.Text = Tail(log.Text);
                                                             Open(1);
                                                         }));
            buttons.Children.Add(Btn("Leeren", () =>
                                               {
                                                   if (!working)
                                                   {
                                                       history.Clear();
                                                       visibleHistory.Clear();
                                                       lastReply = "";
                                                       SetPicture(null, null);
                                                       log.Clear();
                                                       draft.Clear();
                                                   }
                                               }));
            chat.Children.Add(buttons);
            draft.PreviewKeyDown += (s, e) =>
            {
                if (e.Key == System.Windows.Input.Key.Enter &&
                    System.Windows.Input.Keyboard.Modifiers == System.Windows.Input.ModifierKeys.Control)
                {
                    e.Handled = true;
                    Ask(false);
                }
            };
            var analysis = Tab("Analyse");
            analysis.Children.Add(Label("Text prüfen oder mit „Maus folgen“ einen Ausschnitt lesen."));
            var targets = Row();
            desired = new TextBox { Width = 205, MaxLength = 100, Padding = new Thickness(6), Margin = new Thickness(4),
                                    ToolTip = "Beschriftung des gewünschten Ziels, z. B. Speichern" };
            targets.Children.Add(desired);
            locate = Btn("Ziel zeigen", Locate);
            locate.IsEnabled = false;
            targets.Children.Add(locate);
            analysis.Children.Add(Label("Klickziel · leer für automatische Erkennung"));
            analysis.Children.Add(targets);
            source = Box(120, false);
            analysis.Children.Add(source);
            analysis.Children.Add(VoiceRow(true));
            buttons = Row();
            buttons.Children.Add(Btn("Analysieren", () => Ask(true)));
            buttons.Children.Add(Btn("Im Chat besprechen", () =>
                                                           {
                                                               if (working)
                                                                   return;
                                                               draft.Text = Tail("Bitte erkläre mir diesen Inhalt:\n" +
                                                                                 source.Text + "\n" + answer.Text);
                                                               Open(0);
                                                               draft.CaretIndex = draft.Text.Length;
                                                           }));
            buttons.Children.Add(Btn("Leeren", () =>
                                               {
                                                   if (!working)
                                                   {
                                                       words.Clear();
                                                       locate.IsEnabled = false;
                                                       ClearTail();
                                                       source.Clear();
                                                       answer.Clear();
                                                   }
                                               }));
            analysis.Children.Add(buttons);
            answer = Box(202, true);
            analysis.Children.Add(answer);
            var config = Tab("Konfiguration");
            MeetPanel(config);
            MotionPanel(config);
            var brainOptions = new StackPanel();
            BrainPanel(brainOptions);
            var brainSection = new Expander { Header = "Second Brain · Quellen und RAG-Chat", Content = brainOptions,
                                               Margin = new Thickness(5) };
            brainSection.Expanded += (s, e) => RefreshBrain();
            config.Children.Add(brainSection);
            JevPanel(config);
            ExplorePanel(config);
            VoiceSettings(config);
            MagicPanel(config);
            config.Children.Add(Label("Sichtfeld · Breite × Höhe in Pixeln"));
            buttons = Row();
            width = Box(42, false);
            height = Box(42, false);
            width.Width = 105;
            height.Width = 105;
            width.Text = "640";
            height.Text = "320";
            buttons.Children.Add(width);
            buttons.Children.Add(Label(" × "));
            buttons.Children.Add(height);
            config.Children.Add(buttons);
            var motionActions = Row();
            motionActions.Children.Add(Btn("Speichern", () =>
                                                        {
                                                            if (Save())
                                                                note.Text = "Für " + names[id] + " gespeichert.";
                                                        }));
            motionActions.Children.Add(
                Chip("Sichtfeld um mich zeigen", () => BeginScope(true), "Vorschau ohne Aufnahme"));
            config.Children.Add(motionActions);
            config.Children.Add(Label("OCR-Sprache"));
            language = new ComboBox { ItemsSource = new[] { "Deutsch + Englisch", "Deutsch", "Englisch" },
                                      SelectedIndex = 0, Margin = new Thickness(5) };
            config.Children.Add(language);
            config.Children.Add(Label("Antwortlänge"));
            detail = new ComboBox { ItemsSource = new[] { "Standard", "Kurz", "Ausführlich" }, SelectedIndex = 0,
                                    Margin = new Thickness(5) };
            config.Children.Add(detail);
            vision =
                new CheckBox { IsChecked = true, Content = "Beim Lesen zusätzlich Vision Decision nutzen", Margin = new Thickness(5) };
            useJev = !File.Exists(Config + ".local-only");
            jev = new CheckBox { Content = "TypeSafe Jev · manuelle Bildentscheidung (Cloud)",
                                 IsChecked = useJev, Margin = new Thickness(5) };
            config.Children.Add(jev);
            config.Children.Add(Label("Jev erhält bei Analyse und Bildchat den gewählten Ausschnitt. Erkundung und freie Bildantwort bleiben lokal. Für rein lokale Verarbeitung Jev ausschalten und speichern."));
            config.Children.Add(Label("Lokales Bildmodell · Chat und lokale Entscheidungen"));
            visionPicker = new ComboBox {
                ItemsSource = visionNames,
                SelectedIndex = visionModel, Margin = new Thickness(5) };
            config.Children.Add(visionPicker);
            config.Children.Add(Label("llama.cpp bevorzugt die Radeon. Basalt benötigt eine aktive Dockweave-Sitzung auf der RTX. Kein automatischer Wechsel bei Basalt."));
            config.Children.Add(Label("Der lokale Bildchat sieht den Ausschnitt bei jeder Frage, solange die Vorschau sichtbar ist. Entfernen beendet den Bildkontext."));
            config.Children.Add(vision);
            config.Children.Add(Chip("Diagnoseordner öffnen", OpenDiagnostics,
                                     "Lokale Originalbilder und OCR-Ergebnisse · Schalter im Tray"));
            config.Children.Add(Label("Strg+Alt+L liest einmalig den markierten Bereich per Tesseract im lokalen " +
                                      "Ubuntu-Hub. Strg+Alt+X beendet das Folgen. Vision ordnet den Bildtyp ein. " +
                                      "Strg+Alt+S übergibt die Bildpixel an das lokale Chatmodell sowie an Vision Decision und OCR."));
            try
            {
                if (File.Exists(Config))
                {
                    var saved = Json().Deserialize<int[]>(File.ReadAllText(Config));
                    w=saved[0]; h=saved[1];
                    width.Text = saved[0].ToString();
                    height.Text = saved[1].ToString();
                    language.SelectedIndex = saved[2];
                    detail.SelectedIndex = saved[3];
                    vision.IsChecked = saved[4] == 1;
                }
            }
            catch
            {
                note.Text = "Einstellungen prüfen.";
            }
            committed=Values();
        }
        bool Save()
        {
            if (!int.TryParse(width.Text, out w) || !int.TryParse(height.Text, out h) || w < 100 || w > 1600 ||
                h < 40 || h > 1000 || language.SelectedIndex < 0 || detail.SelectedIndex < 0)
            {
                note.Text = "Breite 100–1600, Höhe 40–1000 Pixel. Bitte Auswahl prüfen.";
                return false;
            }
            try
            {
                if (mode != modePicker.SelectedIndex)
                {
                    pinned = false;
                    nextLurk = DateTime.MinValue;
                }
                mode = modePicker.SelectedIndex;
                center = centerPicker.SelectedIndex;
                lead = (int)leadPicker.Value;
                bool nextJev = jev.IsChecked == true;
                if (nextJev) File.Delete(Config + ".local-only");
                else File.WriteAllText(Config + ".local-only", "local");
                if (nextJev != useJev) pictureSurface = null;
                useJev = nextJev;
                visionModel = visionPicker.SelectedIndex;
                magic = magicPicker.SelectedIndex;
                autoMagic = magicAuto.IsChecked == true;
                autoSpeak = speakChoice.IsChecked == true;
                var values=Values();
                values[9]=navigator;
                int previousLive = liveModel;
                if (!exploring) liveModel = liveSwitch.SelectedIndex;
                try { StoreSettings(values); SaveJev(); }
                catch { liveModel = previousLive; throw; }
                return true;
            }
            catch
            {
                note.Text = "Speichern fehlgeschlagen.";
                return false;
            }
        }
        string Tail(string value)
        {
            return value.Length <= 4000 ? value : value.Substring(value.Length - 4000);
        }
        async void Ask(bool analyze)
        {
            if (working)
                return;
            if (!analyze && pendingPng != null)
            {
                await SendPicture(pendingPng, false);
                return;
            }
            string text = (analyze ? source : draft).Text.Trim();
            if (text.Length == 0)
            {
                note.Text = "Bitte Text eingeben.";
                return;
            }
            bool choose=!analyze && AutoCast;
            var body = new { message = analyze ? text : StageQuestion(text)+(choose?ChooseGuests:""), mode = analyze ? "analysis" : "chat",
                             history = analyze ? new object[0] : history.ToArray(),
                             style = new[] { "normal", "brief", "deep" }[detail.SelectedIndex] };
            working = true;
            note.Text = names[id] + " denkt nach …";
            React("review");
            try
            {
                string reply = await Task.Run(() => Call("chat", id, body));
                if (analyze)
                {
                    answer.Text = reply;
                    ReadReply(true);
                }
                else
                {
                    if(choose)ApplyChoice(text,ref reply);
                    Remember(text, text, reply, text);
                }
                note.Text = "Antwort erhalten.";
                React("waving");
            }
            catch
            {
                note.Text = "Keine Antwort. Ubuntu-Hub und Modell prüfen.";
                React("failed");
            }
            finally
            {
                working = false;
            }
        }
        public async void Scan(D.Rectangle rect, string image)
        {
            Quick(true, true);
            working = true;
            words.Clear();
            locate.IsEnabled = false;
            ClearTail();
            source.Clear();
            answer.Clear();
            lastFocus = aim;
            captureRect = rect;
            captured = DateTime.UtcNow;
            source.IsReadOnly = true;
            bool classify = vision.IsChecked == true;
            note.Text = "Lese den Ausschnitt …";
            string lang = new[] { "deu+eng", "deu", "eng" }[language.SelectedIndex];
            try
            {
                try
                {
                    var layout = new List<Word>();
                    source.Text = await Task.Run(() => Call("ocr", id, new { image = image, language = lang }, layout));
                    var upload = UploadSize(rect.Size);
                    if (upload != rect.Size)
                        foreach (var word in layout)
                        {
                            word.x = (int)Math.Round(word.x * (double)rect.Width / upload.Width);
                            word.y = (int)Math.Round(word.y * (double)rect.Height / upload.Height);
                        }
                    words = layout;
                    note.Text = source.Text.Length > 0 ? "Text vor dem Senden prüfen." : "Kein Text erkannt.";
                }
                catch
                {
                    note.Text = "OCR nicht verfügbar. Ubuntu-Hub und Tesseract prüfen.";
                }
                locate.IsEnabled = words.Count > 0;
                if (locate.IsEnabled && !hidden && !reading && following == null &&
                    ((DeskVisible && tabs.SelectedIndex == 1) || (Compact && quickAnalysis.IsVisible)))
                    Locate();
                if (classify)
                {
                    var labels =
                        new Dictionary<string, string> { { "code", "Quellcode" },      { "dialog", "Dialog" },
                                                         { "table", "Tabelle" },       { "text", "Text" },
                                                         { "error", "Fehlermeldung" }, { "other", "Sonstiges" } };
                    answer.Text = "Vision prüft den Bildtyp …";
                    string value = "";
                    try
                    {
                        value = await ClassifyImage(image);
                    }
                    catch
                    {
                    }
                    answer.Text = visionStatus + (labels.ContainsKey(value) ? " · " + labels[value]
                                                                                 : " · Keine sichere Zuordnung");
                }
            }
            finally
            {
                working = false;
                source.IsReadOnly = false;
            }
        }
    }
}
