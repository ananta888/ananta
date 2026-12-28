using System;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

partial class Trio
{
    partial class Pet
    {
        static Window desk;
        static Pet selectedPet;
        static Grid pages;
        static Button saveProfile;
        DockPanel page;
        Button profileButton;

        bool DeskVisible
        {
            get {
                return selectedPet == this && desk != null && desk.IsVisible;
            }
        }

        Button MakeProfileButton()
        {
            var name = new TextBlock { Text = names[id], FontSize = 15, FontWeight = FontWeights.SemiBold };
            var job = new TextBlock { Text = roles[id], FontSize = 11, Opacity = .84 };
            var caption = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            caption.Children.Add(name);
            caption.Children.Add(job);
            var contents = Row();
            contents.Children.Add(
                new Image { Source = clips["idle"][0], Width = 55, Height = 60, Margin = new Thickness(0, 0, 6, 0) });
            contents.Children.Add(caption);
            var button = Btn("", () => SwitchProfile(selectedPet.tabs.SelectedIndex));
            button.Content = contents;
            button.Padding = new Thickness(4);
            button.ToolTip = names[id] + " · " + roles[id];
            AutomationProperties.SetName(button, names[id] + " auswählen");
            var border = new FrameworkElementFactory(typeof(Border));
            border.SetValue(Border.CornerRadiusProperty, new CornerRadius(14));
            border.SetValue(Border.PaddingProperty, new Thickness(4));
            border.SetValue(Border.BackgroundProperty, new TemplateBindingExtension(Control.BackgroundProperty));
            border.SetValue(Border.BorderBrushProperty, new TemplateBindingExtension(Control.BorderBrushProperty));
            border.SetValue(Border.BorderThicknessProperty, new Thickness(2));
            var presenter = new FrameworkElementFactory(typeof(ContentPresenter));
            presenter.SetValue(FrameworkElement.HorizontalAlignmentProperty, HorizontalAlignment.Center);
            border.AppendChild(presenter);
            button.Template = new ControlTemplate(typeof(Button)) { VisualTree = border };
            button.MouseEnter += (s, e) => button.BorderBrush = Ink(53, 173, 136);
            button.MouseLeave += (s, e) => MarkProfile();
            return button;
        }

        void MarkProfile()
        {
            bool current = selectedPet == this;
            profileButton.Background = current ? Ink(12, 82, 73) : Ink(235, 246, 242);
            profileButton.Foreground = current ? Brushes.White : Ink(20, 65, 63);
            profileButton.BorderBrush = current ? Ink(38, 169, 131) : Ink(213, 232, 224);
            AutomationProperties.SetItemStatus(profileButton, current ? "Ausgewählt" : "");
        }

        static void EnsureDesk()
        {
            if (desk != null)
                return;
            var shell = new DockPanel { Margin = new Thickness(12) };
            desk = new Window { Title = "Ananta Trio",
                                Width = 570,
                                Height = 720,
                                MinWidth = 510,
                                MinHeight = 450,
                                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                                Background = Ink(248, 252, 250),
                                FontFamily = new FontFamily("Segoe UI"),
                                FontSize = 14,
                                Topmost = true,
                                Content = shell };
            desk.Closing += (s, e) =>
            {
                if (!closing)
                {
                    e.Cancel = true;
                    desk.Hide();
                }
            };
            var profiles = new UniformGrid { Rows = 1, Columns = 3, Margin = new Thickness(0, 0, 0, 8) };
            foreach (int i in new[] { 2, 1, 0 })
            {
                var pet = pets[i];
                pet.profileButton = pet.MakeProfileButton();
                profiles.Children.Add(pet.profileButton);
            }
            DockPanel.SetDock(profiles, Dock.Top);
            shell.Children.Add(profiles);
            var linksRow = LinkControls();
            DockPanel.SetDock(linksRow, Dock.Top);
            shell.Children.Add(linksRow);
            var footer = Row();
            footer.HorizontalAlignment = HorizontalAlignment.Right;
            footer.Margin = new Thickness(0, 5, 0, 0);
            footer.Children.Add(
                Chip("Maus folgen", () => selectedPet.Follow(), "Der ausgewählten Schlange folgen lassen"));
            saveProfile = Btn("Speichern", () => selectedPet.SaveSettings());
            footer.Children.Add(saveProfile);
            DockPanel.SetDock(footer, Dock.Bottom);
            shell.Children.Add(footer);
            pages = new Grid();
            shell.Children.Add(pages);
        }

        void RefreshFooter()
        {
            if (selectedPet != this)
                return;
            saveProfile.Content = "Für " + names[id] + " speichern";
            saveProfile.Visibility = tabs.SelectedIndex == 2 ? Visibility.Visible : Visibility.Collapsed;
        }

        void SwitchProfile(int tab)
        {
            EnsureDesk();
            if (page == null)
                Build();
            HideQuick();
            if (selectedPet != null)
                selectedPet.page.Visibility = Visibility.Collapsed;
            selectedPet = this;
            if (!pages.Children.Contains(page))
                pages.Children.Add(page);
            page.Visibility = Visibility.Visible;
            tabs.SelectedIndex = tab;
            foreach (var pet in pets)
                pet.MarkProfile();
            desk.Title = "Ananta Trio · " + names[id];
            UpdateExploreInfo();
            RefreshNavigator();
            RefreshFooter();
            RefreshLinks();
            RefreshMeet();
        }

        public static void CheckProfiles()
        {
            pets[0].SwitchProfile(2);
            var window = desk;
            pets[0].width.Text = "705";
            pets[0].draft.Text = "Infinity";
            foreach (var pet in pets)
            {
                pet.profileButton.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
                if (desk != window || selectedPet != pet || pet.tabs.SelectedIndex != 2 ||
                    !saveProfile.Content.ToString().Contains(names[pet.id]))
                    throw new Exception("Profile switch");
                foreach (var other in pets)
                    if ((other.page.Visibility == Visibility.Visible) != (other == pet))
                        throw new Exception("Profile visibility");
            }
            pets[2].width.Text = "870";
            pets[2].draft.Text = "Luna";
            pets[0].SwitchProfile(0);
            pets[2].profileButton.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            if (pets[0].width.Text != "705" || pets[2].width.Text != "870" || pets[0].draft.Text != "Infinity" ||
                pets[2].draft.Text != "Luna" || pets[2].tabs.SelectedIndex != 0 ||
                saveProfile.Visibility != Visibility.Collapsed)
                throw new Exception("Independent edits");
            pets[0].width.Text = "";
            if (pets[0].Patch(0, 800) == null || pets[0].Patch(0, 99) == null ||
                pets[0].Patch(14, 0) == null || pets[0].width.Text != "")
                throw new Exception("Profile conflict");
            var snapshot = Json().Serialize(Exchange(new LinkRequest { role = "all", action = "state" }));
            if (snapshot.Contains("draft") || !snapshot.Contains("generation") ||
                !Json().Serialize(Exchange(new LinkRequest { role = "luna", action = "turn",
                                                            generation = "expired" })).Contains("error"))
                throw new Exception("Profile session");
        }
    }
}
