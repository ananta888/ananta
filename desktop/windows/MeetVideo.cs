using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using D = System.Drawing;

partial class Trio
{
    partial class Pet
    {
        Process publisher;
        Button joinVideo;
        CheckBox shareView, shareWork;
        TextBlock videoState;
        TextBox workTitle;
        bool videoReady, screenAllowed, sending, wasSharing;
        int viewRevision;
        string snapshot;
        DateTime nextFrame, snapshotExpires;

        void VideoPanel(StackPanel root)
        {
            joinVideo = new Button { Content = "Mit Avatar beitreten", Margin = new Thickness(0,6,0,4) };
            videoState = new TextBlock { Text = "Eigener Meet-Teilnehmer · ohne Kamera und Mikrofon", TextWrapping = TextWrapping.Wrap };
            shareView = new CheckBox { Content = "Live-Sichtfeld teilen · zuerst Live starten", IsEnabled = false };
            shareWork = new CheckBox { Content = "Arbeitsstatus und Aufgabentitel teilen", IsEnabled = false };
            workTitle = new TextBox { MaxLength = 54, ToolTip = "Optionaler öffentlicher Aufgabentitel", MinHeight = 24 };
            root.Children.Add(joinVideo);
            root.Children.Add(videoState);
            root.Children.Add(shareView);
            ScenePanel(root);
            root.Children.Add(new TextBlock { Text = "Alle im Raum sehen die gewählte Freigabe. Das Sichtfeld pausiert bei offenem Chat oder Menü. Der Status enthält keine Chattexte.", TextWrapping = TextWrapping.Wrap });
            root.Children.Add(new TextBlock { Text = "Aufgabentitel für Meet (optional)" });
            root.Children.Add(workTitle);
            root.Children.Add(shareWork);
            joinVideo.Click += (s,e) => { if (publisher == null && !retryPending) JoinVideo(); else LeaveVideo(); };
            shareView.Checked += (s,e) => { ResetView(); MeterText(); };
            shareView.Unchecked += (s,e) => { ResetView(); MeterText(); };
            shareWork.Checked += (s,e) => { workTitle.IsReadOnly = true; nextFrame = DateTime.MinValue; };
            shareWork.Unchecked += (s,e) => { workTitle.IsReadOnly = false; nextFrame = DateTime.MinValue; };
            meetView.Connect.Click += (s,e) => LeaveVideo();
            meetView.Unlink.Click += (s,e) => LeaveVideo();
            foreach (var b in new[] {meetView.Logout, meetView.Login})
                b.Click += (s,e) => { foreach (var p in pets) p.LeaveVideo(); };
        }

        int retryTicket, attempts;
        bool retryPending;
        DateTime joinedSince;

        async void VideoLost(string reason)
        {
            try {
                string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AnantaTrio");
                File.WriteAllText(Path.Combine(dir, "meet-last-" + names[id] + ".txt"),
                    DateTime.UtcNow.ToString("o") + " " + reason);
            } catch (IOException) {} catch (UnauthorizedAccessException) {}
            bool reconnect = retryPending || videoReady || attempts > 0;
            int number = attempts + 1;
            string detail = reason == "session_expired" ? "Bitte bei Meet erneut anmelden." :
                reason == "PermissionError" ? "Raum oder Berechtigung prüfen." : reason;
            LeaveVideo("Meet beendet · " + detail);
            if (closing || !reconnect || number > 5 || reason == "session_expired" ||
                reason == "PermissionError" || reason == "meet_forbidden") return;
            int ticket = retryTicket;
            attempts = number;
            retryPending = true;
            joinVideo.Content = "Wiederverbindung abbrechen";
            videoState.Text = "Verbindung unterbrochen · " + detail + " · neuer Versuch " + number + "/5";
            await Task.Delay(2000 << (number - 1));
            if (ticket != retryTicket || closing || !retryPending) return;
            retryPending = false;
            JoinVideo();
        }

        public void JoinVideo()
        {
            if (publisher != null || joinVideo == null) return;
            var start = new ProcessStartInfo("wsl.exe", "-d Ubuntu --cd ~ --exec python3 -u Projekte/Ananta/ananta/desktop/windows/meet_participant.py " + names[id]) {
                UseShellExecute=false, CreateNoWindow=true, RedirectStandardInput=true, RedirectStandardOutput=true,
                RedirectStandardError=true };
            videoState.Text = "Prüfe Raum und Videorechte …";
            try {
                var proc = publisher = Process.Start(start);
                joinVideo.Content = "Meet verlassen";
                proc.OutputDataReceived += (s,e) => videoState.Dispatcher.BeginInvoke(new Action(() => {
                    if (publisher != proc) return;
                    if (e.Data == null) { VideoLost("Prozess beendet"); return; }
                    try {
                        var info = Json().Deserialize<Dictionary<string,object>>(e.Data);
                        if(MeetValue(info,"state").StartsWith("meet")){MeetMic(proc,info);return;}
                        if (MeetValue(info,"state").StartsWith("voice")) {if(spoken!=null)spoken.TrySetResult(MeetValue(info,"state")=="voiceDone");return;}
                        voiceAllowed=MeetBool(info,"speech");roomVoice.IsEnabled=voiceAllowed;
                        if(!voiceAllowed)roomVoice.IsChecked=false;
                        if (MeetValue(info,"state") != "joined") {
                            VideoLost(MeetValue(info,"reason")); return;
                        }
                        if(!videoReady){joinedSince=DateTime.UtcNow;videoReady = true; Scene();}
                        if ((DateTime.UtcNow - joinedSince).TotalSeconds >= 60) attempts = 0;
                        screenAllowed = MeetBool(info,"screen");
                        videoState.Text = "Im Raum · " + MeetValue(info,"peers") + " Teilnehmer · " +
                            (MeetBool(info,"acknowledged") ? "Videoempfang bestätigt" : "Warte auf Empfang") +
                            (!screenAllowed ? " · Nur Avatar erlaubt" : MeetBool(info,"sharing") ? " · Freigabe aktiv" :
                             wasSharing ? " · Freigabe wartet" : " · Nur Avatar");
                    } catch { LeaveVideo("Ungültige Meet-Antwort"); }
                }));
                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();
            } catch { VideoLost("Ubuntu konnte nicht starten"); }
        }

        void ResetView()
        {
            viewRevision++;
            snapshot = null;
            nextFrame = DateTime.MinValue;
        }

        public void LeaveVideo(string message="Meet verlassen")
        {
            retryTicket++; retryPending = false; attempts = 0;
            var proc = publisher;
            if(roomVoice!=null){if(roomVoice.IsChecked==true)EndMic("Meet beendet");roomVoice.IsChecked=false;roomVoice.IsEnabled=false;}
            CancelMeetMic();StopRound();together=false;
            if(gather!=null)gather.Content="Trio holen";
            publisher = null;
            videoReady = screenAllowed = sending = wasSharing = false;
            ResetView();
            if (joinVideo != null) {
                joinVideo.Content = "Mit Avatar beitreten";
                shareView.IsEnabled = shareWork.IsEnabled = false;
                shareView.IsChecked = shareWork.IsChecked = false;
                videoState.Text = message;
            }
            if (proc != null) Task.Run(() => {
                try { proc.StandardInput.Close(); if (!proc.WaitForExit(7000)) proc.Kill(); }
                catch {} finally { proc.Dispose(); }
            });
        }

        static string ComposeFrame(string image, string caption, string title)
        {
            using (var output = new MemoryStream())
            using (var bitmap = new D.Bitmap(640,360,D.Imaging.PixelFormat.Format24bppRgb))
            using (var g = D.Graphics.FromImage(bitmap)) {
                g.Clear(D.Color.FromArgb(8,49,47));
                if (image != null) {
                    using (var stream = new MemoryStream(Convert.FromBase64String(image)))
                    using (var src = D.Image.FromStream(stream)) {
                        int height = caption == null ? 360 : 288;
                        double factor = Math.Min(640.0/src.Width, (double)height/src.Height);
                        int w = (int)(factor*src.Width), h = (int)(factor*src.Height);
                        g.DrawImage(src,(640-w)/2,(height-h)/2,w,h);
                    }
                }
                if (caption != null) {
                    int y = image == null ? 138 : 292;
                    using (var font = new D.Font("Segoe UI",22,D.FontStyle.Bold,D.GraphicsUnit.Pixel))
                    using (var sub = new D.Font("Segoe UI",18,D.FontStyle.Regular,D.GraphicsUnit.Pixel)) {
                        g.DrawString(caption,font,D.Brushes.Aquamarine,16,y);
                        g.DrawString(title,sub,D.Brushes.White,new D.RectangleF(16,y+32,610,32));
                    }
                }
                bitmap.Save(output,D.Imaging.ImageFormat.Jpeg);
                return Convert.ToBase64String(output.ToArray());
            }
        }

        static void CheckMeetFrame(D.Bitmap test)
        {
            foreach (string image in new[] { null, EncodeJev(test).Split(',')[1] })
            {
                string jpeg = ComposeFrame(image,"Ananta · Test","Nur Testdaten");
                using (var stream = new MemoryStream(Convert.FromBase64String(jpeg)))
                using (var result = new D.Bitmap(stream))
                    if (result.Width != 640 || result.Height != 360 ||
                        result.RawFormat.Guid != D.Imaging.ImageFormat.Jpeg.Guid ||
                        jpeg.Length > 350000) throw new Exception("Meet JPEG");
            }
        }

        public async void MeetTick()
        {
            if(listening!=null && (hidden || closing || !win.IsVisible))EndMic("Mikrofon aus");
            if (!videoReady || closing) return;
            if (hidden || !win.IsVisible) { shareView.IsChecked = false; shareWork.IsChecked = false; }
            var now = DateTime.UtcNow;
            shareWork.IsEnabled = screenAllowed;
            shareView.IsEnabled = screenAllowed && jevOn;
            backdrop.IsEnabled = shareView.IsChecked==true;
            string viewLabel = jevOn ? "Live-Sichtfeld teilen · " + jevArea.SelectedItem : "Live-Sichtfeld teilen · zuerst Live starten";
            if (!viewLabel.Equals(shareView.Content)) shareView.Content = viewLabel;
            if (snapshot != null && (!CanJev(jevEpoch) || now >= snapshotExpires)) ResetView();
            if (sending || now < nextFrame) return;
            string image = snapshot;
            string caption = shareWork.IsChecked == true ? names[id] + "  ·  " +
                (working ? "Bearbeitet Anfrage" : InBrain ? "Second Brain" : jevBusy ? "Analysiert Sichtfeld" :
                 jevOn && LivePaused ? "Live pausiert" : labels[JevMode]) : null;
            string title = workTitle.Text;
            bool share = image != null || caption != null;
            if (!share && !wasSharing) return;
            var proc = publisher;
            sending = true;
            wasSharing = share;
            nextFrame = now.AddMilliseconds(640);
            try {
                string data = share ? await Task.Run(() => ComposeFrame(image,caption,title)) : null;
                if (publisher != proc) return;
                if ((image != null && (image != snapshot || !CanJev(jevEpoch))) ||
                    (caption != null && shareWork.IsChecked != true)) data = null;
                string line = data == null ? "{\"op\":\"clear\"}" : Json().Serialize(new {op="frame", jpeg=data,background=image!=null && backdrop.IsChecked==true});
                await WriteMeet(proc,line);
            } catch { if (publisher == proc) VideoLost("Freigabe beendet"); }
            finally { if (publisher == proc) sending = false; }
        }
    }
}
