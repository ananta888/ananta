using System;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

using D = System.Drawing;
using F = System.Windows.Forms;

partial class Trio
{
    enum SelectionState
    {
        Follow,
        Press,
        Drag,
        Ready,
        Cancelled
    }
    static SelectionState selection;
    static D.Point anchor, pointer;
    static D.Rectangle monitor;
    static Window choices;
    static TextBlock sizeHint;
    static StackPanel choiceButtons;
    static bool escapeBound;
    static bool Selecting
    {
        get {
            return selection == SelectionState.Drag || selection == SelectionState.Ready;
        }
    }
    [DllImport("user32.dll")] static extern void mouse_event(uint flags, uint x, uint y, uint data, UIntPtr extra);
    [DllImport("user32.dll")]
    static extern IntPtr WindowFromPoint(D.Point p);
    static IntPtr pressedWindow;

    static D.Rectangle SelectionBox(D.Point start, D.Point end, D.Rectangle bounds)
    {
        int x = Math.Max(bounds.Left, Math.Min(bounds.Right, end.X));
        int y = Math.Max(bounds.Top, Math.Min(bounds.Bottom, end.Y));
        return D.Rectangle.FromLTRB(Math.Min(start.X, x), Math.Min(start.Y, y), Math.Max(start.X, x),
                                    Math.Max(start.Y, y));
    }
    static bool BeyondSlop(D.Point start, D.Point end)
    {
        return Math.Abs(start.X - end.X) >= 6 || Math.Abs(start.Y - end.Y) >= 6;
    }
    static bool ValidSize(D.Rectangle box)
    {
        return box.Width >= 12 && box.Height >= 12;
    }

    // Delay the native click until the gesture is known. Only a stationary user click is replayed.
    static bool RightGesture(int msg, IntPtr data)
    {
        if (msg != 0x204 && msg != 0x205 && msg != 0x200)
            return false;
        if (msg == 0x200 && selection != SelectionState.Press && selection != SelectionState.Drag)
            return false;
        if ((Marshal.ReadInt32(data, 12) & 1) != 0)
            return false;
        var pt = new D.Point(Marshal.ReadInt32(data), Marshal.ReadInt32(data, 4));
        if (msg == 0x204)
        {
            if (F.Control.ModifierKeys != F.Keys.None || bar.IsMouseOver || (choices != null && choices.IsMouseOver))
                return false;
            if (selection == SelectionState.Ready)
                ResetSelection();
            pressedWindow = WindowFromPoint(pt);
            selection = SelectionState.Press;
            anchor = pointer = pt;
            monitor = F.Screen.FromPoint(pt).Bounds;
            escapeBound = RegisterHotKey(Handle(bar), 85, 0x4000, 0x1B);
            return true;
        }
        if (selection == SelectionState.Cancelled && msg == 0x205)
        {
            ResetSelection();
            return true;
        }
        if (selection != SelectionState.Press && selection != SelectionState.Drag)
            return false;
        pointer = pt;
        if (selection == SelectionState.Press && BeyondSlop(anchor, pt))
            selection = SelectionState.Drag;
        if (msg == 0x200)
            return false;
        if (selection == SelectionState.Press)
        {
            ResetSelection();
            if (pressedWindow != IntPtr.Zero && pressedWindow == WindowFromPoint(pt))
            {
                mouse_event(0x0008, 0, 0, 0, UIntPtr.Zero);
                mouse_event(0x0010, 0, 0, 0, UIntPtr.Zero);
            }
            return true;
        }
        area = SelectionBox(anchor, pointer, monitor);
        if (!ValidSize(area))
        {
            ResetSelection();
            return true;
        }
        selection = SelectionState.Ready;
        original = area;
        int ticket = ++revision;
        if (following.autoMagic && following.magic != 4)
            outline.Dispatcher.BeginInvoke(new Action(() => {
                if (ticket != revision) return;
                DrawSelection();
                Refine(following.magic);
            }));
        return true;
    }
    static void ResetSelection()
    {
        if (escapeBound && bar != null)
            UnregisterHotKey(Handle(bar), 85);
        revision++;
        if (refining && outline != null) outline.Show();
        refining = false;
        escapeBound = false;
        selection = SelectionState.Follow;
        if (choices != null)
        {
            choices.Close();
            choices = null;
        }
        if (outline != null && following != null)
            outline.Background = Brushes.Transparent;
    }
    static void CancelSelection()
    {
        bool held = selection == SelectionState.Drag || selection == SelectionState.Press;
        ResetSelection();
        if (held)
            selection = SelectionState.Cancelled;
    }
    static void DrawSelection()
    {
        if (refining || !Selecting || following == null ||
            (selection == SelectionState.Ready && choices != null && choiceButtons.Visibility == Visibility.Visible))
            return;
        if (selection == SelectionState.Drag)
            area = SelectionBox(anchor, pointer, monitor);
        ClearTail();
        foreach (var p in pets)
            if (p.win.IsVisible)
                p.win.Hide();
        outline.Background = new SolidColorBrush(Color.FromArgb(25, 36, 224, 171));
        outline.Left = area.Left / scale - 2;
        outline.Top = area.Top / scale - 2;
        outline.Width = area.Width / scale + 4;
        outline.Height = area.Height / scale + 4;
        if (choices == null)
        {
            sizeHint = Label("");
            sizeHint.VerticalAlignment = VerticalAlignment.Center;
            choiceButtons = Row();
            strategy = new ComboBox { ItemsSource = strategies, SelectedIndex = following.magic, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(3) };
            choiceButtons.Children.Add(strategy);
            var magicButton = Btn("Magisch", () => Refine(strategy.SelectedIndex));
            magicButton.ToolTip = "Lokal bis zu 128 px um die ursprüngliche Auswahl prüfen";
            choiceButtons.Children.Add(magicButton);
            choiceButtons.Children.Add(Btn("Original", () => Refine(4)));
            choiceButtons.Children.Add(Btn("Senden", () => ReadArea(true)));
            choiceButtons.Children.Add(Btn("Lesen", ReadArea));
            choiceButtons.Children.Add(Btn("Neu", CancelSelection));
            var strip = Row();
            strip.Children.Add(sizeHint);
            strip.Children.Add(choiceButtons);
            choices =
                new Window { Topmost = true,
                             ShowInTaskbar = false,
                             AllowsTransparency = true,
                             Background = Brushes.Transparent,
                             ShowActivated = false,
                             WindowStyle = WindowStyle.None,
                             ResizeMode = ResizeMode.NoResize,
                             SizeToContent = SizeToContent.WidthAndHeight,
                             Content =
                                 new Border { Child = strip, Background = Brushes.White, BorderBrush = Brushes.Teal,
                                              BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10),
                                              Padding = new Thickness(5, 2, 5, 2) } };
        }
        bool done = selection == SelectionState.Ready;
        sizeHint.Text = area.Width + " × " + area.Height + " px" + (escapeBound ? "   ·   Esc" : "");
        choiceButtons.Visibility = done ? Visibility.Visible : Visibility.Collapsed;
        var element = (FrameworkElement)choices.Content;
        element.Measure(new Size(double.PositiveInfinity, double.PositiveInfinity));
        var s = element.DesiredSize;
        choices.Left = Math.Max(monitor.Left / scale + 3,
                                Math.Min(monitor.Right / scale - s.Width - 3, area.Right / scale - s.Width));
        double y = area.Bottom / scale + 7;
        if (y + s.Height > monitor.Bottom / scale)
            y = Math.Max(monitor.Top / scale + 3, area.Top / scale - s.Height - 7);
        choices.Top = y;
        if (!choices.IsVisible)
            choices.Show();
    }
    static D.Size UploadSize(D.Size raw)
    {
        double ratio = Math.Min(1, Math.Min(1600.0 / raw.Width, 1000.0 / raw.Height));
        return new D.Size(Math.Max(1, (int)Math.Round(raw.Width * ratio)),
                          Math.Max(1, (int)Math.Round(raw.Height * ratio)));
    }
    static void TestSelection()
    {
        CheckMagic();
        var bounds = new D.Rectangle(-1920, -200, 1920, 1080);
        var a = new D.Point(-1000, 400);
        var b = new D.Point(-1500, -120);
        var expected = new D.Rectangle(-1500, -120, 500, 520);
        if (SelectionBox(a, b, bounds) != expected || SelectionBox(b, a, bounds) != expected ||
            SelectionBox(a, new D.Point(100, 950), bounds).Bottom != bounds.Bottom ||
            BeyondSlop(a, new D.Point(-999, 397)) || !BeyondSlop(a, b) || ValidSize(new D.Rectangle(0, 0, 11, 45)) ||
            UploadSize(new D.Size(3840, 2160)) != new D.Size(1600, 900))
            throw new Exception("Free selection geometry");
        if (SelectionBox(new D.Point(a.X, b.Y), new D.Point(b.X, a.Y), bounds) != expected ||
            SelectionBox(new D.Point(b.X, a.Y), new D.Point(a.X, b.Y), bounds) != expected)
            throw new Exception("Inverted corners");
        following = pets[0];
        outline = new Window();
        monitor = new D.Rectangle(-10500, -10500, 1000, 1000);
        anchor = new D.Point(-10300, -10200);
        pointer = new D.Point(-9800, -9900);
        selection = SelectionState.Drag;
        DrawSelection();
        if (area.Width != 500 || area.Height != 300 || choiceButtons.Visibility != Visibility.Collapsed)
            throw new Exception("Dragging");
        selection = SelectionState.Ready;
        DrawSelection();
        if (choiceButtons.Visibility != Visibility.Visible || choices == null)
            throw new Exception("Selection commands");
        CancelSelection();
        if (Selecting || choices != null)
            throw new Exception("Cancel selection");
        selection = SelectionState.Drag;
        CancelSelection();
        if (selection != SelectionState.Cancelled)
            throw new Exception("Cancelled release");
        ResetSelection();
        outline.Close();
        outline = null;
        following = null;
    }
}
