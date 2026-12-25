using System;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Data;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using F = System.Windows.Forms;
using D = System.Drawing;

partial class Trio
{
    // Active only while following. Drag coordinates stay local and transient.
    delegate IntPtr MouseProc(int code, IntPtr msg, IntPtr data);
    static readonly MouseProc shortcut = FollowShortcut;
    static IntPtr shortcutHandle;
    static bool inShortcut;
    [DllImport("user32.dll")]
    static extern IntPtr SetWindowsHookEx(int type, MouseProc callback, IntPtr module, uint thread);
    [DllImport("user32.dll")]
    static extern bool UnhookWindowsHookEx(IntPtr handle);
    [DllImport("user32.dll")]
    static extern IntPtr CallNextHookEx(IntPtr handle, int code, IntPtr msg, IntPtr data);
    [DllImport("kernel32.dll")]
    static extern IntPtr GetModuleHandle(string name);
    static IntPtr FollowShortcut(int code, IntPtr msg, IntPtr data)
    {
        if (code >= 0 && following != null && !closing)
        {
            if (RightGesture(msg.ToInt32(), data))
                return new IntPtr(1);
            if (msg.ToInt32() == 0x204 && F.Control.ModifierKeys == F.Keys.Control)
            {
                inShortcut = true;
                return new IntPtr(1);
            }
            if (msg.ToInt32() == 0x205 && inShortcut)
            {
                inShortcut = false;
                var pet = following;
                pet.win.Dispatcher.BeginInvoke(new Action(() =>
                                                          {
                                                              if (following == pet)
                                                                  pet.Open(2);
                                                          }));
                return new IntPtr(1);
            }
        }
        return CallNextHookEx(shortcutHandle, code, msg, data);
    }
    static void DisableShortcut()
    {
        if (shortcutHandle != IntPtr.Zero)
            UnhookWindowsHookEx(shortcutHandle);
        shortcutHandle = IntPtr.Zero;
        inShortcut = false;
    }

    partial class Pet
    {
        Window bubble;
        StackPanel quickChat, quickAnalysis;
        TextBox quickInput, quickLog, quickSource, quickAnswer;
        Button chatTab, analysisTab;
        Border bubbleCard;
        bool resume;
        bool Compact
        {
            get {
                return bubble != null && bubble.IsVisible;
            }
        }
        static SolidColorBrush Ink(byte r, byte g, byte b)
        {
            return new SolidColorBrush(Color.FromRgb(r, g, b));
        }
        static Button Chip(string label, Action action, string hint)
        {
            var b = Btn(label, action);
            b.ToolTip = hint;
            b.FontSize = 12;
            b.FontWeight = FontWeights.SemiBold;
            b.Padding = new Thickness(8, 5, 8, 5);
            b.Background = Ink(227, 242, 236);
            b.Foreground = Ink(13, 72, 65);
            return b;
        }
        static TextBox Mirror(TextBox original, double height, bool editable)
        {
            var box = new TextBox { Height = height,
                                    FontSize = 14,
                                    Padding = new Thickness(7, 5, 7, 5),
                                    Margin = new Thickness(2, 3, 2, 3),
                                    VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
                                    TextWrapping = TextWrapping.Wrap,
                                    AcceptsReturn = true,
                                    MaxLength = 4000,
                                    Foreground = Ink(13, 51, 59),
                                    Background = editable ? Brushes.White : Ink(241, 248, 245),
                                    BorderBrush = Ink(195, 218, 211),
                                    BorderThickness = new Thickness(editable ? 1 : 0) };
            box.SetBinding(TextBox.TextProperty,
                           new Binding("Text") { Source = original,
                                                 Mode = editable ? BindingMode.TwoWay : BindingMode.OneWay,
                                                 UpdateSourceTrigger = UpdateSourceTrigger.PropertyChanged });
            box.SetBinding(TextBox.IsReadOnlyProperty,
                           new Binding("IsReadOnly") { Source = original, Mode = BindingMode.OneWay });
            return box;
        }
        void MakeBubble()
        {
            var stack = new StackPanel();
            bubbleCard = new Border { Child = stack,
                                      Background = Brushes.White,
                                      Padding = new Thickness(10, 8, 10, 9),
                                      BorderBrush = Ink(89, 154, 139),
                                      BorderThickness = new Thickness(1),
                                      CornerRadius = new CornerRadius(17) };
            bubble = new Window { Title = names[id] + " · Schnellansicht",
                                  Width = 350,
                                  SizeToContent = SizeToContent.Height,
                                  WindowStyle = WindowStyle.None,
                                  ResizeMode = ResizeMode.NoResize,
                                  Topmost = true,
                                  ShowInTaskbar = false,
                                  AllowsTransparency = true,
                                  Background = Brushes.Transparent,
                                  Content = bubbleCard,
                                  FontFamily = new FontFamily("Segoe UI") };
            bubble.Closing += (s, e) =>
            {
                if (!closing)
                {
                    e.Cancel = true;
                    Dismiss();
                }
            };
            bubble.PreviewKeyDown += (s, e) =>
            {
                if (e.Key == Key.Escape)
                {
                    e.Handled = true;
                    Dismiss();
                }
            };
            var head = Row();
            var name = Label(names[id]);
            name.FontSize = 14;
            name.FontWeight = FontWeights.Bold;
            name.Width = 66;
            head.Children.Add(name);
            chatTab = Chip("Chat", () => SelectQuick(false), "Kurzchat");
            analysisTab = Chip("Analyse", () => SelectQuick(true), "Text und Bildschirmausschnitt");
            head.Children.Add(chatTab);
            head.Children.Add(analysisTab);
            head.Children.Add(Chip("⚙", () => Open(2), "Konfiguration"));
            head.Children.Add(Chip("↗", () => Open(quickAnalysis.IsVisible ? 1 : 0), "Im großen Fenster öffnen"));
            head.Children.Add(Chip("×", Dismiss, "Schließen · Esc"));
            stack.Children.Add(head);
            quickChat = new StackPanel();
            stack.Children.Add(quickChat);
            quickLog = Mirror(log, 118, false);
            quickChat.Children.Add(quickLog);
            quickLog.TextChanged += (s, e) =>
            {
                quickLog.Visibility = quickLog.Text.Length == 0 ? Visibility.Collapsed : Visibility.Visible;
                quickLog.ScrollToEnd();
            };
            quickInput = Mirror(draft, 56, true);
            quickInput.ToolTip = "Enter sendet · Umschalt+Enter für neue Zeile";
            quickInput.PreviewKeyDown += (s, e) =>
            {
                if (e.Key == Key.Enter && Keyboard.Modifiers != ModifierKeys.Shift)
                {
                    e.Handled = true;
                    Ask(false);
                }
            };
            quickChat.Children.Add(PictureRow(true));
            if (pendingPng != null)
                SetPicture(pendingPng, preview.Source as System.Windows.Media.Imaging.BitmapSource);
            EnableImagePaste(quickInput);
            quickChat.Children.Add(quickInput);
            quickChat.Children.Add(VoiceRow(false));
            var actions = Row();
            actions.Children.Add(Btn("Senden", () => Ask(false)));
            actions.Children.Add(Chip("+ Bild", PastePicture, "Screenshot aus Zwischenablage einfügen · Strg+V"));
            actions.Children.Add(Chip("Maus folgen", Follow, "Ausschnitt auswählen"));
            actions.Children.Add(Chip("Prüfen",
                                      () =>
                                      {
                                          if (!working)
                                          {
                                              source.Text = Tail(log.Text);
                                              answer.Clear();
                                              SelectQuick(true);
                                          }
                                      },
                                      "Chat zur Analyse übernehmen"));
            quickChat.Children.Add(actions);
            quickAnalysis = new StackPanel();
            stack.Children.Add(quickAnalysis);
            quickSource = Mirror(source, 76, true);
            quickSource.ToolTip = "Text eingeben oder den gelesenen Ausschnitt prüfen";
            quickAnswer = Mirror(answer, 94, false);
            quickAnswer.TextChanged += (s, e) => quickAnswer.Visibility =
                quickAnswer.Text.Length > 0 ? Visibility.Visible : Visibility.Collapsed;
            quickAnalysis.Children.Add(quickSource);
            quickAnalysis.Children.Add(VoiceRow(true));
            quickAnalysis.Children.Add(quickAnswer);
            actions = Row();
            actions.Children.Add(Btn("Analysieren", () => Ask(true)));
            actions.Children.Add(Chip("Im Chat",
                                      () =>
                                      {
                                          if (working)
                                              return;
                                          string context = (source.Text + "\n" + answer.Text).Trim();
                                          if (context.Length > 0)
                                              draft.Text = Tail(draft.Text + "\n" + context).Trim();
                                          SelectQuick(false);
                                          quickInput.CaretIndex = quickInput.Text.Length;
                                      },
                                      "Text als Entwurf in den Chat übernehmen"));
            actions.Children.Add(Chip("Maus folgen", Follow, "Neuen Ausschnitt auswählen"));
            quickAnalysis.Children.Add(actions);
            var info = Label("");
            info.FontSize = 11;
            info.MaxHeight = 48;
            info.SetBinding(TextBlock.TextProperty, new Binding("Text") { Source = note });
            stack.Children.Add(info);
            win.LocationChanged += (s, e) => DockBubble();
            bubble.SizeChanged += (s, e) => DockBubble();
        }
        void SelectQuick(bool analysis)
        {
            quickChat.Visibility = analysis ? Visibility.Collapsed : Visibility.Visible;
            quickAnalysis.Visibility = analysis ? Visibility.Visible : Visibility.Collapsed;
            quickLog.Visibility = log.Text.Length > 0 ? Visibility.Visible : Visibility.Collapsed;
            quickAnswer.Visibility = answer.Text.Length > 0 ? Visibility.Visible : Visibility.Collapsed;
            foreach (var b in new[] { chatTab, analysisTab })
            {
                bool active = b == (analysis ? analysisTab : chatTab);
                b.Background = active ? Ink(8, 105, 87) : Ink(227, 242, 236);
                b.Foreground = active ? Brushes.White : Ink(13, 72, 65);
            }
            if (analysis)
                quickSource.Focus();
            else
            {
                quickInput.Focus();
                quickLog.ScrollToEnd();
            }
        }
        void DockBubble()
        {
            if (!Compact)
                return;
            double px = win.Left, py = win.Top;
            if (double.IsNaN(px) || double.IsNaN(py))
                return;
            var bounds =
                F.Screen.FromPoint(new D.Point((int)(px * scale) + size / 2, (int)(py * scale) + size / 2)).WorkingArea;
            double left = bounds.Left / scale + 6, right = bounds.Right / scale - 6;
            double top = bounds.Top / scale + 6, bottom = bounds.Bottom / scale - 6;

            bool onRight = px + diameter - 4 + bubble.Width <= right;
            bubble.Left =
                Math.Max(left, Math.Min(right - bubble.Width, onRight ? px + diameter - 4 : px - bubble.Width + 4));
            bubble.Top =
                Math.Max(top, Math.Min(bottom - bubble.ActualHeight, py + diameter * .5 - bubble.ActualHeight * .5));
            bool above = bubble.Top + bubble.ActualHeight * .5 < py + diameter * .5;
            bubbleCard.CornerRadius = onRight
                                          ? (above ? new CornerRadius(17, 17, 17, 3) : new CornerRadius(3, 17, 17, 17))
                                          : (above ? new CornerRadius(17, 17, 3, 17) : new CornerRadius(17, 3, 17, 17));
        }
        public void HideQuick()
        {
            if (Compact)
                bubble.Hide();
            resume = false;
        }
        void Dismiss()
        {
            bool again = resume;
            HideQuick();
            if (pointing == this)
                ClearTail();
            change = DateTime.Now.AddSeconds(12);
            avoid = DateTime.Now.AddSeconds(2);
            if (again && !hidden && !closing && following == null && !working)
                BeginScope(here);
        }
        public void Quick(bool analysis, bool fromCapture = false)
        {
            bool again = following == this || fromCapture || resume;
            Stop();
            if (page == null)
                Build();
            if (bubble == null)
                MakeBubble();
            if (DeskVisible)
                desk.Hide();
            hidden = false;
            resume = again;
            tx = x;
            ty = y;
            SelectQuick(analysis);
            if (!win.IsVisible)
                win.Show();
            if (!Compact)
            {
                bubble.Left = x / scale;
                bubble.Top = y / scale;
                bubble.Show();
                DockBubble();
                if (SystemParameters.ClientAreaAnimation)
                    bubble.BeginAnimation(UIElement.OpacityProperty,
                                          new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(140)));
            }
            bubble.Activate();
            SelectQuick(analysis);
        }
        public void CheckQuick()
        {
            MakeBubble();
            SelectQuick(false);
            quickInput.Text = "Test";
            if (draft.Text != "Test")
                throw new Exception("Draft binding");
            SelectQuick(true);
            source.Text = "Ausschnitt";
            if (quickSource.Text != source.Text || quickChat.Visibility != Visibility.Collapsed)
                throw new Exception("Analysis binding");
        }
    }
}
