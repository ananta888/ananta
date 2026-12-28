using System;
using System.IO;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading.Tasks;

partial class Trio
{
    partial class Pet
    {
        string micRequest;
        object micTurn;
        static string DecodeMeet(byte[] pcm)
        {
            if(pcm.Length==0 || pcm.Length>320000 || pcm.Length%3200!=0)throw new IOException();
            var root=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            var script=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AnantaTrio","firefox","live_voice.py");
            var python=Path.Combine(root,"Projekte","Lokale-KI-Windows",".venv","Scripts","python.exe");
            var start=new ProcessStartInfo(python,"-I -u \""+script+"\" ananta --meet"){
                CreateNoWindow=true,UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true};
            using(var child=Process.Start(start)){
                child.StandardInput.BaseStream.Write(pcm,0,pcm.Length);child.StandardInput.Close();
                var result=child.StandardOutput.ReadToEndAsync();
                if(!child.WaitForExit(55000)){child.Kill();throw new IOException();}
                if(child.ExitCode!=0)throw new IOException();
                return MeetValue(Json().Deserialize<Dictionary<string,object>>(result.Result),"text").Trim();
            }
        }
        void CancelMeetMic()
        {
            if(micTurn==null)return;
            micTurn=null;micRequest=null;
            if(spoken!=null)spoken.TrySetResult(false);
        }
        async void MeetMic(Process proc,Dictionary<string,object> info)
        {
            var token=MeetValue(info,"token");
            if(MeetValue(info,"state")=="meetCancel"){
                if(token==micRequest)CancelMeetMic();
                return;
            }
            if(id!=1 || !videoReady || publisher!=proc || micTurn!=null || voiceBusy || spoken!=null || working || roundRunning){
                Command(new{op="micDone",token=token,result="busy"});return;
            }
            object turn=micTurn=new object();
            micRequest=token;
            string result="fail";
            try{
                byte[] audio=Convert.FromBase64String(MeetValue(info,"pcm"));
                string text;
                try{text=await Task.Run(()=>DecodeMeet(audio));}
                finally{Array.Clear(audio,0,audio.Length);}
                if(turn!=micTurn || proc!=publisher)return;
                if(String.IsNullOrWhiteSpace(text)){result="retry";return;}
                bool choose=AutoCast;
                string prompt=StageQuestion(text)+"\nÖffentliche Meet-Frage. Antworte in einem kurzen deutschen Satz ohne private Inhalte."+(choose?ChooseGuests:"");
                string answer=await Task.Run(()=>Call("chat",id,new {message=prompt,mode="chat",style="brief",history=new object[0]}));
                if(turn!=micTurn || proc!=publisher)return;
                if(choose)ApplyChoice(text,ref answer);
                string line=Limit(answer.Trim(),320);
                if(line.Length==0)throw new IOException();
                string pcm=await Task.Run(()=>MakeSpeech(id,line));
                if(turn!=micTurn || proc!=publisher)return;
                await SpeakOnStage(id,line,pcm,token);
                result="ready";
            }catch{result="fail";}
            finally{
                if(turn==micTurn){
                    micTurn=null;micRequest=null;
                    if(proc==publisher)Command(new{op="micDone",token=token,result=result});
                }
            }
        }
    }
}
