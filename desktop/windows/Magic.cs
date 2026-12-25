using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Threading.Tasks;
using D = System.Drawing;

partial class Trio
{
    static readonly string[] strategies = { "1 · Adaptiv", "2 · Textblock", "3 · Rahmen", "4 · Zeile", "Original" };
    static int revision;
    static bool refining;
    static ComboBox strategy;
    static D.Rectangle original;
    partial class Pet
    {
        public int magic;
        public bool autoMagic;
        ComboBox magicPicker;
        CheckBox magicAuto;
        void MagicPanel(StackPanel config)
        {
            config.Children.Add(Label("Magische Auswahl · empfohlene Reihenfolge"));
            magicPicker = new ComboBox { ItemsSource = strategies, SelectedIndex = magic, Margin = new Thickness(5) };
            config.Children.Add(magicPicker);
            magicAuto = new CheckBox { Content = "Nach dem Ziehen automatisch anpassen", IsChecked = autoMagic,
                                       Margin = new Thickness(5) };
            config.Children.Add(magicAuto);
            config.Children.Add(Label("Adaptiv vergleicht Text und Rahmen. Die Vorschau prüft lokal bis zu 128 px um " +
                                      "deine Auswahl. Erst Senden oder Lesen übergibt den sichtbaren Ausschnitt."));
        }
    }
    static void ShowBox(D.Rectangle box, string message)
    {
        area = box;
        choiceButtons.Visibility = Visibility.Collapsed;
        DrawSelection();
        sizeHint.Text = message + " · " + area.Width + " × " + area.Height;
    }
    static async void Refine(int mode)
    {
        if (selection != SelectionState.Ready || refining || following == null)
            return;
        int ticket = ++revision;
        var seed = original;
        if (mode == 4)
        {
            ShowBox(seed, "Original");
            return;
        }
        var bounds = monitor;
        var scan = D.Rectangle.Intersect(
            bounds, D.Rectangle.Inflate(seed, Math.Min(128, 40 + seed.Width / 3), Math.Min(96, 28 + seed.Height / 3)));
        if ((long)scan.Width * scan.Height > 3000000 || scan == bounds)
        {
            ShowBox(seed, "Kleiner wählen");
            return;
        }
        refining = true;
        choices.Hide();
        outline.Hide();
        var result = seed;
        string label = "Original";
        try
        {
            await Task.Delay(95);
            if (ticket != revision)
                return;
            result = await Task.Run(() =>
                                    {
                                        using (var bmp = new D.Bitmap(scan.Width, scan.Height))
                                        {
                                            using (var g = D.Graphics.FromImage(bmp))
                                                g.CopyFromScreen(scan.Location, D.Point.Empty, scan.Size);
                                            return Suggest(bmp, scan, seed, mode);
                                        }
                                    });
            if (result != seed)
                label = "Angepasst";
        }
        catch (Exception)
        {
            label = "Unverändert";
        }
        finally
        {
            if (ticket == revision)
            {
                refining = false;
                outline.Show();
                ShowBox(result, label);
            }
        }
    }
    // Project local luminance transitions onto lines and axis-aligned borders.
    static D.Rectangle Suggest(D.Bitmap bmp, D.Rectangle scan, D.Rectangle seed, int mode)
    {
        int w = bmp.Width, h = bmp.Height;
        var pixels = new int[w * h];
        var data = bmp.LockBits(new D.Rectangle(0, 0, w, h), D.Imaging.ImageLockMode.ReadOnly,
                                D.Imaging.PixelFormat.Format32bppArgb);
        try
        {
            for (int y = 0; y < h; y++)
                Marshal.Copy(IntPtr.Add(data.Scan0, y * data.Stride), pixels, y * w, w);
        }
        finally
        {
            bmp.UnlockBits(data);
        }
        var box = seed;
        box.Offset(-scan.X, -scan.Y);
        var rows = new int[h];
        var cols = new int[w];
        var runs = new int[w];
        int span = 0;
        var ink = new bool[w * h];
        var density = new int[h];
        for (int i = 0; i < pixels.Length; i++)
        {
            int v = pixels[i];
            pixels[i] = ((v >> 16 & 255) * 3 + (v >> 8 & 255) * 6 + (v & 255)) / 10;
            int x = i % w, y = i / w;
            if (x == 0 || y == 0)
                continue;
            int dx = Math.Abs(pixels[i] - pixels[i - 1]), dy = Math.Abs(pixels[i] - pixels[i - w]);
            span = dy >= 24 && x >= box.Left && x < box.Right ? span + 1 : 0;
            runs[x] = dx >= 24 && y >= box.Top && y < box.Bottom ? runs[x] + 1 : 0;
            rows[y] = Math.Max(rows[y], span);
            cols[x] = Math.Max(cols[x], runs[x]);
            if (dx >= 42 && x >= box.Left && x < box.Right)
                density[y]++;
            ink[i] = dx >= 42;
        }
        int cx = box.Left + box.Width / 2, cy = box.Top + box.Height / 2;
        int l = cx, r = cx, t = cy, b = cy;
        while (l > 0 && cols[l] < box.Height * .55)
            l--;
        while (r < w && cols[r] < box.Height * .55)
            r++;
        while (t > 0 && rows[t] < box.Width * .55)
            t--;
        while (b < h && rows[b] < box.Width * .55)
            b++;
        var panel = D.Rectangle.FromLTRB(l, t, r, b);
        bool frame =
            l > 0 && r < w && t > 0 && b < h && panel.Width >= box.Width * .65 && panel.Height >= box.Height * .65;
        var lines = new List<D.Rectangle>();
        for (int y = 1; y < h; y++)
        {
            if (density[y] < 3)
                continue;
            int top = y;
            while (y + 1 < h && (density[y + 1] >= 3 || (y + 2 < h && density[y + 2] >= 3)))
                y++;
            if (y - top < 3 || y - top > 68)
                continue;
            int start = -1, end = -1;
            for (int x = 1; x <= w; x++)
            {
                bool active = false;
                if (x < w)
                    for (int j = top; j <= y; j++)
                        if (ink[j * w + x])
                        {
                            active = true;
                            break;
                        }
                if (active)
                {
                    if (start < 0)
                        start = x;
                    end = x;
                }
                if (start >= 0 && (x == w || x - end > Math.Max(13, (y - top) * 1.6)))
                {
                    if (end - start >= 8 && start < box.Right && end > box.Left)
                        lines.Add(D.Rectangle.FromLTRB(start, top, end + 1, y + 1));
                    start = -1;
                }
            }
        }
        D.Rectangle text = D.Rectangle.Empty;
        double best = double.MaxValue;
        foreach (var line in lines)
        {
            if (!line.IntersectsWith(box))
                continue;
            double score =
                Math.Abs(line.Top + line.Height * .5 - cy) + Math.Max(0, Math.Max(line.Left - cx, cx - line.Right));
            if (score < best)
            {
                best = score;
                text = line;
            }
        }
        if (!text.IsEmpty && mode != 3)
        {
            bool more = true;
            while (more)
            {
                more = false;
                foreach (var line in lines)
                {
                    if (text.Contains(line))
                        continue;
                    int gap = Math.Max(text.Top - line.Bottom, line.Top - text.Bottom);
                    int overlap = Math.Min(text.Right, line.Right) - Math.Max(text.Left, line.Left);
                    if (gap < 0 || gap > Math.Max(8, line.Height) || overlap < Math.Min(line.Width, text.Width) * .28)
                        continue;
                    if (!line.IntersectsWith(box) &&
                        (mode == 0 && box.Height < line.Height * 1.6 || gap > line.Height * .72))
                        continue;
                    text = D.Rectangle.Union(text, line);
                    more = true;
                }
            }
        }
        bool useFrame =
            mode == 2 ||
            (mode == 0 && frame && (text.IsEmpty || box.Height > text.Height * 1.6 || box.Width > text.Width * 1.55));
        var match = useFrame ? (frame ? panel : D.Rectangle.Empty) : text;
        if (match.IsEmpty ||
            (mode == 0 && !useFrame && (match.Width < box.Width * .35 || match.Height < box.Height * .3)))
            return seed;
        match.Inflate(useFrame ? 3 : 6, useFrame ? 3 : 5);
        match.Offset(scan.Location);
        match = D.Rectangle.Intersect(match, scan);
        if (!ValidSize(match) || (long)match.Width * match.Height > Math.Max(12000L, 8L * seed.Width * seed.Height))
            return seed;
        return match;
    }
    static void CheckMagic()
    {
        var scan = new D.Rectangle(-320, 25, 320, 180);
        var seed = new D.Rectangle(-265, 68, 95, 36);
        using (var bmp = new D.Bitmap(320, 180))
        {
            using (var g = D.Graphics.FromImage(bmp))
            {
                g.Clear(D.Color.White);
                if (Suggest(bmp, scan, seed, 0) != seed)
                    throw new Exception("Blank selection");
                g.DrawRectangle(D.Pens.Black, 28, 21, 181, 90);
                for (int y = 45; y < 80; y += 20)
                    for (int x = 48; x < 171; x += 8)
                        g.FillRectangle(D.Brushes.Black, x, y, 4, 12);
            }
            var panel = Suggest(bmp, scan, seed, 2);
            var line = Suggest(bmp, scan, seed, 3);
            var block = Suggest(bmp, scan, seed, 1);
            if (panel.Width < 180 || line.Height >= block.Height || block.Width < 120 || !scan.Contains(panel) ||
                Suggest(bmp, scan, seed, 0) != block)
                throw new Exception("Adaptive selection");
        }
    }
}
