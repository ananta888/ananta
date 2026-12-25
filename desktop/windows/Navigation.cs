using System;
using System.Windows;
using System.Windows.Controls;
using System.Threading.Tasks;

partial class Trio
{
    static bool navigating;
    static readonly string[] routes = { "local", "agent", "astra-low", "astra-high", "flash", "off" };
    static string RouteNotice()
    {
        string external = "";
        foreach (var p in pets)
            if (p.navigator > 0 && p.navigator < 5)
                external += names[p.id] + " · " + p.ModelName() + "\n";
        return external == "" ? "Alle Berechnungen bleiben auf diesem PC. "
                              : "Externe Anfragen (ggf. kostenpflichtig) für\n" + external +
                                    ("Gesendet werden nur Kantenrichtung und Geländetyp, keine Bilder, Texte oder " +
                                     "Koordinaten. Bereits gestartete Anfragen können nachlaufen. ");
    }
    partial class Pet
    {
        public int navigator;
        int generation;
        string advice, lastDecision;
        DateTime askAfter, adviceExpires;
        ComboBox navigatorPicker;
        TextBlock navInfo;
        string[] NavigatorOptions()
        {
            return new[] { "Lokal · Qwen3 4B · Radeon (Standard)",
                           "Agent übernehmen · " +
                               (id == 0 ? "DeepSeek Flash" : "GPT-6.3 Astra " + (id == 1 ? "Low" : "High")),
                           "GPT-6.3 Astra Low",
                           "GPT-6.3 Astra High",
                           "DeepSeek Flash",
                           "Nur lokale Regeln · ohne Modell" };
        }
        public string ModelName()
        {
            return NavigatorOptions()[navigator];
        }
        void NavigatorPanel(StackPanel config)
        {
            config.Children.Add(Label("Modell für die Erkundung · " + names[id]));
            navigatorPicker =
                new ComboBox { ItemsSource = NavigatorOptions(), SelectedIndex = navigator, Margin = new Thickness(5) };
            config.Children.Add(navigatorPicker);
            navInfo = Label("");
            config.Children.Add(navInfo);
            navigatorPicker.SelectionChanged += (sender, e) => RefreshNavigator();
            config.Children.Add(Btn("Erkundungsmodell speichern", SaveSettings));
            RefreshNavigator();
        }
        void SaveSettings()
        {
            int previous = navigator;
            if (!exploring)
                navigator = navigatorPicker.SelectedIndex;
            if (!Save())
                navigator = previous;
            else
                note.Text = "Für " + names[id] + " gespeichert · " + ModelName();
            RefreshNavigator();
        }
        void RefreshNavigator()
        {
            navigatorPicker.IsEnabled = !exploring;
            int n = navigatorPicker.SelectedIndex;
            navInfo.Text = (n == 0   ? "Lokal · höchstens einmal pro Minute."
                            : n == 5 ? "Keine Modellanfragen."
                                     : "Extern · ggf. kostenpflichtig. Höchstens alle fünf Minuten. Nur " +
                                           "Kantenrichtung und Geländetyp.") +
                           (n != navigator ? " Auswahl noch nicht übernommen." : "") +
                           (lastDecision == null ? "" : "\n" + lastDecision);
        }
        void ResetNavigator()
        {
            generation++;
            advice = lastDecision = null;
            askAfter = DateTime.UtcNow.AddSeconds(2 + 5 * id);
            if (navigatorPicker != null)
                RefreshNavigator();
        }
        async void Consult(DateTime now, BorderHint edges)
        {
            if (navigator == 5 || navigating || now < askAfter || !ExploreNow)
                return;
            int ticket = generation;
            var request = new { route = routes[navigator], terrain = terrain, edges = (int)edges };
            navigating = true;
            askAfter = now.AddMinutes(navigator == 0 ? 1 : 5);
            lastDecision = "Modell wird gefragt …";
            try
            {
                string result = await Task.Run(() => Call("navigate", id, request));
                if (ticket != generation)
                    return;
                var labels = new System.Collections.Generic.Dictionary<string, string> {
                    { "LEFT", "links" }, { "RIGHT", "rechts" }, { "EDGE", "Kante folgen" }, { "STRAIGHT", "geradeaus" }
                };
                lastDecision = "Letzte Empfehlung · " + labels[result];
                advice = result;
                adviceExpires = DateTime.UtcNow.AddSeconds(6);
            }
            catch
            {
                if (ticket == generation)
                    lastDecision = "Modell nicht verfügbar · lokale Regeln aktiv";
            }
            finally
            {
                navigating = false;
                if (navigatorPicker != null)
                    RefreshNavigator();
            }
        }
    }
}
