using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;

partial class Trio
{
    partial class Pet
    {
        readonly SemaphoreSlim meetWriter = new SemaphoreSlim(1,1);
        CheckBox backdrop, roomVoice;
        ComboBox stageModel;
        readonly string[] stageNames = {"Freie Bewegung","Atom","DNA","Würfel","Kugel","Pyramide","Torus"};
        readonly string[] stageCodes = {"","atom","dna","cube","sphere","pyramid","torus"};
        int stageAngle, stageZoom = 100;
        string zone = "stay";
        bool voiceAllowed;
        Process listening;
        Window micWindow;
        Button micStatus;
        readonly List<Button> micButtons = new List<Button>();
        TaskCompletionSource<bool> spoken;

        async Task WriteMeet(Process proc,string line)
        {
            await meetWriter.WaitAsync();
            try {
                if (publisher == proc && proc != null)
                    await Task.Run(()=>{proc.StandardInput.WriteLine(line);proc.StandardInput.Flush();});
            } finally {meetWriter.Release();}
        }
        async void Command(object cmd)
        {
            var proc=publisher;
            if (proc==null || !videoReady) return;
            try { await WriteMeet(proc,Json().Serialize(cmd)); }
            catch {if (publisher==proc) LeaveVideo("Meet-Verbindung beendet");}
        }
        void Scene()
        {
            if (stageModel==null || stageModel.SelectedIndex<0) return;
            Command(new {op="scene",model=stageCodes[stageModel.SelectedIndex],angle=stageAngle,zoom=stageZoom,zone=zone,together=together,guest=GuestId<0?"":names[GuestId]});
        }
        void ScenePanel(StackPanel root)
        {
            backdrop=new CheckBox{Content="Sichtfeld als 3D-Hintergrund",IsEnabled=false};
            root.Children.Add(backdrop);
            backdrop.Checked+=(s,e)=>{ResetView();Scene();};
            backdrop.Unchecked+=(s,e)=>{ResetView();Scene();};
            shareView.Unchecked+=(s,e)=>{backdrop.IsChecked=false;zone="stay";Scene();};
            root.Children.Add(Label("3D-Bühne · direkt in der Videokachel"));
            stageModel=new ComboBox{ItemsSource=stageNames,SelectedIndex=0,MinWidth=136};
            stageModel.SelectionChanged+=(s,e)=>Scene();
            var row=Row();row.Children.Add(stageModel);
            row.Children.Add(Chip("↶",()=>{stageAngle-=35;Scene();},"Links drehen"));
            row.Children.Add(Chip("↷",()=>{stageAngle+=35;Scene();},"Rechts drehen"));
            row.Children.Add(Chip("−",()=>{stageZoom=Math.Max(60,stageZoom-10);Scene();},"Verkleinern"));
            row.Children.Add(Chip("+",()=>{stageZoom=Math.Min(140,stageZoom+10);Scene();},"Vergrößern"));
            row.Children.Add(Chip("Erklären",()=>ExplainModel(),"Erklärung im Chat"));
            root.Children.Add(row);
            roomVoice=new CheckBox{Content="Gesprochene Antworten im Raum statt am PC ausgeben",IsEnabled=false};
            roomVoice.Unchecked+=(s,e)=>{StopRound();Command(new {op="silence"});if(spoken!=null)spoken.TrySetResult(false);};
            root.Children.Add(roomVoice);
            root.Children.Add(Label("Sprachdialog · dein Mikrofon → Whisper lokal → Text an dein Chatmodell. Bei Raumton hören alle die Antworten."));
            root.Children.Add(MicButton());
            TrioPanel(root);
        }
        void ExplainModel()
        {
            if (working || pendingPng!=null || draft.Text.Length>0 || stageModel.SelectedIndex<1) {
                note.Text="Objekt wählen und offenen Entwurf zuerst abschließen.";return;
            }
            draft.Text="Erkläre mir das 3D-Modell "+stageModel.Text+" in zwei kurzen Sätzen.";
            Open(0);Ask(false);
        }
        string StageQuestion(string text)
        {
            if (!videoReady || stageModel==null) return text;
            string q=text.ToLowerInvariant();
            if(q.Contains("ausblenden") || q.Contains("freie bewegung"))stageModel.SelectedIndex=0;
            else for(int i=1;i<stageNames.Length;i++)
                if(System.Text.RegularExpressions.Regex.IsMatch(q,@"\b"+stageNames[i].ToLowerInvariant()+@"\b"))
                    stageModel.SelectedIndex=i;
            if(q.Contains("größer"))stageZoom=Math.Min(140,stageZoom+10);
            if(q.Contains("kleiner"))stageZoom=Math.Max(60,stageZoom-10);
            if(q.Contains("dreh"))stageAngle+=q.Contains("links")?-35:35;
            if(q.Contains("oben")||q.Contains("unten"))
                zone=(q.Contains("oben")?"top-":"bottom-")+(q.Contains("links")?"left":"right");
            Scene();
            if(stageModel.SelectedIndex<1)return text;
            return text+"\n[Auf der Bühne ist ein vereinfachtes 3D-Modell zu sehen: "+stageModel.Text+
                ". Erkläre es bei passender Frage anschaulich. Keine erfundenen Aktionen.]";
        }
        Button MicButton()
        {
            var button=Chip("Sprachdialog",ToggleMic,"Lokal mit Whisper zuhören und nach einer Pause automatisch antworten. Text geht an das gewählte Chatmodell.");
            micButtons.Add(button);return button;
        }
        void MicText(string state)
        {
            if(micStatus!=null)micStatus.Content=names[id]+" · "+state+"   ■ Stopp";
            note.Text=state;
        }
        void EndMic(string message)
        {
            var proc=listening;
            if(proc==null)return;
            listening=null;StopRound();
            if(spoken!=null)spoken.TrySetResult(false);
            Command(new{op="silence"});
            try {if(!proc.HasExited)proc.Kill();}catch{}
            proc.Dispose();
            if(micWindow!=null){var w=micWindow;micWindow=null;w.Close();}
            micStatus=null;voiceBusy=false;
            foreach(var button in micButtons)button.Content="Sprachdialog";
            note.Text=message;
        }
        void ToggleMic()
        {
            if(listening!=null){EndMic("Mikrofon aus");return;}
            if(voiceBusy || working || roundRunning || micTurn!=null){note.Text="Bitte laufenden Dialog beenden.";return;}
            var script=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AnantaTrio","firefox","live_voice.py");
            var python=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Projekte","Lokale-KI-Windows",".venv","Scripts","python.exe");
            var start=new ProcessStartInfo(python,"-I -u \""+script+"\" "+names[id].ToLowerInvariant()){
                CreateNoWindow=true,UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true };
            try{
                var proc=listening=Process.Start(start);
                voiceBusy=true;
                micStatus=Btn("",()=>EndMic("Mikrofon aus"));
                micWindow=new Window{Content=micStatus,WindowStyle=WindowStyle.None,Topmost=true,ShowInTaskbar=false,
                    ShowActivated=false,Width=310,Height=46,Left=SystemParameters.WorkArea.Right-326,Top=SystemParameters.WorkArea.Bottom-65};
                micWindow.Closed+=(s,e)=>{if(listening==proc){micWindow=null;EndMic("Mikrofon aus");}};
                micWindow.Show();
                SetWindowDisplayAffinity(new WindowInteropHelper(micWindow).Handle,0x11u);
                MicText("Whisper lädt");
                foreach(var button in micButtons)button.Content="Mikrofon aus";
                proc.OutputDataReceived+=(s,e)=>win.Dispatcher.BeginInvoke(new Action(()=>VoiceEvent(proc,e.Data)));
                proc.BeginOutputReadLine();proc.BeginErrorReadLine();
            }catch{EndMic("Whisper nicht verfügbar");note.Text="Whisper nicht verfügbar";}
        }
        async void VoiceEvent(Process proc,string line)
        {
            if(listening!=proc)return;
            try{
                if(line==null){EndMic("Sprachdialog beendet · Mikrofon und Whisper prüfen");return;}
                var data=Json().Deserialize<Dictionary<string,object>>(line);
                string state=MeetValue(data,"state");
                if(state=="listening")MicText("Ich höre zu");
                if(state=="decode")MicText("Whisper erkennt");
                if(state=="playing")MicText("Antwort läuft");
                if(state=="pcm"){
                    if(roomVoice==null || roomVoice.IsChecked!=true || !videoReady) {EndMic("Raumton aus");return;}
                    MicText("Spricht in Meet");
                    await SpeakOnStage(id,bubbleText,MeetValue(data,"data"));
                    await GuestReplies(proc);
                    if(listening!=proc)return;
                    proc.StandardInput.WriteLine("resume");proc.StandardInput.Flush();
                }
                if(state!="question")return;
                if(working){proc.StandardInput.WriteLine("{}");proc.StandardInput.Flush();return;}
                string text=MeetValue(data,"text"), message=StageQuestion(text);
                bool room=roomVoice!=null && roomVoice.IsChecked==true && voiceAllowed && videoReady;
                var session=publisher;
                string q=text.ToLowerInvariant();
                bool wantsImage=(q.Contains("bildschirm")||q.Contains("siehst")||q.Contains("sichtfeld")||q.Contains("ausschnitt") || q.Contains("sichtbereich"));
                string image=wantsImage &&
                    shareView!=null && shareView.IsChecked==true && CanJev(jevEpoch) && DateTime.UtcNow<snapshotExpires?snapshot:null;
                var prior=history.ToArray();
                bool choose=AutoCast;
                var gpu=visionKeys[visionModel];
                string reply;
                working=true;MicText(image==null?"Denkt nach":"Prüft Sichtfeld");
                try{
                    var prompt=message+"\nAntworte mündlich in höchstens zwei kurzen Sätzen."+(choose?ChooseGuests:"");
                    if(wantsImage && image==null)reply="Ich habe gerade kein Live-Bild. Aktiviere die Sichtfeldfreigabe und schließe das Chatfenster, damit ich wieder sehen kann.";
                    else if(image!=null)
                        reply=await Task.Run(()=>Call("picture",id,new{image="data:image/png;base64,"+image,gpu=gpu,message=prompt,mode="chat",style="brief",history=prior,screen=new{text="",surface="unknown"}}));
                    else reply=await Task.Run(()=>Call("chat",id,new{message=prompt,mode="chat",history=prior,style="brief"}));
                }finally{working=false;}
                if(listening!=proc)return;
                if(choose)ApplyChoice(text,ref reply);
                Remember(text,text,reply,null);
                if(room && (session!=publisher || roomVoice.IsChecked!=true)){EndMic("Raumton beendet");return;}
                bubbleText=Limit(reply,470);
                var input=Encoding.UTF8.GetBytes(Json().Serialize(new{text=reply,room=room})+"\n");
                proc.StandardInput.BaseStream.Write(input,0,input.Length);proc.StandardInput.BaseStream.Flush();
            }catch{if(listening==proc)EndMic("Dialog gestoppt · Sprachdienst oder Modell prüfen");}
        }
    }
}
