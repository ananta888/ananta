using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;

partial class Trio
{
    static Dictionary<string, object> MeetPairingCall(object request)
    {
        var start=new ProcessStartInfo("wsl.exe","-d Ubuntu --cd ~ --exec python3 Projekte/Ananta/second-brain-pilot/letters/meet_bridge/ui_helper.py"){
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
            StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
        using(var proc=Process.Start(start)){
            byte[] raw=Encoding.UTF8.GetBytes(Json().Serialize(request));
            proc.StandardInput.BaseStream.Write(raw,0,raw.Length);Array.Clear(raw,0,raw.Length);proc.StandardInput.Close();
            var output=proc.StandardOutput.ReadToEndAsync();var discarded=proc.StandardError.ReadToEndAsync();
            if(!proc.WaitForExit(125000)){proc.Kill();throw new IOException();}
            if(proc.ExitCode!=0)throw new IOException();
            return Json().Deserialize<Dictionary<string,object>>(output.Result);
        }
    }
    static string MeetValue(Dictionary<string,object> item,string key)
    {return item!=null&&item.ContainsKey(key)?Convert.ToString(item[key]):"";}
    static bool MeetBool(Dictionary<string,object> item,string key)
    {return item!=null&&item.ContainsKey(key)&&true.Equals(item[key]);}
    static void OpenMeetUrl(string url){Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}
    static string MeetRoomUrl(string room)
    {return Regex.IsMatch(room??"","^room-[a-f0-9]{18}$")?"https://webrtc.ananta.de/?room="+room+"&mode=room&section=second-brain":"https://webrtc.ananta.de/?section=second-brain";}
    static bool ValidKeycloakVerification(string url)
    {
        Uri uri;return Uri.TryCreate(url,UriKind.Absolute,out uri)&&uri.Scheme=="https"&&uri.Host=="keycloak.ananta.de"&&uri.IsDefaultPort&&
            String.IsNullOrEmpty(uri.UserInfo)&&String.IsNullOrEmpty(uri.Fragment)&&uri.AbsolutePath.StartsWith("/realms/ananta/",StringComparison.Ordinal)&&url.Length<=512;
    }
    partial class Pet
    {
        Expander meetSection;
        MeetPairingView meetView;
        void MeetPanel(StackPanel config)
        {
            meetSection = new Expander {
                Header = "Ananta Meet · Raum koppeln · " + names[id],
                Margin = new Thickness(5)
            };
            meetSection.Expanded += (s,e) => {
                if (meetView == null)
                {
                    meetView = new MeetPairingView(names[id]);
                    meetSection.Content = meetView.Root;
                    VideoPanel(meetView.Root);
                }
                else meetView.Update();
            };
            config.Children.Add(meetSection);
        }
        public void OpenMeetPairing()
        {
            Open(2);
            meetSection.IsExpanded = true;
            meetSection.BringIntoView();
        }
        void RefreshMeet()
        {
            if (meetSection != null && meetSection.IsExpanded && meetView != null)
                meetView.Update();
        }
    }
    sealed class MeetRoomChoice
    {
        public string Id,Title;
        public override string ToString(){return String.IsNullOrWhiteSpace(Title) ? Id : Title+" · "+Id.Substring(Id.Length-6);}
    }
    sealed class MeetPairingView
    {
        public readonly StackPanel Root=new StackPanel{Margin=new Thickness(0,8,0,4)};
        public readonly Button Login=new Button{Content="Bei Ananta Meet anmelden",Margin=new Thickness(0,4,4,4)};
        public readonly Button Refresh=new Button{Content="Aktualisieren",Margin=new Thickness(0,4,4,4)};
        public readonly Button Logout=new Button{Content="Abmelden",Margin=new Thickness(0,4,4,4)};
        public readonly ComboBox Rooms=new ComboBox{Margin=new Thickness(0,4,0,4),MinHeight=28};
        public readonly Button Connect=new Button{Content="Raum koppeln",Margin=new Thickness(0,4,4,4),IsEnabled=false};
        public readonly Button Unlink=new Button{Content="Zuordnung lösen",Margin=new Thickness(0,4,4,4),IsEnabled=false};
        public readonly Button Manage=new Button{Content="In Meet verwalten",Margin=new Thickness(0,4,4,4)};
        public readonly TextBlock Status=new TextBlock{TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,4,0,4)};
        public readonly TextBlock Account=new TextBlock{TextWrapping=TextWrapping.Wrap};
        public readonly StackPanel Connections=new StackPanel();
        readonly string role; readonly Func<object,Dictionary<string,object>> call; readonly Action<string> openUrl;
        bool closed,busy,signedIn;string linked="";
        public MeetPairingView(string snake,Func<object,Dictionary<string,object>> request=null,Action<string> open=null)
        {
            role=snake;call=request??MeetPairingCall;openUrl=open??OpenMeetUrl;

            Root.Children.Add(new TextBlock{Text="Eigenen privaten Raum für Second Brain auswählen. Die Zuordnung startet weder einen Anruf noch eine Bildschirmfreigabe.",TextWrapping=TextWrapping.Wrap});
            Root.Children.Add(Account);
            var auth=new WrapPanel();auth.Children.Add(Login);auth.Children.Add(Refresh);auth.Children.Add(Logout);Root.Children.Add(auth);
            Root.Children.Add(new TextBlock{Text="Privater Raum für "+role});System.Windows.Automation.AutomationProperties.SetName(Rooms,"Privater Meet-Raum");
            Root.Children.Add(Rooms);
            var actions=new WrapPanel();actions.Children.Add(Connect);actions.Children.Add(Unlink);actions.Children.Add(Manage);Root.Children.Add(actions);
            Root.Children.Add(Status);Root.Children.Add(new ScrollViewer{Content=Connections,MaxHeight=80,VerticalScrollBarVisibility=ScrollBarVisibility.Auto});
            Connect.Content=role+" koppeln";
            Controls();
            Login.Click+=async(s,e)=>await SignIn();
            Refresh.Click+=async(s,e)=>await Execute(new{op="status"});
            Logout.Click+=async(s,e)=>await Execute(new{op="logout"});
            Rooms.SelectionChanged+=(s,e)=>Controls();
            Connect.Click+=async(s,e)=>{var r=Rooms.SelectedItem as MeetRoomChoice;if(r!=null)await Execute(new{op="connect",role=role,roomId=r.Id});};
            Unlink.Click+=async(s,e)=>{if(linked.Length>0)await Execute(new{op="unlink",role=role,roomId=linked});};
            Manage.Click+=(s,e)=>{try{var r=Rooms.SelectedItem as MeetRoomChoice;openUrl(MeetRoomUrl(r==null?linked:r.Id));}catch{Status.Text="Meet im Browser öffnen.";}};
            Root.Loaded+=(s,e)=>{closed=false;Update();};
            Root.Unloaded+=(s,e)=>closed=true;
        }
        public async void Update()
        {
            if (!busy && !closed) await Execute(new { op = "status" });
        }
        void Controls()
        {
            Login.IsEnabled=!busy&&!signedIn;Logout.IsEnabled=!busy&&signedIn;Refresh.IsEnabled=!busy;
            Rooms.IsEnabled=!busy&&signedIn;
            var selected = Rooms.SelectedItem as MeetRoomChoice;
            Connect.IsEnabled=!busy&&signedIn&&selected!=null&&selected.Id!=linked;
            Unlink.IsEnabled=!busy&&signedIn&&linked.Length>0;
        }
        void Render(Dictionary<string,object> response)
        {
            string error=MeetValue(response,"error");
            if(error.Length>0){Status.Text=error;return;}
            signedIn=MeetBool(response,"signedIn");Account.Text=signedIn?"Angemeldet als "+MeetValue(response,"display"):"Noch nicht angemeldet";
            var prior=Rooms.SelectedItem as MeetRoomChoice;
            var links=response!=null&&response.ContainsKey("links")?Json().ConvertToType<Dictionary<string,string>>(response["links"]):new Dictionary<string,string>();
            linked=links.ContainsKey(role)?links[role]:"";
            var choices=new List<MeetRoomChoice>();
            if(response!=null&&response.ContainsKey("rooms"))
                foreach(var item in Json().ConvertToType<List<Dictionary<string,object>>>(response["rooms"])){
                    string id=MeetValue(item,"roomId");if(Regex.IsMatch(id,"^room-[a-f0-9]{18}$"))choices.Add(new MeetRoomChoice{Id=id,Title=MeetValue(item,"title")});}
            Rooms.ItemsSource=choices;Rooms.SelectedItem=choices.FirstOrDefault(x=>x.Id==linked);
            if(Rooms.SelectedItem==null&&prior!=null)Rooms.SelectedItem=choices.FirstOrDefault(x=>x.Id==prior.Id);
            Connections.Children.Clear();
            if(response!=null&&response.ContainsKey("connections")){
                var status=Json().ConvertToType<List<Dictionary<string,object>>>(response["connections"]);
                foreach(var entry in links){
                    var room=choices.FirstOrDefault(x=>x.Id==entry.Value);
                    if(room==null||!new[]{"Ananta","Infinity","Luna"}.Contains(entry.Key))continue;
                    var state=status.FirstOrDefault(x=>MeetValue(x,"roomId")==room.Id);
                    string label=MeetValue(state,"state")=="online"?"Framework online":"zugeordnet · noch kein aktiver Heartbeat";
                    Connections.Children.Add(new TextBlock{Text=entry.Key+" · "+room.Title+" · "+label,TextWrapping=TextWrapping.Wrap});
                }
            }
            string notice=MeetValue(response,"notice");
            Status.Text = notice.Length > 0 ? notice : !signedIn ? "Mit deinem Ananta-Konto anmelden." :
                linked.Length > 0 ? "Zuordnung für " + role + " gespeichert." :
                choices.Count == 0 ? "Keine eigenen privaten Räume. In Meet einen Raum anlegen und aktualisieren." :
                "Eigenen privaten Raum auswählen.";
        }
        async Task SignIn()
        {
            if(busy)return;busy=true;Controls();Status.Text="Anmeldung öffnen …";
            try{
                var first=await Task.Run(()=>call(new{op="login_start"}));if(closed)return;
                string url=MeetValue(first,"verificationUrl");
                if(!ValidKeycloakVerification(url)){Render(first);if(Status.Text.Length==0)Status.Text="Anmeldung nicht verfügbar.";return;}
                openUrl(url);Status.Text="Anmeldung im Browser bestätigen. Danach hier den Raum auswählen.";
                for(int i=0;i<120&&!closed;i++){
                    int wait=5;int.TryParse(MeetValue(first,"interval"),out wait);wait=Math.Max(1,Math.Min(30,wait));
                    await Task.Delay(wait*1000);if(closed)return;
                    first=await Task.Run(()=>call(new{op="login_poll"}));
                    if(!MeetBool(first,"pending")){if(!closed)Render(first);return;}
                }
                if(!closed)Status.Text="Anmeldung noch nicht bestätigt.";
            }catch{if(!closed)Status.Text="Anmeldung nicht verfügbar.";}
            finally{busy=false;if(!closed)Controls();}
        }
        async Task Execute(object request)
        {
            if(busy)return;busy=true;Controls();Status.Text="Verbindung prüfen …";
            try{var response=await Task.Run(()=>call(request));if(!closed)Render(response);}
            catch{if(!closed)Status.Text="Lokale Framework-Verbindung nicht erreichbar.";}
            finally{busy=false;if(!closed)Controls();}
        }
    }
}
