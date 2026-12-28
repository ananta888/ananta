using System;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Controls;

partial class Trio
{
    partial class Pet
    {
        CheckBox automatic;
        string invited="";
        bool AutoCast {get{return id==1 && videoReady && automatic!=null && automatic.IsChecked==true;}}
        const string ChooseGuests = "\nRegie für Ananta: Entscheide selbst, ob Fachhilfe sinnvoll ist. Beginne mit genau einem Marker: [SOLO] bei einfachen Fragen, [LUNA] für Prüfung, Fehler oder Risiken, [INFINITY] für Ideen und Erkundung, [TRIO] für Abwägungen und mehrere Perspektiven. Danach die eigentliche Antwort. Keine Namen oder Regiehinweise in der Antwort.";
        void GuestOptions(StackPanel panel)
        {
            if(id!=1)return;
            automatic=new CheckBox{Content="Ananta wählt Gäste automatisch",IsChecked=true};
            panel.Children.Add(automatic);
            panel.Children.Add(Label("Bei Raumton antworten Gäste auf Anantas gesprochene Antwort. Die Gäste erhalten nur diesen öffentlichen Gesprächsteil."));
            automatic.Checked+=(s,e)=>{StopRound();invited="";together=false;Scene();};
            automatic.Unchecked+=(s,e)=>{StopRound();invited="";};
        }
        static string Decide(string question,ref string answer)
        {
            var match=Regex.Match(answer,@"^\s*\[(SOLO|LUNA|INFINITY|TRIO)\]\s*",RegexOptions.IgnoreCase);
            if(match.Success)answer=answer.Substring(match.Length).Trim();
            var q=question.ToLowerInvariant();
            if(q.Contains("ohne gäste")||q.Contains("allein")||q.Contains("verabschiede"))return "SOLO";
            if(q.Contains("beide")||q.Contains("trio")||(q.Contains("luna")&&q.Contains("infinity")))return "TRIO";
            if(q.Contains("luna"))return "LUNA";
            if(q.Contains("infinity"))return "INFINITY";
            if(match.Success)return match.Groups[1].Value.ToUpperInvariant();
            if(Regex.IsMatch(q,"vergleic|abwäg|pro und contra|vor- und nachteile"))return "TRIO";
            if(Regex.IsMatch(q,"prüf|fehler|risik|kritik|analyse"))return "LUNA";
            if(Regex.IsMatch(q,"idee|entdeck|entwurf|kreativ|erkund"))return "INFINITY";
            return "SOLO";
        }
        void ApplyChoice(string question,ref string answer)
        {
            string pick=Decide(question,ref answer);
            if(!AutoCast||roundRunning)return;
            invited=pick;
            together=pick!="SOLO";
            gather.Content=together?"Gäste verabschieden":"Trio holen";
            roundState.Text="Anantas Wahl · "+(pick=="SOLO"?"Allein":pick=="TRIO"?"Luna und Infinity":pick=="LUNA"?"Luna":"Infinity");
            Scene();
        }
        public static void CheckChoice()
        {
            string answer="[LUNA] Das ist ein Test.";
            if(Decide("Wie geht es?",ref answer)!="LUNA" || answer!="Das ist ein Test." ||
               Decide("Bitte allein",ref answer)!="SOLO" || Decide("Neue Ideen",ref answer)!="INFINITY" ||
               Decide("Vergleiche das",ref answer)!="TRIO")throw new Exception("Guest choice");
        }
        async Task GuestReplies(System.Diagnostics.Process mic)
        {
            if(!AutoCast || !together || invited=="" || roundRunning)return;
            int generation=++roundGeneration;
            roundRunning=true;discuss.Content="Gespräch stoppen";
            var team=GuestId<0?new[]{2,0}:new[]{GuestId};
            string context=bubbleText;
            try{
                foreach(var actor in team){
                    if(generation!=roundGeneration||mic!=listening||roomVoice.IsChecked!=true)return;
                    MicText(names[actor]+" denkt nach");
                    string prompt="Du bist "+names[actor]+". Reagiere mit genau einem kurzen deutschen Satz ohne Namenspräfix. "+
                        (actor==2?"Prüfe die Aussage sachlich.":"Ergänze eine frische Idee.")+" Öffentliche Aussage: "+context;
                    string result=await Task.Run(()=>Call("chat",actor,new{message=prompt,style="brief",mode="chat",history=new object[0]}));
                    string line=Limit(result.Trim(),180);
                    if(generation!=roundGeneration||mic!=listening)return;
                    string pcm=await Task.Run(()=>MakeSpeech(actor,line));
                    if(generation!=roundGeneration||mic!=listening||roomVoice.IsChecked!=true)return;
                    MicText(names[actor]+" spricht");
                    await SpeakOnStage(actor,line,pcm);
                    context+=" "+line;
                }
            }finally{if(generation==roundGeneration){roundRunning=false;discuss.Content="Gespräch starten";}}
        }
    }
}
