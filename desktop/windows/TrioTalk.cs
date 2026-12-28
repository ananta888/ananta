using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;

partial class Trio
{
    partial class Pet
    {
        bool together, roundRunning;
        int roundGeneration;
        Button gather, discuss;
        ComboBox guests;
        int GuestId {get{if(AutoCast)return invited=="LUNA"?2:invited=="INFINITY"?0:-1;return guests==null || guests.SelectedIndex<=0 ? -1 : (id+guests.SelectedIndex)%3;}}

        TextBox roundTopic;
        TextBlock roundState;
        string bubbleText="";
        void TrioPanel(StackPanel panel)
        {
            panel.Children.Add(Label("Trio · gemeinsam in dieser Videokachel"));
            GuestOptions(panel);
            var row=Row();
            gather=Chip("Trio holen",Gather,"Gäste in der eigenen Kachel einblenden. Bei Raumton mit Begrüßung.");
            discuss=Chip("Gespräch starten",()=>Talk(false),"Nur das Thema und die Antworten dieser Runde an die drei Chatmodelle geben. Alle im Raum hören die Antworten.");
            guests=new ComboBox{ItemsSource=new[]{"Beide Gäste",names[(id+1)%3],names[(id+2)%3]},SelectedIndex=0,MinWidth=110};
            guests.SelectionChanged+=(s,e)=>{if(automatic!=null)automatic.IsChecked=false;StopRound();Scene();};
            row.Children.Add(guests);
            row.Children.Add(gather);row.Children.Add(discuss);
            roundTopic=new TextBox{MaxLength=280,MinHeight=27,TextWrapping=TextWrapping.Wrap};
            roundState=Label("Optionales Thema für alle drei · ohne privaten Chatverlauf");
            panel.Children.Add(roundState);panel.Children.Add(roundTopic);panel.Children.Add(row);
        }
        void StopRound()
        {
            roundGeneration++;
            if(roundRunning){
                Command(new {op="silence"});
                if(spoken!=null)spoken.TrySetResult(false);
                roundRunning=false;
            }
            if(discuss!=null)discuss.Content="Gespräch starten";
        }
        void Gather()
        {
            if(!videoReady){note.Text="Zuerst mit dem Avatar beitreten.";return;}
            if(automatic!=null)automatic.IsChecked=false;StopRound();
            together=!together;
            gather.Content=together?"Gäste verabschieden":"Trio holen";
            roundState.Text=together?"Gemeinsam auf der Bühne · Thema eingeben":"Solo · Gäste verabschiedet";
            Scene();
            if(together && roomVoice.IsChecked==true && listening==null)Talk(true);
        }
        static string MakeSpeech(int actor,string text)
        {
            var script=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AnantaTrio","firefox","live_voice.py");
            var python=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Projekte","Lokale-KI-Windows",".venv","Scripts","python.exe");
            var start=new ProcessStartInfo(python,"-I -u \""+script+"\" "+names[actor].ToLowerInvariant()+" --line"){
                CreateNoWindow=true,UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true};
            using(var child=Process.Start(start)){
                var body=Encoding.UTF8.GetBytes(text);
                child.StandardInput.BaseStream.Write(body,0,body.Length);child.StandardInput.Close();
                var result=child.StandardOutput.ReadToEndAsync();
                if(!child.WaitForExit(15000)){child.Kill();throw new IOException();}
                if(child.ExitCode!=0 || result.Result.Length<100)throw new IOException();
                return result.Result.Trim();
            }
        }
        async Task SpeakOnStage(int actor,string text,string audio,string token=null)
        {
            var wait=spoken=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            try {
                await WriteMeet(publisher,Json().Serialize(new{op="speech",token=token,pcm=audio,speaker=names[actor],words=text}));
                await Task.WhenAny(wait.Task,Task.Delay(45000));
                if(!wait.Task.IsCompleted || !wait.Task.Result)throw new IOException();
            } finally {if(spoken==wait)spoken=null;}
        }
        async void Talk(bool greeting)
        {
            if(roundRunning){StopRound();roundState.Text="Gespräch beendet";return;}
            if(!videoReady || !voiceAllowed || roomVoice.IsChecked!=true){
                roundState.Text="Für das Gespräch Raumton einschalten und in Meet beitreten.";return;
            }
            if(listening!=null || voiceBusy || micTurn!=null){roundState.Text="Für die Gesprächsrunde zuerst das Mikrofon ausschalten.";return;}
            string topic=roundTopic.Text.Trim();
            if(!greeting && topic.Length==0){roundState.Text="Bitte ein gemeinsames Thema eingeben.";return;}
            if(automatic!=null)automatic.IsChecked=false;
            int generation=++roundGeneration;
            roundRunning=true;together=true;gather.Content="Gäste verabschieden";discuss.Content="Gespräch stoppen";Scene();
            var cast=GuestId<0?new[]{id,(id+1)%3,(id+2)%3}:new[]{id,GuestId,id};
            var lines=new[]{"Wer kommt zu mir an den See?", "Ich bin da! Was wollen wir heute gemeinsam entdecken?", "Lasst uns mit einer Frage aus dem Raum anfangen."};
            if(stageModel.SelectedIndex>0 && !greeting)topic+=" · Im Modell über dem See: "+stageModel.Text;
            string context="";
            try{
                for(int k=0;k<3;k++){
                    int actor=cast[k];
                    roundState.Text=names[actor]+" · bereitet Antwort vor";
                    string line;
                    if(greeting)line=lines[k];
                    else{
                        string prompt="Du bist "+names[actor]+". In einem öffentlichen Gespräch geht es um: "+topic+
                            "\nBisher gesagt: "+context+"\nAntworte auf Deutsch mit einem einzigen kurzen Satz, ohne Namenspräfix. "+
                            (k==0?"Stelle eine konkrete Einstiegsfrage.":k==1?"Beantworte die Frage.":"Ergänze ein konkretes Beispiel.");
                        line=await Task.Run(()=>Call("chat",actor,new{message=prompt,style="brief",mode="chat",history=new object[0]}));
                    }
                    if(roundGeneration!=generation)return;
                    line=Limit(line.Replace("\n"," ").Trim(),190);
                    context+=names[actor]+": "+line+"\n";
                    var audio=await Task.Run(()=>MakeSpeech(actor,line));
                    if(roundGeneration!=generation)return;
                    roundState.Text=names[actor]+" · "+line;
                    await SpeakOnStage(actor,line,audio);
                    if(roundGeneration!=generation)return;
                }
                roundState.Text="Runde beendet · neues Thema eingeben";
            }catch{if(generation==roundGeneration)roundState.Text="Gespräch unterbrochen · Ton und Chatmodell prüfen.";}
            finally{if(generation==roundGeneration){roundRunning=false;discuss.Content="Gespräch starten";}}
        }
    }
}
