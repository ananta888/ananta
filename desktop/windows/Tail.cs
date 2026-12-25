using System;
using System.Windows;
using System.Windows.Controls;
using System.Runtime.InteropServices;
using System.Windows.Media;
using System.Collections.Generic;

using F = System.Windows.Forms;
using D = System.Drawing;

partial class Trio
{
    [DllImport("user32.dll")]
    static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    static Window tailWindow;
    static Pet pointing;
    static DateTime expires;
    static readonly Color[] tints = { Color.FromRgb(96, 184, 55), Color.FromRgb(54, 130, 220),
                                      Color.FromRgb(186, 134, 235) };
    static void ClearTail()
    {
        pointing = null;
        if (tailWindow != null)
        {
            tailWindow.Close();
            tailWindow = null;
        }
    }

    // Only the visual extension is click-through. Its tip uses physical screen coordinates.
    class TailVisual : FrameworkElement
    {
        public Point start, end;
        public int id;
        public bool found;
        protected override void OnRender(DrawingContext dc)
        {
            Vector delta = end - start;
            if (delta.Length < 12)
                return;
            var unit = delta;
            unit.Normalize();
            Vector normal = new Vector(-unit.Y, unit.X);
            var shape = new StreamGeometry();
            var a = start + .34 * delta + normal * 28;
            var b = start + .65 * delta - normal * 18;
            using (var g = shape.Open())
            {
                g.BeginFigure(start + normal * 8, true, true);
                g.BezierTo(a + normal * 7, b + normal * 4, end, true, true);
                g.BezierTo(b - normal * 4, a - normal * 7, start - normal * 8, true, true);
            }
            var tint = tints[id];
            var fill = new LinearGradientBrush(tint, Color.FromRgb(218, 255, 221), 35);
            dc.DrawGeometry(fill, new Pen(Brushes.DarkSlateGray, 1.3), shape);
            var ring = new Pen(new SolidColorBrush(tint), 2.5);
            dc.DrawEllipse(null, new Pen(Brushes.Black, 4), end, found ? 11 : 6, found ? 11 : 6);
            dc.DrawEllipse(null, ring, end, found ? 11 : 6, found ? 11 : 6);
            if (found)
                dc.DrawEllipse(Brushes.White, new Pen(Brushes.Black, 1), end, 2.5, 2.5);
        }
    }

    partial class Pet
    {
        TextBox desired;
        D.Point aim, lastFocus;
        D.Rectangle captureRect;
        List<Word> words = new List<Word>();
        Button locate;
        DateTime captured;
        public class Word
        {
            public string label { get; set; }
            public int x { get; set; }
            public int y { get; set; }
            public int line { get; set; }
        }
        static readonly HashSet<string> likely = new HashSet<string>(StringComparer.OrdinalIgnoreCase) {
            "OK",      "Weiter",   "Speichern", "Öffnen",    "Anmelden",  "Suchen", "Einstellungen", "Konfiguration",
            "Details", "Starten",  "Zurück",    "Abbrechen", "Schließen", "Next",   "Save",          "Open",
            "Search",  "Settings", "Cancel",    "Back",      "Close",     "Login"
        };
        static string Clean(string s)
        {
            return (s ?? "").Trim(' ', '.', ':', '[', ']', '(', ')', '»', '›', '→', '|');
        }
        public static Word PickTarget(List<Word> items, string query, D.Rectangle rect, D.Point focus)
        {
            var tokens = query.Trim().Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            Word best = null;
            double distance = double.MaxValue;
            for (int i = 0; i < items.Count; i++)
            {
                var first = items[i];
                var last = first;
                if (tokens.Length == 0 && !likely.Contains(Clean(first.label)))
                    continue;
                bool match = true;
                for (int j = 0; j < tokens.Length; j++)
                {
                    if (i + j >= items.Count)
                    {
                        match = false;
                        break;
                    }
                    last = items[i + j];
                    if (first.line != last.line ||
                        !String.Equals(Clean(last.label), Clean(tokens[j]), StringComparison.OrdinalIgnoreCase))
                    {
                        match = false;
                        break;
                    }
                }
                if (!match)
                    continue;
                int px = rect.Left + (first.x + last.x) / 2, py = rect.Top + (first.y + last.y) / 2;
                if (!rect.Contains(px, py))
                    continue;
                double d = Math.Pow(focus.X - px, 2) + Math.Pow(focus.Y - py, 2);
                if (d < distance)
                {
                    distance = d;
                    best = new Word { x = px, y = py, label = tokens.Length == 0 ? first.label : query.Trim() };
                }
            }
            return best;
        }

        public void CheckTail()
        {
            aim = new D.Point(-5000, -5000);
            x = -5150;
            y = -5090;
            DrawTail(true);
            if ((GetWindowLong(Handle(tailWindow), -20) & 0x20) == 0)
                throw new Exception("Tail must pass clicks through.");
            ClearTail();
        }
        void DrawTail(bool found)
        {
            var start = new Point(x / scale + diameter * .5, y / scale + diameter * .74);
            var end = new Point(aim.X / scale, aim.Y / scale);
            if (Math.Abs(start.X - end.X) > 1900 || Math.Abs(start.Y - end.Y) > 1400)
            {
                if (tailWindow != null)
                    tailWindow.Hide();
                return;
            }
            if (tailWindow == null)
            {
                tailWindow = new Window { Topmost = true,
                                          ShowInTaskbar = false,
                                          AllowsTransparency = true,
                                          Background = Brushes.Transparent,
                                          WindowStyle = WindowStyle.None,
                                          ShowActivated = false,
                                          ResizeMode = ResizeMode.NoResize,
                                          Content = new TailVisual(),
                                          IsHitTestVisible = false };
                var handle = new System.Windows.Interop.WindowInteropHelper(tailWindow).EnsureHandle();
                SetWindowLong(handle, -20, GetWindowLong(handle, -20) | 0x20 | 0x8000000);
            }
            var v = (TailVisual)tailWindow.Content;
            double left = Math.Min(start.X, end.X) - 44, top = Math.Min(start.Y, end.Y) - 44;
            tailWindow.Left = left;
            tailWindow.Top = top;
            tailWindow.Width = Math.Abs(start.X - end.X) + 88;
            tailWindow.Height = Math.Abs(start.Y - end.Y) + 88;
            v.start = new Point(start.X - left, start.Y - top);
            v.end = new Point(end.X - left, end.Y - top);
            v.found = found;
            v.id = id;
            v.InvalidateVisual();
            if (!tailWindow.IsVisible)
            {
                tailWindow.Show();
                if (win.IsVisible)
                    SetWindowPos(Handle(tailWindow), Handle(win), 0, 0, 0, 0, 0x13);
            }
        }
        void Locate()
        {
            if ((DateTime.UtcNow - captured).TotalSeconds > 45)
            {
                note.Text = "Ausschnitt veraltet. Bitte erneut lesen.";
                return;
            }
            ClearTail();
            if (following != null || reading || hidden)
                return;
            var choice = PickTarget(words, desired.Text, captureRect, lastFocus);
            if (choice == null)
            {
                note.Text = "Kein Zieltext gefunden. Gib die sichtbare Beschriftung ein.";
                return;
            }
            pointing = this;
            expires = DateTime.UtcNow.AddSeconds(9);
            aim = new D.Point(choice.x, choice.y);
            var b = F.Screen.FromPoint(aim).WorkingArea;
            bool right = aim.X < b.Left + b.Width / 2;
            x = tx = right ? aim.X + size * .58 : aim.X - size * 1.58;
            y = ty = Math.Max(b.Top, Math.Min(aim.Y - size * .72, b.Bottom - size));
            Place();
            if (desk.IsVisible)
            {
                double edge = right ? b.Right / scale - desk.ActualWidth - 8 : b.Left / scale + 8;
                if (right ? edge < (x + size) / scale : edge + desk.ActualWidth > x / scale)
                    edge = right ? b.Right / scale - desk.ActualWidth : b.Left / scale;
                desk.Left = edge;
                desk.Top = Math.Max(b.Top / scale, (b.Top + b.Height / 2) / scale - desk.ActualHeight / 2);
            }
            DockBubble();
            React("idle");
            DrawTail(true);
            note.Text = "Klickvorschlag aus der Aufnahme: „" + choice.label + "“ · kein automatischer Klick.";
        }
    }
}
