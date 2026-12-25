using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Threading.Tasks;

using System.Windows.Input;

partial class Trio
{
    partial class Pet
    {
        string pendingPng, pictureText, pictureSurface;
        int pictureProfile = -1;
        string pictureLanguage;
        Image preview, smallPreview;
        StackPanel attachment, compactAttachment;

        static string EncodeImage(BitmapSource bitmap)
        {
            double ratio = Math.Min(1, Math.Min(1600.0 / bitmap.PixelWidth, 1000.0 / bitmap.PixelHeight));
            if (ratio < 1)
                bitmap = new TransformedBitmap(bitmap, new ScaleTransform(ratio, ratio));
            var encoder = new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(new FormatConvertedBitmap(bitmap, PixelFormats.Bgr24, null, 0)));
            using (var buffer = new MemoryStream())
            {
                encoder.Save(buffer);
                if (buffer.Length > 5800000)
                    throw new IOException();
                return "data:image/png;base64," + Convert.ToBase64String(buffer.ToArray());
            }
        }

        StackPanel PictureRow(bool compact)
        {
            var row = Row();
            row.Visibility = Visibility.Collapsed;
            var img = new Image { Width = 78, Height = 48, Stretch = Stretch.Uniform, Margin = new Thickness(3) };
            if (compact)
            {
                compactAttachment = row;
                smallPreview = img;
            }
            else
            {
                attachment = row;
                preview = img;
            }
            row.Children.Add(img);
            row.Children.Add(Label("Bild aktiv · lokal"));
            row.Children.Add(Chip("Entfernen",
                                  () =>
                                  {
                                      if (!working)
                                          SetPicture(null, null);
                                  },
                                  "Bild für weitere Fragen entfernen"));
            return row;
        }
        void SetPicture(string image, BitmapSource bitmap)
        {
            if (image != pendingPng || image == null)
            {
                pictureText = pictureSurface = pictureLanguage = null;
                pictureProfile = -1;
            }
            pendingPng = image;
            foreach (var img in new[] { preview, smallPreview })
                if (img != null)
                    img.Source = bitmap;
            foreach (var row in new[] { attachment, compactAttachment })
                if (row != null)
                    row.Visibility = image == null ? Visibility.Collapsed : Visibility.Visible;
            if (image == null)
                note.Text = "Bild entfernt.";
        }
        void PastePicture()
        {
            if (working)
                return;
            try
            {
                var bitmap = Clipboard.GetImage();
                if (bitmap == null)
                {
                    note.Text = "Kein Bild in der Zwischenablage. Mit Win+Umschalt+S ausschneiden.";
                    return;
                }
                SetPicture(EncodeImage(bitmap), bitmap);
                note.Text = "Bild wird lokal mit deiner Frage gesendet. Entfernen beendet den Bildkontext.";
            }
            catch
            {
                note.Text = "Das Bild konnte nicht eingefügt werden. Bitte erneut ausschneiden.";
            }
        }
        void EnableImagePaste(TextBox box)
        {
            box.PreviewKeyDown += (sender, e) =>
            {
                if (e.Key != Key.V || Keyboard.Modifiers != ModifierKeys.Control)
                    return;
                try
                {
                    if (Clipboard.ContainsImage())
                    {
                        e.Handled = true;
                        PastePicture();
                    }
                }
                catch (System.Runtime.InteropServices.ExternalException)
                {
                    note.Text = "Zwischenablage ist belegt.";
                }
            };
            DataObject.AddPastingHandler(box, (sender, e) =>
                                              {
                                                  if (!e.SourceDataObject.GetDataPresent(DataFormats.Bitmap))
                                                      return;
                                                  e.CancelCommand();
                                                  PastePicture();
                                              });
        }
        static string Limit(string text, int n)
        {
            return text.Length <= n ? text : text.Substring(0, n);
        }
        async Task<string> VisionLabel(string image)
        {
            try
            {
                string value = await ClassifyImage(image);
                switch (value)
                {
                case "code":
                case "text":
                case "table":
                case "dialog":
                case "error":
                case "other":
                    return value;
                }
            }
            catch
            {
            }
            return "unknown";
        }
        static string Describe(string category)
        {
            switch (category)
            {
            case "code":
                return "Quellcode";
            case "text":
                return "Text";
            case "table":
                return "Tabelle";
            case "dialog":
                return "Dialog";
            case "error":
                return "Fehlermeldung";
            case "other":
                return "Sonstiges";
            default:
                return "ohne Vision-Zuordnung";
            }
        }
        async Task SendPicture(string image, bool fromScreen, System.Drawing.Bitmap original = null,
                               bool synthetic = false)
        {
            if (working)
                return;
            working = true;
            var message = draft.Text.Trim();
            var lang = new[] { "deu+eng", "deu", "eng" }[language.SelectedIndex];
            var style = new[] { "normal", "brief", "deep" }[detail.SelectedIndex];
            var previous = history.ToArray();
            int profile = visionModel;
            CaptureReport report = null;
            var info = new System.Collections.Generic.Dictionary<string, object>();
            try
            {
                if (fromScreen)
                {
                    var bytes = Convert.FromBase64String(image.Substring("data:image/png;base64,".Length));
                    using (var stream = new MemoryStream(bytes))
                        SetPicture(image, BitmapFrame.Create(stream, BitmapCreateOptions.None, BitmapCacheOption.OnLoad));
                }
                React("review");
                if (pictureSurface == null || pictureProfile != profile || pictureLanguage != lang)
                {
                    report = synthetic ? null : CaptureReport.Begin(id, image, fromScreen, original,
                                                                       preview.Source as BitmapSource);
                    var scene = VisionLabel(image);
                    note.Text = "Vision und OCR lesen den Ausschnitt …";
                    string text = "";
                    bool ocrFailed = false;
                    try
                    {
                        text = Limit(await Task.Run(() => Call("ocr", id, new { image = image, language = lang }, null,
                                                               report == null ? null : report.Ocr)), 4000);
                    }
                    catch { ocrFailed = true; }
                    pictureSurface = await scene;
                    pictureText = text;
                    pictureProfile = profile;
                    pictureLanguage = lang;
                    if (report != null)
                        report.Complete(lang, text, pictureSurface, ocrFailed, fromScreen);
                }
                var body = new { image = image, gpu = visionKeys[profile], message = message, mode = "chat",
                                 style = style, history = previous, screen = new { text = pictureText, surface = pictureSurface } };
                note.Text = visionNames[profile] + " sieht das Bild · lokal …";
                var reply = await Task.Run(() => Call("picture", id, body, null, info));
                if (String.IsNullOrWhiteSpace(reply))
                    throw new IOException();
                object mode;
                info.TryGetValue("mode", out mode);
                string device = Convert.ToString(mode) == "cpu" ? "CPU" : Convert.ToString(mode) == "basalt" ? "RTX" : "Radeon";
                var title = "[Bild lokal · " + visionNames[profile] + " · " + device + "]";
                var question = title + (message.Length == 0 ? "" : "\n" + message);
                Remember(question, question, reply, message);
                note.Text = "Bild aktiv · " + visionNames[profile] + " · " + device + " · " + Describe(pictureSurface);
                React("waving");
            }
            catch
            {
                object error;
                info.TryGetValue("error", out error);
                string reason = Convert.ToString(error) == "vision_memory" ? "Zu wenig Speicher" :
                    Convert.ToString(error) == "basalt_offline" ? "Basalt nicht verfügbar" :
                    Convert.ToString(error) == "vision_busy" ? "Bildmodell belegt" : "Lokaler Bildchat fehlgeschlagen";
                note.Text = reason + " · Bild bleibt angehängt. Bitte erneut senden.";
                React("failed");
            }
            finally
            {
                if (report != null)
                    note.Text += report.Failed ? " · Speichern fehlgeschlagen" : " · lokal gespeichert";
                working = false;
            }
        }
        public async Task<int> TestPictureChat()
        {
            Build();
            string png;
            using (var bitmap = new System.Drawing.Bitmap(600, 150)) using (
                var g = System.Drawing.Graphics.FromImage(
                    bitmap)) using (var font = new System.Drawing.Font("Arial", 25)) using (var bytes =
                                                                                                new MemoryStream())
            {
                g.Clear(System.Drawing.Color.White);
                g.DrawString("Fehler beim Speichern\nZielordner fehlt.", font, System.Drawing.Brushes.Black, 12, 10);
                bitmap.Save(bytes, System.Drawing.Imaging.ImageFormat.Png);
                png = "data:image/png;base64," + Convert.ToBase64String(bytes.ToArray());
            }
            language.SelectedIndex = 0;
            detail.SelectedIndex = 1;
            await SendPicture(png, true, null, true);
            if (history.Count != 2 || pendingPng != png || !log.Text.Contains("Bild lokal") || !log.Text.Contains("?"))
                return 7;
            if (String.IsNullOrWhiteSpace(pictureSurface))
                return 8;
            draft.Text = "Wie kann ich diesen Fehler beheben?";
            await SendPicture(pendingPng, false, null, true);
            return history.Count == 4 && draft.Text.Length == 0 ? 0 : 9;
        }
        public void CheckPicture()
        {
            var bmp = BitmapSource.Create(4, 4, 96, 96, PixelFormats.Bgr24, null, new byte[48], 12);
            SetPicture(EncodeImage(bmp), bmp);
            if (!pendingPng.StartsWith("data:image/png;base64,") || attachment.Visibility != Visibility.Visible ||
                compactAttachment.Visibility != Visibility.Visible)
                throw new Exception("Picture preview");
            SetPicture(null, null);
            if (pendingPng != null || preview.Source != null || smallPreview.Source != null ||
                pictureText != null || pictureSurface != null)
                throw new Exception("Picture context");
        }
        public async void SendCapture(string image, System.Drawing.Bitmap original)
        {
            Quick(false, true);
            await SendPicture(image, true, original);
        }
        void Remember(string context, string shown, string reply, string message)
        {
            history.Add(new { role = "user", content = context });
            history.Add(new { role = "assistant", content = Tail(reply) });
            lastReply = reply;
            visibleHistory.Add(new {role="user",content=Tail(shown)});
            visibleHistory.Add(new {role="assistant",content=Tail(reply)});
            if(visibleHistory.Count>8)visibleHistory.RemoveRange(0,2);
            if(message!=null)ReadReply(false);
            if (history.Count > 8)
                history.RemoveRange(0, 2);
            log.AppendText("Du\n" + shown + "\n\n" + names[id] + "\n" + reply + "\n\n");
            log.ScrollToEnd();
            if (draft.Text.Trim() == message)
                draft.Clear();
        }
    }
}
