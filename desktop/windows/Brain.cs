using System;
using System.IO;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;

partial class Trio
{
    partial class Pet
    {
        Window brainWindow;
        CheckBox fullText, semantic;
        TextBlock brainStatus;
        Button brainChat;
        int brainSelection = 1;
        string BrainFile { get { return Config + ".rag"; } }
        bool InBrain { get { return brainWindow != null && brainWindow.IsVisible; } }
        string BrainLabel
        {
            get { return new[] { "Aus", "FTS5", "LightRAG", "FTS5 + LightRAG" }[brainSelection]; }
        }
        void BrainPanel(StackPanel config)
        {
            config.Children.Add(Label("Second Brain · " + names[id] + " · lokaler Brief-Tresor"));
            int saved;
            try
            {
                if (File.Exists(BrainFile))
                    brainSelection = int.TryParse(File.ReadAllText(BrainFile), out saved) && saved >= 0 && saved <= 3 ? saved : 0;
            }
            catch { brainSelection = 0; }
            var options = Row();
            fullText = new CheckBox { Content = "Volltext · FTS5", IsChecked = (brainSelection & 1) != 0,
                                      Margin = new Thickness(5) };
            semantic = new CheckBox { Content = "Semantisch · LightRAG", IsChecked = (brainSelection & 2) != 0,
                                      Margin = new Thickness(5) };
            options.Children.Add(fullText);
            options.Children.Add(semantic);
            config.Children.Add(options);
            var actions = Row();
            brainChat = Btn("Mit " + names[id] + " chatten", () => ShowSecondBrain());
            brainChat.IsEnabled = brainSelection != 0;
            actions.Children.Add(brainChat);
            actions.Children.Add(Btn("Status prüfen", RefreshBrain));
            actions.Children.Add(Btn("Tresor öffnen", () =>
            {
                try
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("wsl.exe",
                        "-d Ubuntu --cd ~ --exec bash Projekte/Ananta/second-brain-pilot/letters/open.sh")
                        { UseShellExecute = false, CreateNoWindow = true });
                }
                catch { brainStatus.Text = "Lokalen Tresor in Ubuntu öffnen."; }
            }));
            config.Children.Add(actions);
            brainStatus = Label("Auswahl gilt sofort für den separaten Chat. Ohne Haken ist er aus.");
            config.Children.Add(brainStatus);
            config.Children.Add(Label("Nur ausgewählte Treffer des Tresors gehen an das lokale Qwen3 4B. Beim Wechsel der Quellen oder Schließen des Chats endet der Verlauf."));
            fullText.Click += (s,e) => ChangeBrain();
            semantic.Click += (s,e) => ChangeBrain();
        }
        void ChangeBrain()
        {
            int value = (fullText.IsChecked == true ? 1 : 0) | (semantic.IsChecked == true ? 2 : 0);
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(BrainFile));
                File.WriteAllText(BrainFile, value.ToString());
            }
            catch
            {
                fullText.IsChecked = (brainSelection & 1) != 0;
                semantic.IsChecked = (brainSelection & 2) != 0;
                brainStatus.Text = "RAG-Auswahl konnte nicht gespeichert werden.";
                return;
            }
            if (brainSelection != value && brainWindow != null) brainWindow.Close();
            brainSelection = value;
            brainChat.IsEnabled = value != 0;
            RefreshBrain();
        }
        async void RefreshBrain()
        {
            if (brainStatus == null) return;
            if (brainSelection == 0) { brainStatus.Text = "Second Brain aus"; return; }
            int selected = brainSelection;
            brainStatus.Text = "Prüfe lokalen Tresor …";
            string text;
            try { text = await Task.Run(() => Call("brain_chat", id, new { status = true })); }
            catch { text = "Lokaler Tresor nicht erreichbar."; }
            if (selected == brainSelection) brainStatus.Text = text;
        }
        public Window ShowSecondBrain(bool activate = true)
        {
            if (page == null) Build();
            if (brainSelection == 0) { Open(2); return null; }
            if (brainWindow != null)
            {
                brainWindow.WindowState = WindowState.Normal;
                brainWindow.Activate();
                return brainWindow;
            }
            var window = new Window { Title = names[id] + " · Second Brain · " + BrainLabel, Width = 660, Height = 560,
                MinWidth = 470, MinHeight = 340, Background = Ink(248,252,250),
                WindowStartupLocation = WindowStartupLocation.CenterScreen, ShowActivated = activate };
            var box = new DockPanel { Margin = new Thickness(14) };
            var head = Label(names[id] + " · " + BrainLabel + " · Qwen3 4B lokal\nPrivater Chat · Live-Aufnahmen pausieren. OCR und Fristen am Original prüfen.");
            DockPanel.SetDock(head,Dock.Top);
            box.Children.Add(head);
            var foot = new DockPanel { Margin = new Thickness(0,8,0,0) };
            var query = new TextBox { MaxLength = 500, Padding = new Thickness(8), TextWrapping = TextWrapping.Wrap,
                                        MaxHeight = 90, VerticalContentAlignment = VerticalAlignment.Center };
            var result = new TextBox { IsReadOnly = true, TextWrapping = TextWrapping.Wrap, AcceptsReturn = true,
                Padding = new Thickness(10), VerticalScrollBarVisibility = ScrollBarVisibility.Auto };
            var history = new List<object>();
            var send = Btn("Fragen", () => {});
            DockPanel.SetDock(send,Dock.Right);
            foot.Children.Add(send);
            foot.Children.Add(query);
            DockPanel.SetDock(foot,Dock.Bottom);
            box.Children.Add(foot);
            box.Children.Add(result);
            send.Click += async (sender, args) =>
            {
                string q = query.Text.Trim();
                if (q.Length == 0 || !send.IsEnabled) return;
                int selection = brainSelection;
                var previous = history.ToArray();
                send.IsEnabled = false;
                send.Content = "Suche …";
                query.Clear();
                result.AppendText("Du\n" + q + "\n\n");
                result.ScrollToEnd();
                try
                {
                    var reply = await Task.Run(() => Call("brain_chat", id, new { query = q, rag = selection, history = previous }));
                    if (brainWindow != window || selection != brainSelection) return;
                    result.AppendText(names[id] + "\n" + reply + "\n\n");
                    history.Add(new { question = q, answer = reply.Split(new[] { "\n\nQuellen ·" }, StringSplitOptions.None)[0] });
                    if (history.Count > 3) history.RemoveAt(0);
                }
                catch { if (brainWindow == window) result.AppendText("Lokaler Tresor nicht erreichbar.\n\n"); }
                finally
                {
                    send.IsEnabled = true;
                    send.Content = "Fragen";
                    result.ScrollToEnd();
                }
            };
            query.KeyDown += (s,e) => {
                if (e.Key == Key.Enter && send.IsEnabled)
                {
                    e.Handled = true;
                    send.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
                }
            };
            window.Content = box;
            window.Closed += (s,e) => { brainWindow = null; history.Clear(); result.Clear(); query.Clear(); };
            if (!SetWindowDisplayAffinity(new WindowInteropHelper(window).EnsureHandle(), 0x11u))
            {
                window.Close();
                brainStatus.Text = "Aufnahmeschutz nicht verfügbar.";
                return null;
            }
            if (DeskVisible) desk.Hide();
            brainWindow = window;
            window.Show();
            if (activate) query.Focus();
            return window;
        }
    }
}
