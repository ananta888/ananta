$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$fx="$env:windir/Microsoft.NET/Framework64/v4.0.30319"
$opts=@('/nologo','/target:winexe','/out:AnantaTrio.exe','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:System.Web.Extensions.dll')
foreach($lib in 'PresentationCore','PresentationFramework','WindowsBase','System.Xaml'){
 $path="$fx/WPF/$lib.dll"
 if(!(Test-Path $path)){$path="$fx/$lib.dll"}
 $opts+="/r:$path"
}
foreach($n in 'Infinity','Ananta','Luna'){
 foreach($k in 'idle','running-left','running-right','running','review','waving','failed'){
 $dir="assets/$n/$k"
 if(!(Test-Path $dir)){continue}
 foreach($file in (Get-ChildItem "$dir/*.png" | Sort-Object Name)){$opts+="/resource:$($file.FullName),$n.$k.$($file.Name)"}
 }
}
& "$fx/csc.exe" @opts /resource:motion-table.json,motion-table.json BrowserLink.cs Profiles.cs Voice.cs Motion.cs Magic.cs Navigation.cs Explore.cs MeetPairing.cs MeetVideo.cs Stage.cs TrioTalk.cs MeetMic.cs GuestChoice.cs Brain.cs JevLive.cs Trio.cs Desk.cs Tail.cs Quick.cs Picture.cs Selection.cs Diagnostics.cs
if($LASTEXITCODE){throw 'Build failed'}
$p=Start-Process -FilePath "$pwd/AnantaTrio.exe" -ArgumentList '--test' -WindowStyle Hidden -PassThru -Wait
if($p.ExitCode){throw "Test failed $($p.ExitCode)"}
'OK'
