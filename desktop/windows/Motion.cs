using System;
using System.IO;
using System.Reflection;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using F = System.Windows.Forms;
using D = System.Drawing;

partial class Trio
{
    // Compiled by Ananta's DslEvaluator; the UI tick never invokes WSL or a model.
    public class ActionRule
    {
        public string kind { get; set; }
        public int max_step { get; set; }
    }
    public class Rules
    {
        public Dictionary<string, ActionRule> actions { get; set; }
        public double speed_factor { get; set; }
        public int follow_distance { get; set; }
        public int linger_distance { get; set; }
        public int lurk_threshold_px { get; set; }
        public double lurk_idle_seconds { get; set; }
        public int lurk_update_interval_ms { get; set; }
    }
    static Rules rules;
    static readonly string[] modes = { "play", "follow", "predict", "lurk", "still" };
    static readonly string[] labels = { "Spielerisch", "Maus folgen", "Vorhersage", "Lauern", "Still" };
    static void LoadRules()
    {
        using (var reader =
                   new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("motion-table.json")))
            rules = Json().Deserialize<Rules>(reader.ReadToEnd());
    }
    class CursorMotion
    {
        D.Point last;
        double vx, vy;
        int consistent;
        DateTime sampled, lastMove;
        public string state = "idle";
        public void Observe(D.Point point, DateTime now)
        {
            double dt = (now - sampled).TotalMilliseconds;
            int dx = point.X - last.X, dy = point.Y - last.Y;
            if (dt <= 0 || dt > 200 || Math.Abs(dx) > 500 || Math.Abs(dy) > 500)
            {
                vx = vy = 0;
                consistent = 0;
                state = "idle";
                lastMove = now;
            }
            else if (Math.Abs(dx) + Math.Abs(dy) <= rules.lurk_threshold_px)
            {
                vx *= .52;
                vy *= .52;
                if ((now - lastMove).TotalMilliseconds > 100)
                {
                    consistent = 0;
                    vx = vy = 0;
                    state = "moving";
                }
                if ((now - lastMove).TotalSeconds >= rules.lurk_idle_seconds)
                    state = "idle";
            }
            else
            {
                double dot = vx * dx + vy * dy;
                bool aligned = dot > 0 && dot * dot > .65 * (vx * vx + vy * vy) * (dx * dx + dy * dy);
                consistent = aligned ? Math.Min(6, consistent + 1) : 1;
                double amount = aligned ? .45 : 1;
                vx += amount * (dx / dt - vx);
                vy += amount * (dy / dt - vy);
                lastMove = now;
                state = consistent >= 3 ? "steady" : "moving";
            }
            sampled = now;
            last = point;
        }
        public D.Point Ahead(int milliseconds, D.Rectangle b)
        {
            if (state != "steady")
                return last;
            double distance = Math.Sqrt(vx * vx + vy * vy) * milliseconds;
            double duration = milliseconds * Math.Min(1, 180 / Math.Max(.1, distance));
            return new D.Point(Math.Max(b.Left, Math.Min(b.Right - 1, last.X + (int)Math.Round(vx * duration))),
                               Math.Max(b.Top, Math.Min(b.Bottom - 1, last.Y + (int)Math.Round(vy * duration))));
        }
    }
    static readonly CursorMotion cursor = new CursorMotion();
    static void CheckMotion()
    {
        var track = new CursorMotion();
        var t = DateTime.UtcNow;
        var b = new D.Rectangle(-1920, 0, 1920, 1080);
        for (int i = 0; i < 6; i++)
            track.Observe(new D.Point(-500 + i * 24, 400), t.AddMilliseconds(40 * i));
        if (track.Ahead(150, b).X != -290 || rules.actions["predict/" + track.state].kind != "fast_target")
            throw new Exception("Prediction");
        track.Observe(new D.Point(-408, 400), t.AddMilliseconds(240));
        if (track.Ahead(150, b).X != -408 || track.state != "moving")
            throw new Exception("Turn reset");
        track.Observe(new D.Point(-408, 400), t.AddSeconds(3));
        if (track.state != "idle" || rules.actions["predict/idle"].kind != "lurk_near")
            throw new Exception("Idle");
    }
    partial class Pet
    {
        int percent = 100, mode = 0, center = 1, lead = 160;
        double diameter
        {
            get {
                return 114 * percent / 100.0;
            }
        }
        bool here;
        DateTime nextLurk;
        Slider sizePicker, leadPicker;
        ComboBox modePicker, centerPicker;
        TextBlock modeInfo;
        static int Value(int[] data, int index, int min, int max, int fallback)
        {
            return data != null && data.Length > index && data[index] >= min && data[index] <= max ? data[index]
                                                                                                   : fallback;
        }
        // The original desktop format reserves ID 4 for "off". Keep it
        // stable when extending the model list so saved opt-outs stay off.
        static int LiveStorageId(int index)
        {
            return index == visionKeys.Length ? 4 : index >= 4 ? index + 1 : index;
        }
        void ApplyMotion(int[] data)
        {
            percent = Value(data, 5, 50, 225, 100);
            mode = Value(data, 6, 0, 4, 0);
            center = Value(data, 7, 0, 2, 1);
            lead = Value(data, 8, 60, 320, 160);
            autoSpeak = Value(data,13,0,1,0)==1;
            int stored = Value(data, 14, 0, visionKeys.Length, DefaultLiveModel);
            liveModel = stored == 4 ? visionKeys.Length : stored > 4 ? stored - 1 : stored;
            visionModel = Value(data, 12, 0, visionKeys.Length - 1, 0);
            magic = Value(data, 10, 0, 4, 0);
            autoMagic = Value(data, 11, 0, 1, 0) == 1;
            navigator = Value(data, 9, 0, routes.Length - 1, 0);
        }
        void RestoreMotion()
        {
            try
            {
                if (!File.Exists(Config))
                    return;
                var data = Json().Deserialize<int[]>(File.ReadAllText(Config));
                ApplyMotion(data);
            }
            catch
            { /* Corrupt preferences must not prevent startup. */
            }
        }
        public void CheckPreferences()
        {
            ApplyMotion(new[] { 640, 320, 0, 0, 0 });
            if (visionKeys[liveModel] != "inkling")
                throw new Exception("Legacy exploration default");
            if (autoSpeak || magic != 0 || autoMagic || visionModel != 0 || navigator != 0 || mode != 0 || percent != 100 || lead != 160 || center != 1)
                throw new Exception("Legacy profile");
            ApplyMotion(new[] { 640, 320, 0, 0, 0, 50 + id * 75, id, 0, 120, id + 1, 2, 1, 1, 1 });
            if (!autoSpeak || magic != 2 || !autoMagic || visionModel != 1 || navigator != id + 1 || mode != id || percent != 50 + id * 75 || lead != 120)
                throw new Exception("Pet profile");
            ApplyMotion(new[] { 640, 320, 0, 0, 0, 100, 0, 1, 160, 0, 0, 0, 2, 0 });
            if (visionKeys[visionModel] != "qwen4")
                throw new Exception("Qwen4 profile");
            ApplyMotion(new[] { 640, 320, 0, 0, 0, 100, 0, 1, 160, 0, 0, 0, 3, 0, 0 });
            if (visionKeys[visionModel] != "basalt" || visionKeys[liveModel] != "qwen")
                throw new Exception("Basalt profile");
            var saved = new int[15];
            saved[12] = 4;
            saved[14] = 4;
            ApplyMotion(saved);
            if (liveEnabled || LiveStorageId(liveModel) != 4 || visionKeys[visionModel] != "nanbeige")
                throw new Exception("Saved exploration opt-out");
            saved[14] = 5;
            ApplyMotion(saved);
            if (!liveEnabled || visionKeys[liveModel] != "nanbeige" || LiveStorageId(liveModel) != 5)
                throw new Exception("Nanbeige exploration");
            ResizePet(225);
            if (win.Width != 256.5)
                throw new Exception("Large size");
            ResizePet(50);
            if (win.Height != 57)
                throw new Exception("Small size");
            outline = new Window();
            here = true;
            Track(D.Point.Empty);
            if (!area.Contains((int)x + size / 2, (int)y + size / 2))
                throw new Exception("Scope");
            outline.Close();
            outline = null;
            here = false;
        }
        void ResizePet(int value)
        {
            double midX = x + size * .5, midY = y + size * .5;
            percent = Math.Min(225, Math.Max(50, value));
            win.Width = win.Height = diameter;
            var bounds = F.Screen.FromPoint(new D.Point((int)midX, (int)midY)).WorkingArea;
            x = tx = Math.Max(bounds.Left, Math.Min(bounds.Right - size, midX - size * .5));
            y = ty = Math.Max(bounds.Top, Math.Min(bounds.Bottom - size, midY - size * .5));
            Place();
            DockBubble();
            if (pointing == this)
                DrawTail(true);
        }
        void Zoom(int delta)
        {
            if (page == null)
                Build();
            sizePicker.Value = Math.Max(50, Math.Min(225, (int)sizePicker.Value + delta));
            Save();
        }
        void MotionPanel(StackPanel config)
        {
            var value = Label("");
            config.Children.Add(value);
            sizePicker = new Slider { Minimum = 50,      Maximum = 225,
                                      TickFrequency = 5, IsSnapToTickEnabled = true,
                                      Value = percent,   Margin = new Thickness(9, 4, 9, 8) };
            value.Text = "Größe · " + percent + " %    (Strg + Mausrad)";
            sizePicker.ValueChanged += (s, e) =>
            {
                value.Text = "Größe · " + (int)e.NewValue + " %    (Strg + Mausrad)";
                ResizePet((int)e.NewValue);
            };
            config.Children.Add(sizePicker);
            config.Children.Add(Label("Bewegung · wird sofort übernommen"));
            modePicker = new ComboBox { ItemsSource = labels, SelectedIndex = mode, Margin = new Thickness(5) };
            config.Children.Add(modePicker);
            modeInfo = Label("");
            config.Children.Add(modeInfo);
            var horizon = Label("Vorschau · " + lead + " ms");
            leadPicker = new Slider { Minimum = 60,       Maximum = 320,
                                      TickFrequency = 20, IsSnapToTickEnabled = true,
                                      Value = lead,       Margin = new Thickness(9, 3, 9, 4) };
            leadPicker.ValueChanged += (s, e) => horizon.Text = "Vorschau · " + (int)e.NewValue + " ms";
            config.Children.Add(horizon);
            config.Children.Add(leadPicker);
            config.Children.Add(Label("Sichtfeld beim Folgen · Mittelpunkt"));
            centerPicker = new ComboBox { ItemsSource = new[] { "Schlange", "Mauszeiger", "Vorhergesagter Mauspunkt" },
                                          SelectedIndex = center, Margin = new Thickness(5) };
            config.Children.Add(centerPicker);
            Action describe = () =>
            {
                modeInfo.Text = new[] {
                    "Erkundet freie Stellen und weicht der Maus aus.", "Bleibt mit Abstand am Mauszeiger.",
                    "Schätzt bei gleichmäßiger Bewegung die nächste Position. Beim Abbiegen setzt die Prognose aus.",
                    "Nähert sich ruhig und wartet in der Nähe.", "Bleibt am Platz, bis du die Figur verschiebst."
                }[modePicker.SelectedIndex];
                horizon.Visibility = leadPicker.Visibility =
                    modePicker.SelectedIndex == 2 || centerPicker.SelectedIndex == 2 ? Visibility.Visible
                                                                                     : Visibility.Collapsed;
            };
            modePicker.SelectionChanged += (s, e) =>
            {
                describe();
                int n = modePicker.SelectedIndex;
                if (n < 0 || n == mode || committed == null) return;
                int[] next = (int[])committed.Clone();
                next[6] = n;
                try { StoreSettings(next); }
                catch { modePicker.SelectedIndex = mode; note.Text = "Modus konnte nicht gespeichert werden."; return; }
                mode = n;
                ApplyModeChange();
            };
            centerPicker.SelectionChanged += (s, e) => describe();
            describe();
        }
        void ApplyModeChange()
        {
            pinned = false;
            nextLurk = DateTime.MinValue;
            jevAdviceMode = -1;
            tx = x; ty = y;
            change = DateTime.MinValue;
            if (jevOn) ShowJev();
        }
        bool CanMoveInWindow { get { return !DeskVisible || tabs.SelectedIndex == 2; } }
        void SetMode(int n)
        {
            if (page == null)
                Build();
            if (following == this)
                Stop();
            modePicker.SelectedIndex = n;
            if (Save())
            {
                pinned = false;
                change = DateTime.Now.AddSeconds(2);
                nextLurk = DateTime.MinValue;
            }
        }
        void Chase(D.Point point, DateTime now, ActionRule rule, bool active)
        {
            var b = F.Screen.FromPoint(point).WorkingArea;
            bool slow = rule.kind == "lurk_near";
            if (slow && now < nextLurk && b.Contains((int)tx + size / 2, (int)ty + size / 2))
                return;
            if (slow)
                nextLurk = now.AddMilliseconds(rules.lurk_update_interval_ms);
            var target = rule.kind == "fast_target" ? cursor.Ahead(lead, b) : point;
            int gap = (int)((slow ? rules.linger_distance : rules.follow_distance) * 7 * scale);
            bool directed = Guided && jevView.Contains(target) && jevSpace != "stay";
            if (Guided && JevMode == 3 && jevSpace == "stay" && b.Contains((int)x + size/2, (int)y + size/2)
                && Math.Abs(target.X-x-size/2) + Math.Abs(target.Y-y-size/2) < gap + 3*size)
            {
                tx = x; ty = y;
                return;
            }
            int side = directed ? (jevSpace.EndsWith("left") ? -1 : 1) : (!active && id == 1 ? -1 : 1);
            if (target.X + gap + size > b.Right)
                side = -1;
            if (target.X - gap - size < b.Left)
                side = 1;
            double goalX = side > 0 ? target.X + gap : target.X - gap - size;
            double goalY = target.Y - size * .68 + (!active && id == 2 ? size * 1.14 : 0);
            if (directed)
            {
                int offset = Math.Max(6, gap / 3);
                goalY = jevSpace.StartsWith("top") ? target.Y - size - offset : target.Y + offset;
            }
            else if (!active && id == 2 && goalY + size > b.Bottom)
                goalY = target.Y - size * 1.75;
            goalX = Math.Max(b.Left, Math.Min(b.Right - size, goalX));
            goalY = Math.Max(b.Top, Math.Min(b.Bottom - size, goalY));
            if (!active)
            {
                foreach (var other in pets)
                {
                    if (other == this || other.id > id && following != other)
                        continue;
                    if (goalX >= other.tx + other.size + 6 || goalX + size + 6 <= other.tx ||
                        goalY >= other.ty + other.size + 6 || goalY + size + 6 <= other.ty)
                        continue;
                    double below = other.ty + other.size + 8;
                    goalY = below + size <= b.Bottom ? below : Math.Max(b.Top, other.ty - size - 8);
                }
            }
            if (slow && Math.Abs(goalX - x) + Math.Abs(goalY - y) < size * .42)
                return;
            tx = goalX;
            ty = goalY;
            if (!b.Contains((int)x + size / 2, (int)y + size / 2))
            {
                x = tx;
                y = ty;
                Place();
            }
        }
    }
}
