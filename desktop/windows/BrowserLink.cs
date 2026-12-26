using System;
using System.IO;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Collections.Generic;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Controls;

partial class Trio
{
    static string LinkFolder
    {
        get {
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                "AnantaTrio");
        }
    }
    static string LinkFile
    {
        get {
            return Path.Combine(LinkFolder, "browser-links.json");
        }
    }
    static bool[] links = { true, true, true };
    static string linkName;
    static void StartLink()
    {
        Directory.CreateDirectory(LinkFolder);
        if (File.Exists(LinkFile))
        {
            try
            {
                var saved = Json().Deserialize<bool[]>(File.ReadAllText(LinkFile));
                if (saved == null || saved.Length != 3)
                    throw new InvalidDataException();
                links = saved;
            }
            catch
            {
                links = new bool[3];
            }
        }
        linkName = "AnantaTrio-" + Guid.NewGuid().ToString("N");
        File.WriteAllText(Path.Combine(LinkFolder, "browser.pipe"), linkName);
        var dispatcher = Application.Current.Dispatcher;
        var thread = new Thread(
            () =>
            {
                var access = new PipeSecurity();
                access.SetAccessRuleProtection(true, false);
                access.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.NetworkSid, null),
                                                        PipeAccessRights.FullControl, AccessControlType.Deny));
                access.AddAccessRule(new PipeAccessRule(WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl,
                                                        AccessControlType.Allow));
                while (!closing)
                {
                    try
                    {
                        using (var pipe = new NamedPipeServerStream(linkName, PipeDirection.InOut, 1,
                                                                    PipeTransmissionMode.Byte, PipeOptions.None, 65536,
                                                                    65536, access))
                        {
                            pipe.WaitForConnection();
                            using (var timeout = new System.Threading.Timer(state => pipe.Dispose(), null, 4000,
                                                                            Timeout.Infinite))
                            {
                                var reader = new BinaryReader(pipe);
                                int length = reader.ReadInt32();
                                if (length <= 0 || length > 64000)
                                    continue;
                                var bytes = reader.ReadBytes(length);
                                if (bytes.Length != length)
                                    continue;
                                var request = Json().Deserialize<LinkRequest>(Encoding.UTF8.GetString(bytes));
                                string response =
                                    dispatcher.Invoke(new Func<string>(() => Json().Serialize(Pet.Exchange(request))));
                                var data = Encoding.UTF8.GetBytes(response);
                                var writer = new BinaryWriter(pipe);
                                writer.Write(data.Length);
                                writer.Write(data);
                                writer.Flush();
                            }
                        }
                    }
                    catch (Exception)
                    {
                        Thread.Sleep(60);
                    }
                }
            });
        thread.IsBackground = true;
        thread.Start();
    }
    public class LinkRequest
    {
        public string action { get; set; }
        public string role { get; set; }
        public bool enabled { get; set; }
        public int index { get; set; }
        public int value { get; set; }
        public string question { get; set; }
        public string reply { get; set; }
        public string generation { get; set; }
    }
    partial class Pet
    {
        static Button linkOne, linkAll;
        static TextBlock linkSummary;
        static DateTime lastBrowser;
        static string[] generations = { Guid.NewGuid().ToString("N"), Guid.NewGuid().ToString("N"),
                                        Guid.NewGuid().ToString("N") };
        int[] committed;
        List<object> visibleHistory = new List<object>();
        static readonly int[] minimum = { 100, 40, 0, 0, 0, 50, 0, 0, 60, 0, 0, 0, 0, 0 };
        static readonly int[] maximum = { 1600, 1000, 2, 2, 1, 225, 4, 2, 320, 5, 4, 1, 4, 1 };

        static void SetLinks(int who, bool enabled)
        {
            bool[] next = (bool[])links.Clone();
            for (int i = 0; i < 3; i++)
                if (who == -1 || i == who)
                    next[i] = enabled;
            try
            {
                File.WriteAllText(LinkFile, Json().Serialize(next));
                for (int i = 0; i < 3; i++)
                    if (next[i] != links[i])
                        generations[i] = Guid.NewGuid().ToString("N");
                links = next;
                RefreshLinks();
            }
            catch
            {
                if (selectedPet != null)
                    selectedPet.note.Text = "Kopplung konnte nicht gespeichert werden.";
            }
        }
        static void RefreshLinks()
        {
            if (selectedPet == null)
                return;
            int id = selectedPet.id;
            bool online = (DateTime.UtcNow - lastBrowser).TotalSeconds < 8;
            linkSummary.Text =
                "Firefox · " + (online ? "online" : "wartet") + "   " + Array.FindAll(links, x => x).Length + "/3";
            linkOne.Content = names[id] + (links[id] ? " trennen" : " koppeln");
            linkAll.Content = Array.Exists(links, x => x) ? "Alle trennen" : "Alle koppeln";
        }
        static StackPanel LinkControls()
        {
            var row = Row();
            row.HorizontalAlignment = HorizontalAlignment.Center;
            linkSummary = Label("");
            linkSummary.VerticalAlignment = VerticalAlignment.Center;
            linkOne = Chip("", () => SetLinks(selectedPet.id, !links[selectedPet.id]),
                           "Chat und gespeicherte Einstellungen dieses Profils mit Firefox teilen");
            linkAll = Chip("", () => SetLinks(-1, !Array.Exists(links, x => x)),
                           "Gemeinsame Profile für dieses Windows-Konto");
            row.Children.Add(linkSummary);
            row.Children.Add(linkOne);
            row.Children.Add(linkAll);
            var pulse = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromSeconds(2) };
            pulse.Tick += (sender, e) => RefreshLinks();
            pulse.Start();
            return row;
        }
        int[] Values()
        {
            int a, b;
            int.TryParse(width.Text, out a);
            int.TryParse(height.Text, out b);
            return new[] { a,
                           b,
                           language.SelectedIndex,
                           detail.SelectedIndex,
                           vision.IsChecked == true ? 1 : 0,
                           (int)sizePicker.Value,
                           modePicker.SelectedIndex,
                           centerPicker.SelectedIndex,
                           (int)leadPicker.Value,
                           navigatorPicker.SelectedIndex,
                           magicPicker.SelectedIndex,
                           magicAuto.IsChecked == true ? 1 : 0,
                           visionPicker.SelectedIndex,
                           speakChoice.IsChecked == true ? 1 : 0 };
        }
        void StoreSettings(int[] values)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(Config));
            // The final setting is desktop-only. Keep the 14-field browser protocol stable.
            var stored = new int[values.Length + 1];
            values.CopyTo(stored, 0);
            stored[values.Length] = LiveStorageId(liveModel);
            File.WriteAllText(Config, Json().Serialize(stored));
            committed = values;
        }
        string Patch(int index, int value)
        {
            if (index < 0 || index >= minimum.Length || value < minimum[index] || value > maximum[index])
                return "Ungültige Einstellung.";
            if (index == 9 && exploring)
                return "Erkundung vor dem Modellwechsel beenden.";
            if (Values()[index] != committed[index])
                return "Ungespeicherte Änderung am Desktop. Dort zuerst speichern.";
            var next = (int[])committed.Clone();
            next[index] = value;
            StoreSettings(next);
            switch (index)
            {
            case 0:
                w = value;
                width.Text = w.ToString();
                break;
            case 1:
                h = value;
                height.Text = h.ToString();
                break;
            case 2:
                language.SelectedIndex = value;
                break;
            case 3:
                detail.SelectedIndex = value;
                break;
            case 4:
                vision.IsChecked = value == 1;
                break;
            case 5:
                sizePicker.Value = value;
                break;
            case 6:
                mode = modePicker.SelectedIndex = value;
                pinned = false;
                nextLurk = DateTime.MinValue;
                break;
            case 7:
                center = centerPicker.SelectedIndex = value;
                break;
            case 8:
                lead = value;
                leadPicker.Value = value;
                break;
            case 9:
                navigator = navigatorPicker.SelectedIndex = value;
                RefreshNavigator();
                break;
            case 10:
                magic = magicPicker.SelectedIndex = value;
                break;
            case 11:
                autoMagic = value == 1;
                magicAuto.IsChecked = autoMagic;
                break;
            case 12:
                visionModel = visionPicker.SelectedIndex = value;
                break;
            case 13:
                autoSpeak = value == 1;
                speakChoice.IsChecked = autoSpeak;
                break;
            }
            return null;
        }
        public static object Exchange(LinkRequest request)
        {
            int who = Array.FindIndex(names, n => n.ToLowerInvariant() == request.role);
            if (who < 0 && request.role != "all")
                return new { error = "Unbekanntes Profil" };
            lastBrowser = DateTime.UtcNow;
            if (request.action == "link")
                SetLinks(who, request.enabled);
            else if (request.action != "state")
            {
                if (who < 0 || !links[who] || request.generation != generations[who])
                    return new { error = "Profil getrennt." };
                var p = pets[who];
                p.Build();
                if (request.action == "patch")
                {
                    string error = p.Patch(request.index, request.value);
                    if (error != null)
                        return new { error = error };
                }
                else if (request.action == "turn" && !String.IsNullOrEmpty(request.question) &&
                         !String.IsNullOrEmpty(request.reply) && request.question.Length <= 4000 &&
                         request.reply.Length <= 4000)
                    p.Remember(request.question, request.question, request.reply, null);
                else
                    return new { error = "Aktion nicht verfügbar." };
            }
            var profiles = new Dictionary<string, object>();
            foreach (var p in pets)
            {
                if (links[p.id])
                    p.Build();
                profiles[names[p.id].ToLowerInvariant()] =
                    !links[p.id]
                        ? null
                        : new { generation = generations[p.id], values = p.committed, history = p.visibleHistory };
            }
            return new { profiles = profiles };
        }
    }
}
