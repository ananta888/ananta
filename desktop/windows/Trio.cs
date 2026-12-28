using System;
using System.IO;
using System.Net;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Runtime.InteropServices;
using System.Reflection;
using System.Collections.Generic;
using System.Threading;
using System.Web.Script.Serialization;
using F = System.Windows.Forms;
using D = System.Drawing;

partial class Trio
{
    [StructLayout(LayoutKind.Sequential)]
    struct Box
    {
        public int l, t, r, b;
    }
    [DllImport("user32.dll")]
    static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    static extern bool GetWindowRect(IntPtr h, out Box r);
    [DllImport("user32.dll")]
    static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")]
    static extern IntPtr GetShellWindow();
    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();
    static F.NotifyIcon tray;
    static List<Pet> pets = new List<Pet>();
    static bool hidden, locked, quiet;
    static int busy;
    static double scale = 1, last;
    static string status = "Verbindung wird geprüft";
    static Random rng = new Random();
    static string[] names = { "Infinity", "Ananta", "Luna" };
    static string[] roles = { "Entdeckerin", "Koordinatorin", "Prüferin" };
    static bool smoke;
    static bool Full(F.Screen screen)
    {
        Box r;
        var h = GetForegroundWindow();
        var b = screen.Bounds;
        return h != IntPtr.Zero && h != GetShellWindow() && !IsZoomed(h) && GetWindowRect(h, out r) && r.l <= b.Left &&
               r.r >= b.Right && r.t <= b.Top && r.b >= b.Bottom;
    }
    static string Read(string path)
    {
        var q = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:5000/" + path);
        q.Proxy = null;
        q.AllowAutoRedirect = false;
        q.Timeout = 1700;
        q.ReadWriteTimeout = 1700;
        using (var res = (HttpWebResponse)q.GetResponse()) using (var reader =
                                                                      new StreamReader(res.GetResponseStream()))
        {
            if (res.StatusCode != HttpStatusCode.OK)
                throw new IOException();
            var buf = new char[32768];
            int n = reader.ReadBlock(buf, 0, buf.Length);
            if (n >= buf.Length)
                throw new IOException();
            return new string(buf, 0, n);
        }
    }
    static int Classify(string json, out double time, out string label)
    {
        var data = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json);
        time = Convert.ToDouble(data["updated_at"]);
        label = Convert.ToString(data["task_class"]);
        if (!Convert.ToBoolean(data["active"]))
            return -1;
        string intent = Convert.ToString(data["intent"]).ToLowerInvariant();
        foreach (string key in new[] { "test", "check", "review", "verify", "audit", "validat" })
            if (intent.Contains(key))
                return 2;
        foreach (string key in new[] { "search", "research", "explore", "discover", "find", "lookup" })
            if (intent.Contains(key))
                return 0;
        return 1;
    }
    static void Poll(object unused)
    {
        if (Interlocked.Exchange(ref busy, 1) != 0)
            return;
        try
        {
            int role = -1;
            double stamp = 0;
            string label = "", s;
            try
            {
                role = Classify(Read("api/task-engine/status"), out stamp, out label);
                s = role < 0 ? "Hub verbunden · Ruhe" : "Letzte Aufgabe · " + names[role] + " · " + label;
            }
            catch
            {
                try
                {
                    var health = new JavaScriptSerializer().DeserializeObject(Read("health?basic=1"));
                    s = health == null ? "Status unbekannt" : "Hub erreichbar · Aufgabenstatus fehlt";
                }
                catch
                {
                    s = "Offline · warte auf Ananta";
                }
            }
            Application.Current.Dispatcher.BeginInvoke(new Action(delegate {
                if (status.StartsWith("Hub") || status.StartsWith("Letzte"))
                    if (s.StartsWith("Offline"))
                        Notify(2, "Verbindung zum Hub unterbrochen", "failed");
                status = s;
                tray.Text = s.Substring(0, Math.Min(62, s.Length));
                if (role >= 0 && stamp > last && last > 0)
                    Notify(role, s, role == 2 ? "review" : role == 0 ? "waving" : "running");
                if (stamp > 0)
                    last = stamp;
            }));
        }
        finally
        {
            Interlocked.Exchange(ref busy, 0);
        }
    }
    static void Notify(int i, string text, string motion)
    {
        pets[i].React(motion);
        if (!quiet && !hidden && pets[i].win.IsVisible)
            tray.ShowBalloonTip(3000, names[i], text, F.ToolTipIcon.Info);
    }
    partial class Pet
    {
        public Window win;
        Image picture = new Image();
        Dictionary<string, List<BitmapSource>> clips = new Dictionary<string, List<BitmapSource>>();
        public int id;
        int frame;
        double x, y, tx, ty;
        bool drag, pinned;
        string action = "idle", clip = "";
        DateTime until, change, avoid, draw;
        int size
        {
            get {
                return (int)Math.Ceiling(diameter * scale);
            }
        }
        public Pet(int i)
        {
            id = i;
            RestoreMotion();
            var assembly = Assembly.GetExecutingAssembly();
            foreach (string key in assembly.GetManifestResourceNames())
            {
                var parts = key.Split('.');
                if (parts[0] != names[i])
                    continue;
                if (!clips.ContainsKey(parts[1]))
                    clips[parts[1]] = new List<BitmapSource>();
                using (var stream = assembly.GetManifestResourceStream(key))
                {
                    var bmp =
                        BitmapFrame.Create(stream, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
                    bmp.Freeze();
                    clips[parts[1]].Add(bmp);
                }
            }
            picture.Source = clips["idle"][0];
            RenderOptions.SetBitmapScalingMode(picture, BitmapScalingMode.HighQuality);
            win = new Window { Width = diameter,
                               Height = diameter,
                               WindowStyle = WindowStyle.None,
                               AllowsTransparency = true,
                               Background = Brushes.Transparent,
                               ShowActivated = false,
                               ShowInTaskbar = false,
                               Topmost = true,
                               ResizeMode = ResizeMode.NoResize,
                               Content = picture,
                               Title = names[i] + " · " + roles[i] };
            win.PreviewMouseWheel += (o, e) =>
            {
                if ((F.Control.ModifierKeys & F.Keys.Control) != 0)
                {
                    Zoom(e.Delta > 0 ? 10 : -10);
                    e.Handled = true;
                }
            };
            win.MouseLeftButtonDown += (o, e) =>
            {
                if (pointing == this)
                    ClearTail();
                var start = F.Cursor.Position;
                drag = true;
                try
                {
                    win.DragMove();
                }
                finally
                {
                    drag = false;
                    x = tx = win.Left * scale;
                    y = ty = win.Top * scale;
                    DockBubble();
                    avoid = DateTime.Now.AddSeconds(3);
                    change = DateTime.Now.AddSeconds(45);
                }
                var end = F.Cursor.Position;
                if (Math.Abs(start.X - end.X) + Math.Abs(start.Y - end.Y) < 5)
                    Quick(false);
            };
            win.MouseRightButtonUp += (o, e) =>
            {
                e.Handled = true;
                if ((F.Control.ModifierKeys & F.Keys.Control) != 0)
                    Open(2);
                else
                    Menu();
            };
            win.MouseEnter += (o, e) =>
            {
                picture.ToolTip = names[id] + " · " + roles[id] + "\n" + status +
                                  "\nKlick · Schnellchat    Rechtsklick · Aktionen\nStrg+Rechtsklick · Konfiguration";
            };
            win.Closing += (o, e) =>
            {
                if (!closing)
                    e.Cancel = true;
            };
            Home();
        }
        public void Home()
        {
            var b = F.Screen.PrimaryScreen.WorkingArea;
            int offset = 0;
            foreach (var p in pets)
                if (p.id < id)
                    offset += p.size + 8;
            x = tx = Math.Max(b.Left, b.Right - 16 - offset - size);
            y = ty = b.Bottom - size - 12;
            Place();
            change = DateTime.Now.AddSeconds(24 + id * 13);
        }
        void Place()
        {
            win.Left = x / scale;
            win.Top = y / scale;
        }
        public void React(string state)
        {
            action = state;
            until = DateTime.Now.AddSeconds(4);
        }
        void Pick(D.Rectangle b, D.Point m)
        {
            double best = -1;
            for (int i = 0; i < 32; i++)
            {
                int u = rng.Next(b.Left + 4, Math.Max(b.Left + 5, b.Right - size - 4)),
                    v = rng.Next(b.Top + 4, Math.Max(b.Top + 5, b.Bottom - size - 4));
                if (i % 4 == 0)
                    v = b.Top + 6;
                if (i % 4 == 1)
                    v = b.Bottom - size - 6;
                if (i % 4 == 2)
                    u = b.Left + 6;
                if (i % 4 == 3)
                    u = b.Right - size - 6;
                double score =
                    Math.Min(500, Math.Abs(u + size / 2 - m.X) + Math.Abs(v + size / 2 - m.Y)) + rng.Next(120);
                foreach (var p in pets)
                    if (p != this && u < p.tx + p.size + 10 && u + size + 10 > p.tx && v < p.ty + p.size + 10 &&
                        v + size + 10 > p.ty)
                        score -= 1000;
                if (score > best)
                {
                    best = score;
                    tx = u;
                    ty = v;
                }
            }
            change = DateTime.Now.AddSeconds(rng.Next(id == 0 ? 25 : 55, id == 0 ? 55 : 100));
        }
        public void Tick(DateTime now, D.Point m)
        {
            if (pointing == this)
            {
                if (DateTime.UtcNow >= expires || hidden)
                    ClearTail();
                else
                {
                    if (!win.IsVisible)
                        win.Show();
                    return;
                }
            }
            if (Compact && !hidden && !reading)
            {
                if (!win.IsVisible)
                    win.Show();
                return;
            }
            if (drag || reading || menuOpen)
                return;
            var screen = F.Screen.FromPoint(new D.Point((int)x + size / 2, (int)y + size / 2));
            var b = screen.WorkingArea;
            if (!smoke && (hidden || (following != this && Full(screen))))
            {
                if (win.IsVisible)
                    win.Hide();
                return;
            }
            if (!win.IsVisible)
                win.Show();
            if (following != this && !b.Contains((int)tx + size / 2, (int)ty + size / 2))
                Home();
            CheckJev(screen);
            bool active = following == this;
            var profile = active && (mode == 0 || mode == 4) ? "follow" : modes[mode];
            var rule = rules.actions[profile + "/" + cursor.state];
            bool roam = ExploreNow && !win.IsMouseOver && (F.Control.ModifierKeys & F.Keys.Control) == 0;
            if (roam)
                rule = Explore(screen, m);
            bool automatic = !roam && rule.kind != "suggest_target" && rule.kind != "no_action";
            if (active)
            {
                if (here)
                {
                    tx = x;
                    ty = y;
                    Track(m);
                }
                else if (!bar.IsMouseOver && (F.Control.ModifierKeys & (F.Keys.Control | F.Keys.Shift)) == 0)
                {
                    Chase(m, now, rule, true);
                    Track(m);
                }
                else
                {
                    tx = x;
                    ty = y;
                }
            }
            else if (Guided && JevMode == 0 && jevSpace != "stay" && !locked && !pinned && CanMoveInWindow && !win.IsMouseOver &&
                     (F.Control.ModifierKeys & F.Keys.Control) == 0)
            {
                // Play only inside the last free area, without polling Jev for each step.
                if (now > change) PlayInJevZone(b);
                rule = rules.actions["explore/open"];
                automatic = true;
            }
            else if (roam)
            { /* Explore already selected the next reachable cell. */
            }
            else if (!locked && !pinned && (F.Control.ModifierKeys & F.Keys.Control) == 0 && !win.IsMouseOver &&
                     rule.kind != "no_action" && CanMoveInWindow)
            {
                if (automatic)
                    Chase(m, now, rule, false);
                else
                {
                    bool near = Math.Abs(m.X - x - size / 2) < size * .74 && Math.Abs(m.Y - y - size / 2) < size * .74;
                    if (near && avoid == default(DateTime))
                        avoid = now.AddMilliseconds(700);
                    if (!near)
                        avoid = default(DateTime);
                    if ((near && now >= avoid) || now > change)
                    {
                        Pick(b, m);
                        if (!near && rng.Next(4) == 0)
                            React("waving");
                        avoid = now.AddSeconds(2);
                    }
                }
            }
            else
            {
                tx = x;
                ty = y;
            }
            double dx = tx - x, dy = ty - y, dist = Math.Sqrt(dx * dx + dy * dy);
            if (dist > 0)
            {
                double speed = rule.kind == "lurk_near" ? .14 : rules.speed_factor;
                double step = automatic ? Math.Min(rule.max_step * 36 * scale, Math.Max(5, dist * speed))
                                        : rule.max_step * 3.6 * scale;
                double f = Math.Min(1, step / dist);
                x += dx * f;
                y += dy * f;
                Place();
            }
            if (active && !here && center == 0 && !bar.IsMouseOver &&
                (F.Control.ModifierKeys & (F.Keys.Control | F.Keys.Shift)) == 0)
                Track(m);
            if (following == this && !here && center != 0)
                DrawTail(false);
            string state = dist > 1 ? (dx < 0 ? "running-left" : "running-right") : now < until ? action : "idle";
            if (!clips.ContainsKey(state))
                state = state == "review" ? "running" : "idle";
            if (clip != state)
            {
                clip = state;
                frame = 0;
                draw = now;
            }
            if (now >= draw)
            {
                var frames = clips[state];
                picture.Source = frames[frame++ % frames.Count];
                draw = now.AddMilliseconds(state == "idle" ? (frame % frames.Count == 0 ? 2600 : 155) : 125);
            }
        }
    }
    static bool closing;
    static void Add(F.ContextMenu menu, string label, Action fn)
    {
        menu.MenuItems.Add(label, (o, e) => fn());
    }
    [STAThread]
    static int Main(string[] args)
    {
        SetProcessDPIAware();
        LoadRules();
        var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        using (var g = D.Graphics.FromHwnd(IntPtr.Zero)) scale = g.DpiX / 96.0;
        if (args.Length > 0 && args[0] == "--test-meet-pairing-ui")
        {
            app.Dispatcher.BeginInvoke(new Action(async () =>
            {
                int code=0;
                try
                {
                    for(int i=0;i<3;i++)
                    {
                        string snake=names[i],room="room-000000000000000001";
                        bool signedIn=false,linked=false,opened=false;
                        var view=new MeetPairingView(snake,request=>{
                            var json=Json().Deserialize<Dictionary<string,object>>(Json().Serialize(request));string op=Convert.ToString(json["op"]);
                            if(op=="login_start")return new Dictionary<string,object>{{"verificationUrl","https://keycloak.ananta.de/realms/ananta/device?user_code=synthetic"},{"interval",1}};
                            if(op=="login_poll")signedIn=true;
                            if(op=="unlink")linked=false;
                            if(op=="connect")linked=Convert.ToString(json["role"])==snake&&Convert.ToString(json["roomId"])==room;
                            var links=new Dictionary<string,string>();if(linked)links[snake]=room;
                            return new Dictionary<string,object>{{"signedIn",signedIn},{"display","Synthetic owner"},{"rooms",new[]{new Dictionary<string,object>{{"roomId",room},{"title","Synthetic room"}}}},{"links",links},{"connections",new[]{new Dictionary<string,object>{{"roomId",room},{"state","online"}}}}};
                        },url=>opened=ValidKeycloakVerification(url));
                        var window=new Window{Title=snake+" Test Meet",Content=view.Root,ShowActivated=false,Width=480,Height=550};window.Show();
                        for(int n=0;n<40&&!view.Login.IsEnabled;n++)await System.Threading.Tasks.Task.Delay(100);
                        view.Login.RaiseEvent(new RoutedEventArgs(System.Windows.Controls.Button.ClickEvent));
                        for(int n=0;n<60&&!view.Rooms.IsEnabled;n++)await System.Threading.Tasks.Task.Delay(100);
                        if(!opened||!signedIn||view.Rooms.Items.Count!=1)code=2;
                        view.Rooms.SelectedIndex=0;
                        view.Connect.RaiseEvent(new RoutedEventArgs(System.Windows.Controls.Button.ClickEvent));
                        for(int n=0;n<40&&!view.Unlink.IsEnabled;n++)await System.Threading.Tasks.Task.Delay(100);
                        if(!linked||view.Connections.Children.Count!=1||!view.Unlink.IsEnabled)code=3;
                        view.Unlink.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
                        for(int n=0;n<40&&!view.Refresh.IsEnabled;n++)await System.Threading.Tasks.Task.Delay(100);
                        if(linked||view.Unlink.IsEnabled||view.Connections.Children.Count!=0)code=4;
                        window.Close();
                    }
                }
                catch{code=10;}
                closing=true;app.Shutdown(code);
            }));
            return app.Run();
        }
        if (args.Length > 0 && args[0] == "--test-hub")
            return HubTest();
        if (args.Length > 0 && (args[0] == "--test-picture" || args[0] == "--test-live"))
        {
            app.Dispatcher.BeginInvoke(new Action(async () =>
                                                  {
                                                      try
                                                      {
                                                          int code = 0;
                                                          if (args[0] == "--test-live")
                                                          {
                                                              string profile = args.Length > 1 ? args[1] : null;
                                                              for (int i = 0; i < 3 && code == 0; i++)
                                                                  code = await new Pet(i).TestLive(profile);
                                                          }
                                                          else code = await new Pet(0).TestPictureChat();
                                                          closing = true;
                                                          app.Shutdown(code);
                                                      }
                                                      catch
                                                      {
                                                          closing = true;
                                                          app.Shutdown(10);
                                                      }
                                                  }));
            return app.Run();
        }
        bool testing = args.Length > 0 && args[0] == "--test";
        bool first;
        using (var mutex = new Mutex(true, "Local\\AnantaTrioCompanion1" + testing, out first))
        {
            if (!first)
                return 0;
            for (int i = 0; i < 3; i++)
                pets.Add(new Pet(i));
            if (testing)
            {
                SelfTest();
                double t;
                string l;
                return Classify("{\"active\":true,\"updated_at\":5,\"task_class\":\"hybrid\",\"intent\":\"review\"}",
                                out t, out l) == 2 &&
                               t == 5
                           ? 0
                           : 1;
            }
            smoke = args.Length > 0 && args[0] == "--smoke";
            var menu = new F.ContextMenu();
            foreach (var p in pets)
            {
                var item = p;
                Add(menu, names[p.id] + " · Chat", () => item.Quick(false));
            }
            Add(menu, "Konfiguration · alle drei", () => pets[1].Open(2));
            Add(menu, "Live · alle stoppen", StopJev);
            explorationItem = new F.MenuItem("Erkundung für alle drei erlauben …", (sender, e) => ToggleExplore());
            menu.MenuItems.Add(explorationItem);
            Add(menu, "Erkundungskarte leeren",
                () =>
                {
                    if (exploring)
                        ForgetMap();
                });
            Add(menu, "Status anzeigen", () => tray.ShowBalloonTip(4000, "Ananta", status, F.ToolTipIcon.Info));
            Add(menu, "Alle ein- oder ausblenden", () => ToggleHidden());
            Add(menu, "Bewegung pausieren / fortsetzen", () => locked = !locked);
            Add(menu, "Zurück zum Hauptmonitor",
                () =>
                {
                    foreach (var p in pets)
                        p.Home();
                    hidden = false;
                });
            Add(menu, "Meldungen an / aus", () => quiet = !quiet);
            DiagnosticsMenu(menu);
            Add(menu, "Beenden",
                () =>
                {
                    DisableShortcut();
                    closing = true;
                    app.Shutdown();
                });
            using (tray = new F.NotifyIcon { Icon = D.SystemIcons.Information, Text = "Ananta · Desktop-Trio",
                                             Visible = true,
                                             ContextMenu = menu }) using (var poll = new Timer(Poll, null, 500, 10000))
            {
                tray.DoubleClick += (o, e) => ToggleHidden();
                var timer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(40) };
                timer.Tick += (o, e) =>
                {
                    var now = DateTime.Now;
                    foreach (var p in pets) { p.PlaceMeter(); p.MeetTick(); }
                    if (Selecting)
                    {
                        DrawSelection();
                        return;
                    }
                    if (selection == SelectionState.Press)
                        return;
                    var m = F.Cursor.Position;
                    cursor.Observe(m, now);
                    foreach (var p in pets)
                        p.Tick(now, m);
                };
                if (smoke)
                {
                    int ticks = 0;
                    timer.Tick += (o, e) =>
                    {
                        if (++ticks == 4)
                        {
                            foreach (var p in pets)
                                if (!p.win.IsVisible)
                                    Environment.Exit(3);
                            pets[2].React("review");
                        }
                        if (ticks == 45)
                        {
                            DisableShortcut();
                            closing = true;
                            app.Shutdown();
                        }
                    };
                }
                if (!smoke) StartLink();
                if (args.Length > 0 && (args[0] == "--meet" || args[0] == "--meet-avatar"))
                {
                    pets[1].OpenMeetPairing();
                    if (args[0] == "--meet-avatar") pets[1].JoinVideo();
                }
                else if (args.Length > 0 && args[0] == "--settings")
                    pets[1].Open(2);
                timer.Start();
                using (var keep = KeepUbuntu())
                {
                    app.Run();
                    if (keep != null)
                        keep.StandardInput.Close();
                }
                tray.Visible = false;
            }
        }
        return 0;
    }
}
