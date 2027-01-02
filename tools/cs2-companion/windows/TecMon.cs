using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Reflection;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

static class TecMon {
  public static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
  public static string Root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
  public static Color Gold = Color.FromArgb(232,197,115), Background = Color.FromArgb(13,14,24), Violet = Color.FromArgb(167,139,250);
  public static string Q(string value) {
    var result=new StringBuilder("\""); int slashes=0;
    foreach(char c in value) { if(c=='\\') { slashes++; continue; } result.Append('\\', c=='"' ? slashes*2+1 : slashes); result.Append(c); slashes=0; }
    return result.Append('\\',slashes*2).Append('"').ToString();
  }
  public static string DetectGame() {
    var steam=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),"Steam");
    var libraries=new List<string> { steam };
    var libraryFile=Path.Combine(steam,"steamapps","libraryfolders.vdf");
    if(File.Exists(libraryFile)) foreach(System.Text.RegularExpressions.Match match in System.Text.RegularExpressions.Regex.Matches(File.ReadAllText(libraryFile),"\"path\"\\s+\"([^\"]+)\"")) libraries.Add(match.Groups[1].Value.Replace("\\\\","\\"));
    return libraries.Select(p=>Path.Combine(p,@"steamapps\common\Counter-Strike Global Offensive\game\bin\win64\cs2.exe")).FirstOrDefault(File.Exists) ?? "";
  }
  public static ProcessStartInfo Info(string exe, params string[] args) {
    return new ProcessStartInfo(exe, String.Join(" ", args.Select(Q))) { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = Root };
  }
  public static void Private(string directory) {
    var security = new DirectorySecurity(); security.SetAccessRuleProtection(true, false);
    var user = WindowsIdentity.GetCurrent().User;
    security.SetOwner(user);
    foreach(var sid in new [] { user, new SecurityIdentifier(WellKnownSidType.LocalSystemSid, null) })
      security.AddAccessRule(new FileSystemAccessRule(sid, FileSystemRights.FullControl, InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow));
    Directory.SetAccessControl(directory, security);
  }
  public static void Extract(string target) {
    target = Path.GetFullPath(target).TrimEnd('\\');
    if(target == Path.GetPathRoot(target).TrimEnd('\\')) throw new Exception("Bitte einen eigenen TecMon-Programmordner wählen.");
    if(Directory.Exists(target) && Directory.EnumerateFileSystemEntries(target).Any() && !File.Exists(Path.Combine(target,"tecmon-app.marker"))) throw new Exception("Der Zielordner ist nicht leer. Bitte einen eigenen TecMon-Ordner wählen.");
    Directory.CreateDirectory(target);
    // Eine frische Deinstallation (Kennung jünger als 2 Minuten) erst zu Ende laufen lassen, statt hineinzuentpacken.
    // Eine alte Kennung (Helfer gescheitert) wird entfernt; geht das nicht, bricht das Setup ab, damit kein Helfer neue Dateien löscht.
    var pending=Path.Combine(target,UninstallToken);
    if(File.Exists(pending)) {
      if(DateTime.UtcNow-File.GetLastWriteTimeUtc(pending)<TimeSpan.FromMinutes(2)) throw new Exception("TecMon wird in diesem Ordner gerade entfernt. Bitte zwei Minuten warten und das Setup erneut starten.");
      try { File.Delete(pending); } catch(Exception e) { throw new Exception("Eine alte Deinstallation in diesem Ordner lässt sich nicht aufräumen ("+e.Message+"). Bitte die Datei "+UninstallToken+" löschen und das Setup erneut starten."); }
    }
    using(var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonPayload")) {
      if(stream == null) throw new Exception("Installationspaket fehlt.");
      using(var zip = new ZipArchive(stream, ZipArchiveMode.Read)) {
        foreach(var entry in zip.Entries) {
          var full = Path.GetFullPath(Path.Combine(target, entry.FullName.Replace('/', '\\')));
          if(!full.StartsWith(target + "\\", StringComparison.OrdinalIgnoreCase)) throw new Exception("Ungültiger Paketpfad.");
          if(entry.FullName.EndsWith("/")) { Directory.CreateDirectory(full); continue; }
          Directory.CreateDirectory(Path.GetDirectoryName(full));
          // Preserve installation location/configuration on an update.
          if(Path.GetFileName(full) == "installation.json" && File.Exists(full)) continue;
          using(var from = entry.Open()) using(var to = File.Create(full)) from.CopyTo(to);
        }
      }
    }
    File.WriteAllText(Path.Combine(target, "tecmon-app.marker"), "TecMon Companion 0.3\r\n");
  }
  public static void PrepareUpdate(string target) {
    target=Path.GetFullPath(target).TrimEnd('\\');
    if(!File.Exists(Path.Combine(target,"tecmon-app.marker"))) return;
    var file=Path.Combine(target,"installation.json");
    if(!File.Exists(file)) file=Path.Combine(target,"installation.pending.json");
    if(!File.Exists(file)) return;
    var config=Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(file));
    if(Convert.ToString(config["format"])!="tecmon-installation-v1") throw new Exception("Unbekannte TecMon-Installation.");
    /* Seit 0.40 ohne PostgreSQL: nur ältere Installationen haben noch eine private Datenbank zu beenden. */
    if(!config.ContainsKey("clusterDir") || !config.ContainsKey("postgresBin")) return;
    var data=Path.GetFullPath(Convert.ToString(config["dataDir"]));
    var cluster=Path.GetFullPath(Convert.ToString(config["clusterDir"]));
    var bin=Path.GetFullPath(Convert.ToString(config["postgresBin"]));
    /* PostgreSQL oder Datenbank vom Nutzer entfernt: nichts zu beenden, das Update muss trotzdem laufen. */
    if(!File.Exists(Path.Combine(cluster,"PG_VERSION")) || !File.Exists(Path.Combine(bin,"pg_ctl.exe"))) return;
    if(!bin.Equals(Path.Combine(target,@"tools\postgresql\bin"),StringComparison.OrdinalIgnoreCase) ||
       !cluster.Equals(Path.Combine(data,@"TecMon-Private\postgres\data"),StringComparison.OrdinalIgnoreCase) ||
       !File.Exists(Path.Combine(data,@"TecMon-Private\tecmon-data.marker")))
      throw new Exception("Datenbankpfade entsprechen keiner verwalteten TecMon-Installation.");
    if(!File.Exists(Path.Combine(cluster,"PG_VERSION"))) return;
    if(Probe(config.ContainsKey("installationId") ? Convert.ToString(config["installationId"]) : ""))
      throw new Exception("Bitte den laufenden Companion zuerst über 'Companion beenden' schließen. Danach Setup erneut starten.");
    var status=Info(Path.Combine(bin,"pg_ctl.exe"),"status","-D",cluster); status.WorkingDirectory=target;
    using(var check=Process.Start(status)) {
      if(!check.WaitForExit(10000)) throw new Exception("Datenbankstatus konnte nicht geprüft werden.");
      if(check.ExitCode==3) return;
      if(check.ExitCode!=0) throw new Exception("Datenbankstatus konnte nicht geprüft werden. Companion schließen und erneut versuchen.");
    }
    var stop=Info(Path.Combine(bin,"pg_ctl.exe"),"stop","-D",cluster,"-m","fast","-w","-t","30"); stop.WorkingDirectory=target;
    using(var child=Process.Start(stop)) {
      if(!child.WaitForExit(40000) || child.ExitCode!=0) throw new Exception("Alte private TecMon-Datenbank konnte nicht sauber beendet werden. Companion schließen und erneut versuchen.");
    }
  }
  static readonly string[] UpdateFiles={"TecMon Companion.exe","figure-model.json","figure-model-catalog.json","tecmon-demo-rewriter.exe","README.md","dependency-manifest.json","THIRD-PARTY-NOTICES.txt","unpack-tools.ps1","Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll","WebView2-LICENSE.txt","WebView2-NOTICE.txt"};
  static string UpdatePath(string target, string name) {
    string relative=name.Replace('\\','/');
    bool allowed=relative.StartsWith("public/",StringComparison.Ordinal) || (!relative.Contains("/") &&
      (relative.EndsWith(".mjs",StringComparison.Ordinal) || UpdateFiles.Contains(relative)));
    string full=Path.GetFullPath(Path.Combine(target,relative.Replace('/','\\')));
    if(!allowed || !full.StartsWith(target+"\\",StringComparison.OrdinalIgnoreCase) || relative.Contains("..")) throw new Exception("Unzulässiger Update-Pfad: "+relative);
    return full;
  }
  public static void ApplyUpdate(string target, string parent, bool launch=true) {
    target=Path.GetFullPath(target).TrimEnd('\\');
    if(!File.Exists(Path.Combine(target,"tecmon-app.marker")) || !File.Exists(Path.Combine(target,"installation.json")))
      throw new Exception("Bitte den eingerichteten TecMon-Programmordner auswählen. Das Update richtet nichts neu ein.");
    if(!String.IsNullOrEmpty(parent)) {
      var config=Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(target,"installation.json")));
      string expected=Convert.ToString(config["installationId"]);
      DateTime deadline=DateTime.UtcNow.AddSeconds(60);
      // The update handoff depends on the service releasing its port, not an OS PID namespace.
      while(Probe(expected)) {
        if(DateTime.UtcNow>=deadline) throw new Exception("Companion-Dienst wurde für das Update nicht beendet.");
        Thread.Sleep(300);
      }
      WaitForFigure(target);
    }
    PrepareUpdate(target);
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonUpdate")) {
      if(stream==null) throw new Exception("Update-Paket fehlt.");
      using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)) {
        if(zip.Entries.Count>512 || zip.Entries.Sum(e=>e.Length)>60L*1024*1024) throw new Exception("Update-Paket zu groß.");
        // Erst alle Pfade prüfen, dann schreiben: ein abgelehnter Eintrag darf kein halbes Update hinterlassen.
        foreach(var entry in zip.Entries) UpdatePath(target,entry.FullName);
        var modelInfo=zip.GetEntry("figure-model.json");
        if(modelInfo!=null) using(var reader=new StreamReader(modelInfo.Open())) FigureModelSource.Migrate(target,reader.ReadToEnd());
        /* Seit 0.65.1: Originale der geänderten Dateien im Speicher halten (Paket höchstens 60 MB). Scheitert ein Schreiben
           (voller Datenträger, gesperrte Datei), alles zurückschreiben, damit kein Mix aus alter EXE und neuen Modulen bleibt
           und der anschließende Neustart die bisherige Installation startet. null = Datei war neu. */
        var originals=new List<KeyValuePair<string,byte[]>>();
        try {
        foreach(var entry in zip.Entries) {
          string relative=entry.FullName.Replace('\\','/');
          string full=UpdatePath(target,entry.FullName);
          var directory=Path.GetDirectoryName(full);
          for(var check=directory; check.Length>target.Length; check=Path.GetDirectoryName(check))
            if(Directory.Exists(check) && (File.GetAttributes(check)&FileAttributes.ReparsePoint)!=0) throw new Exception("Update-Ziel enthält eine Verknüpfung.");
          if(File.Exists(full) && (File.GetAttributes(full)&FileAttributes.ReparsePoint)!=0) throw new Exception("Update-Ziel enthält eine Verknüpfung.");
          if(relative.EndsWith("/")) {Directory.CreateDirectory(full);continue;}
          using(var contents=new MemoryStream()) {
            using(var input=entry.Open()) input.CopyTo(contents);
            var bytes=contents.ToArray();
            byte[] previous=File.Exists(full)?File.ReadAllBytes(full):null;
            if(previous!=null) using(var sha=System.Security.Cryptography.SHA256.Create())
              if(sha.ComputeHash(previous).SequenceEqual(sha.ComputeHash(bytes))) continue;
            Directory.CreateDirectory(directory);
            originals.Add(new KeyValuePair<string,byte[]>(full,previous));
            // Die Figur (TecMon Companion.exe) beendet sich erst, wenn sie den Dienst mehrmals nicht erreicht.
            var deadline=DateTime.UtcNow.AddSeconds(60);
            while(true) {try{File.WriteAllBytes(full,bytes);break;}catch(IOException){if(DateTime.UtcNow>=deadline)throw;Thread.Sleep(250);}}
          }
        }
        } catch {
          RestoreOriginals(originals);
          throw;
        }
      }
    }
    UpdateRegistration(target);
    WriteUpdateResult(target,"installed","");
    /* Die installierte App als eigenen Prozess starten: der Updater selbst enthält keine Figur-Bilder (Größengrenze),
       ein Start im Updater-Prozess zeigte deshalb keine Figur (0.46.2). */
    if(launch) Process.Start(new ProcessStartInfo(Path.Combine(target,"TecMon Companion.exe")){WorkingDirectory=target,UseShellExecute=false});
  }
  static void RestoreOriginals(List<KeyValuePair<string,byte[]>> originals) {
    for(int i=originals.Count-1;i>=0;i--) {
      var item=originals[i];
      try{if(item.Value==null){if(File.Exists(item.Key))File.Delete(item.Key);}else File.WriteAllBytes(item.Key,item.Value);}catch{}
    }
  }
  /* Seit 0.65.1: Die Figur hält „TecMon Companion.exe“ offen und schließt sich erst, wenn sie den Dienst mehrmals nicht
     erreicht. Hing sie (offene Rückfrage, Studio), schlug das Schreiben nach 60 s fehl und hinterließ neue .mjs-Dateien
     neben der alten EXE. Darum vor dem ersten Schreiben warten, dann höflich schließen, zuletzt beenden. */
  static void WaitForFigure(string target) {
    string exe=Path.Combine(target,"TecMon Companion.exe");int self=Process.GetCurrentProcess().Id;
    DateTime soft=DateTime.UtcNow.AddSeconds(30),hard=soft.AddSeconds(10);bool asked=false;
    while(true) {
      var running=new List<Process>();
      foreach(var process in Process.GetProcessesByName("TecMon Companion")) {
        bool ours=false;
        try{ours=process.Id!=self&&String.Equals(process.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase);}
        catch{ours=false;} // Unlesbarer Pfad: nie fremde Installationen schließen.
        if(ours)running.Add(process);else process.Dispose();
      }
      if(running.Count==0)return;
      try {
        if(DateTime.UtcNow>=hard){foreach(var process in running)try{process.Kill();process.WaitForExit(5000);}catch{}return;}
        if(!asked&&DateTime.UtcNow>=soft){asked=true;foreach(var process in running)try{process.CloseMainWindow();}catch{}}
      } finally {foreach(var process in running)process.Dispose();}
      Thread.Sleep(300);
    }
  }
  /* Fehlgeschlagenes Update aus dem laufenden Companion: Der Dienst ist schon beendet, die Figur geschlossen. Ohne Neustart
     stand der Nutzer ohne Companion da („Updater hängt“). Die bisherige Installation wieder starten. */
  static void RelaunchAfterFailedUpdate(string target) {
    try {
      target=Path.GetFullPath(target).TrimEnd('\\');
      var config=Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(target,"installation.json")));
      if(Probe(Convert.ToString(config["installationId"])))return;
      var app=Path.Combine(target,"TecMon Companion.exe");
      if(File.Exists(app))Process.Start(new ProcessStartInfo(app){WorkingDirectory=target,UseShellExecute=false});
    } catch {}
  }
  public static void WriteUpdateResult(string target,string status,string message) {
    try {File.WriteAllText(Path.Combine(target,"update-result.json"),Json.Serialize(new { status=status,message=message,version="0.97.0",time=DateTime.UtcNow.ToString("o") }),new UTF8Encoding(false));} catch {}
  }
  public static void UpdateRegistration(string target) {
    using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\TecMonCompanion",true)) {
      if(key==null || !String.Equals(Convert.ToString(key.GetValue("InstallLocation","")),target,StringComparison.OrdinalIgnoreCase))return;
      key.SetValue("DisplayVersion","0.97.0");key.SetValue("DisplayIcon",Path.Combine(target,"TecMon Companion.exe"));
    }
    foreach(var file in new[]{Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"TecMon Companion.lnk"),Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"TecMon","TecMon Companion.lnk")})
      if(File.Exists(file))Shortcut(file,Path.Combine(target,"TecMon Companion.exe"));
  }
  public static void Shortcut(string file, string target) {
    Type type = Type.GetTypeFromProgID("WScript.Shell"); dynamic shell = Activator.CreateInstance(type);
    dynamic link = shell.CreateShortcut(file); link.TargetPath = target; link.WorkingDirectory = Path.GetDirectoryName(target); link.IconLocation = target + ",0"; link.Save();
  }
  public static void Register(string target) {
    var app = Path.Combine(target, "TecMon Companion.exe");
    Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "TecMon Companion.lnk"), app);
    var programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "TecMon"); Directory.CreateDirectory(programs);
    Shortcut(Path.Combine(programs, "TecMon Companion.lnk"), app);
    using(var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\TecMonCompanion")) {
      key.SetValue("DisplayName", "TecMon Companion"); key.SetValue("DisplayVersion", "0.97.0"); key.SetValue("Publisher", "TecMon");
      key.SetValue("InstallLocation", target); key.SetValue("DisplayIcon", app); key.SetValue("UninstallString", Q(app) + " --uninstall"); key.SetValue("NoModify", 1); key.SetValue("NoRepair", 1);
    }
  }
  public static bool Probe(string expectedId) {
    // Windows may take longer than one second to report connection refusal. Check
    // the socket first, and never send local health checks through a system proxy.
    using(var socket=new System.Net.Sockets.TcpClient()) {
      var pending=socket.BeginConnect("127.0.0.1",31977,null,null);
      try { if(!pending.AsyncWaitHandle.WaitOne(500)) return false; socket.EndConnect(pending); }
      catch(System.Net.Sockets.SocketException) { return false; }
      finally { pending.AsyncWaitHandle.Close(); }
    }
    var request=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:31977/api/health"); request.Timeout=3000; request.Proxy=null;
    try { using(var response=request.GetResponse()) using(var stream=response.GetResponseStream()) using(var reader=new StreamReader(stream)) {
      var health=Json.Deserialize<Dictionary<string,object>>(reader.ReadToEnd());
      if(Convert.ToString(health["app"])!="tecmon-companion" || Convert.ToString(health["instanceId"])!=expectedId) throw new Exception("Eine andere TecMon-Version läuft bereits. Bitte diese zuerst über 'Companion beenden' schließen."); return true;
    } } catch(System.Net.WebException error) { if(error.Status==System.Net.WebExceptionStatus.ConnectFailure) return false; throw new Exception("Eine andere Anwendung oder ältere TecMon-Version verwendet Port 31977. Bitte die bisherige Companion-Version zuerst beenden."); }
  }
  public static void EnsureRuntime(string target) {
    if(File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),"vcruntime140_1.dll"))) return;
    var installer=Path.Combine(target,"tools","vc_redist.x64.exe");
    var info=new ProcessStartInfo(installer,"/install /norestart") { UseShellExecute=true,Verb="runas" };
    using(var child=Process.Start(info)) { child.WaitForExit(); if(child.ExitCode!=0 && child.ExitCode!=3010 && child.ExitCode!=1638) throw new Exception("Microsoft Visual C++ Runtime wurde nicht eingerichtet. Setup nach der Korrektur erneut starten."); }
  }
  /** Höchstens so lange auf den gestarteten Dienst warten (Virenscanner nach Update/Windows-Start). */
  public const int StartWaitSeconds=300;
  /** Letzte Protokollzeilen für die Fehlermeldung, damit die Ursache ohne Dateisuche sichtbar ist. */
  static string LogTail(string log) {
    try {
      var lines=File.ReadAllLines(log).Where(l=>l.Trim().Length>0).ToArray();
      var tail=lines.Skip(Math.Max(0,lines.Length-4)).Select(l=>l.Length>160?l.Substring(0,160)+" …":l).ToArray();
      return tail.Length==0?"":"Letzte Meldungen:\n"+String.Join("\n",tail)+"\n\n";
    } catch { return ""; }
  }
  public static void Launch(Action<string> progress = null) {
    if(progress!=null)progress("Lokale Verbindung prüfen …");
    var logDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TecMon", "Logs"); Directory.CreateDirectory(logDir);
    var configFile=Path.Combine(Root,"installation.json");
    if(!File.Exists(configFile)) throw new Exception("Bitte zuerst die Einrichtung im TecMon-Setup abschließen.");
    var config=Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(configFile));
    var expectedId=Convert.ToString(config["installationId"]);
    // Nur ein Starter gleichzeitig startet den Dienst (Updater-Neustart, Autostart und Doppelklick
    // liefen sonst parallel: der zweite node.exe endete mit EADDRINUSE, Nutzermeldung 05.12.2026).
    using(var gate=new Mutex(false,"Local\\TecMonLaunch-"+expectedId)) {
    bool held=false;
    try { held=gate.WaitOne(TimeSpan.FromSeconds(StartWaitSeconds+30)); } catch(AbandonedMutexException) { held=true; }
    try {
    if(!Probe(expectedId)) {
      if(progress!=null)progress("Companion-Dienst starten …");
      var info = Info(Path.Combine(Root,"runtime","node.exe"), Path.Combine(Root,"server.mjs"));
      info.RedirectStandardOutput = true; info.RedirectStandardError = true;
      var child = Process.Start(info);
      var log = Path.Combine(logDir,"companion.log");
      child.OutputDataReceived += (s,e) => { if(e.Data != null) try { File.AppendAllText(log,e.Data + Environment.NewLine); } catch {} };
      child.ErrorDataReceived += (s,e) => { if(e.Data != null) try { File.AppendAllText(log,e.Data + Environment.NewLine); } catch {} };
      child.BeginOutputReadLine(); child.BeginErrorReadLine();
      // Nach Windows-Start oder einem Update prüft der Virenscanner jede Programmdatei beim ersten
      // Laden; der Dienst brauchte dann über zwei Minuten (Nutzermeldung 05.12.2026), früher gab der
      // Starter nach rund 45 s auf, obwohl der Dienst danach normal lief. Solange der Prozess lebt,
      // bis StartWaitSeconds warten und die vergangene Zeit zeigen.
      bool ready = false; var clock=Stopwatch.StartNew(); long shown=0;
      while(clock.Elapsed.TotalSeconds<StartWaitSeconds) {
        if(child.HasExited) {
          // Ein bereits startender Dienst (etwa vom Updater) kann den Port inzwischen belegen; dann
          // endet unser zweiter Prozess sofort. Kurz prüfen, ob der richtige Dienst antwortet.
          for(int retry=0;retry<40 && !ready;retry++) { if(Probe(expectedId)) ready=true; else Thread.Sleep(250); }
          if(ready) break;
          throw new Exception("Companion konnte nicht starten (Code " + child.ExitCode + "). " + LogTail(log) + "Protokoll: " + log);
        }
        if(Probe(expectedId)) { ready=true; break; }
        long seconds=(long)clock.Elapsed.TotalSeconds;
        if(progress!=null && seconds>=15 && seconds-shown>=5) { shown=seconds; progress("Dienst startet noch … " + seconds + " s (nach Update/Windows-Start länger)"); }
        Thread.Sleep(250);
      }
      if(!ready) throw new Exception("Start dauert zu lange (" + StartWaitSeconds/60 + " Minuten). Der Dienst läuft eventuell noch; TecMon gleich erneut öffnen. Protokoll: " + log);
    }
    } finally { if(held) gate.ReleaseMutex(); }
    }
    if(progress!=null)progress("Studio öffnen · Tools starten erst bei Bedarf");

  }
  /* „Mit Windows starten“: nur der eigene Eintrag im Benutzer-Autostart (HKCU\…\Run), keine Aufgabenplanung, keine Adminrechte. */
  const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run",RunName="TecMon Companion";
  static string AutostartCommand(){return Q(Path.Combine(Root,"TecMon Companion.exe"));}
  public static bool AutostartOn(){using(var key=Registry.CurrentUser.OpenSubKey(RunKey))return key!=null&&Convert.ToString(key.GetValue(RunName,""))==AutostartCommand();}
  public static void SetAutostart(bool on){
    if(on&&!File.Exists(Path.Combine(Root,"TecMon Companion.exe")))return;
    using(var key=Registry.CurrentUser.CreateSubKey(RunKey)){if(on)key.SetValue(RunName,AutostartCommand());else if(key.GetValue(RunName)!=null)key.DeleteValue(RunName,false);}
  }
  const string UninstallToken="tecmon-uninstall.pending";
  public static bool Inside(string path,string root) {
    if(String.IsNullOrEmpty(path)||!Path.IsPathRooted(path)||String.IsNullOrEmpty(root)) return false;
    var full=Path.GetFullPath(path).TrimEnd('\\'); var top=Path.GetFullPath(root).TrimEnd('\\');
    if(Below(full,top)) return true;
    // Junctions und symbolische Links auflösen: C:\Alias\demos kann in Wahrheit im Programmordner liegen (Hinweis CodeRabbit zu #219).
    return Below(FinalPath(full),FinalPath(top));
  }
  static bool Below(string full,string root) {
    return full.Equals(root,StringComparison.OrdinalIgnoreCase)||full.StartsWith(root+"\\",StringComparison.OrdinalIgnoreCase);
  }
  [System.Runtime.InteropServices.DllImport("kernel32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode,SetLastError=true)]
  static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(string name,uint access,uint share,IntPtr security,uint mode,uint flags,IntPtr template);
  [System.Runtime.InteropServices.DllImport("kernel32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode,SetLastError=true)]
  static extern uint GetFinalPathNameByHandleW(Microsoft.Win32.SafeHandles.SafeFileHandle file,StringBuilder path,uint size,uint flags);
  /// Echter Pfad: nächsten vorhandenen Ordner über Windows auflösen (folgt Junctions/Links), den Rest unverändert anhängen.
  /// Ohne Auflösung (kein Windows, keine Rechte) bleibt der Pfad wie er ist.
  public static string FinalPath(string full) {
    var tail=new List<string>(); var current=full;
    while(!String.IsNullOrEmpty(current)&&!Directory.Exists(current)&&!File.Exists(current)) { tail.Insert(0,Path.GetFileName(current)); current=Path.GetDirectoryName(current); }
    if(String.IsNullOrEmpty(current)) return full;
    string resolved=null;
    try {
      using(var handle=CreateFileW(current,0,7,IntPtr.Zero,3,0x02000000,IntPtr.Zero)) {
        if(!handle.IsInvalid) {
          var text=new StringBuilder(1024); uint length=GetFinalPathNameByHandleW(handle,text,(uint)text.Capacity,0);
          if(length>0&&length<text.Capacity) resolved=text.ToString();
        }
      }
    } catch(Exception) { return full; }
    if(resolved==null) return full;
    if(resolved.StartsWith(@"\\?\UNC\",StringComparison.OrdinalIgnoreCase)) resolved=@"\\"+resolved.Substring(8);
    else if(resolved.StartsWith(@"\\?\")) resolved=resolved.Substring(4);
    foreach(var part in tail) resolved=Path.Combine(resolved,part);
    return resolved.TrimEnd('\\');
  }
  public static void Uninstall() {
    if(!File.Exists(Path.Combine(Root,"tecmon-app.marker"))) throw new Exception("Kein gültiger TecMon-Programmordner.");
    // Nutzerordner (Demos, Videos, Daten) im Programmordner nie mitlöschen: dann gar nicht löschen.
    var root=Path.GetFullPath(Root).TrimEnd('\\');
    foreach(var name in new [] { "installation.json","installation.pending.json" }) {
      var file=Path.Combine(root,name);
      // Unlesbare Einstellungen: lieber nichts entfernen, als einen Nutzerordner darin zu übersehen. Nur „gibt es nicht“ zählt als fehlend
      // (File.Exists meldet auch bei fehlenden Rechten false).
      Dictionary<string,object> config=null; string text=null;
      try { text=File.ReadAllText(file); } catch(FileNotFoundException) { continue; } catch(Exception) {}
      if(text!=null) try { config=Json.Deserialize<Dictionary<string,object>>(text); } catch(Exception) {}
      if(config==null) { MessageBox.Show("Die Datei "+name+" lässt sich nicht lesen. TecMon entfernt deshalb nichts.\n\nBitte TecMon beenden und es erneut versuchen.","TecMon entfernen",MessageBoxButtons.OK,MessageBoxIcon.Warning); return; }
      foreach(var key in new [] { "dataDir","demoDir","outputDir","profileDir" }) {
        object value; if(!config.TryGetValue(key,out value)) continue;
        var dir=Convert.ToString(value);
        if(Inside(dir,root)) { MessageBox.Show("Der Ordner\n"+dir+"\nliegt im Programmordner. TecMon entfernt deshalb nichts, damit deine Demos und Videos erhalten bleiben.\n\nBitte den Ordner zuerst verschieben oder den Programmordner von Hand aufräumen.","TecMon entfernen",MessageBoxButtons.OK,MessageBoxIcon.Warning); return; }
      }
    }
    if(MessageBox.Show("TecMon Companion und die mitgelieferten Programmdateien entfernen?\n\nDeine Demos, Videos und Einstellungen bleiben im gewählten Datenordner erhalten. Vorher den Companion beenden.","TecMon entfernen",MessageBoxButtons.YesNo,MessageBoxIcon.Question) != DialogResult.Yes) return;
    // Kennung zuerst schreiben: scheitert das, bleibt die Installation samt Eintrag in „Apps“ für einen neuen Versuch (CodeRabbit zu #219).
    string token=Guid.NewGuid().ToString("N"); File.WriteAllText(Path.Combine(Root,UninstallToken),token);
    Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\TecMonCompanion",false);
    try{SetAutostart(false);}catch(Exception){}
    foreach(var file in new [] { Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"TecMon Companion.lnk"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"TecMon","TecMon Companion.lnk") }) if(File.Exists(file)) File.Delete(file);
    // A helper removes only this marked installation directory after the executable has exited.
    // Eigene Kennung: Setup löscht die Datei, bevor es in denselben Ordner entpackt; dann löscht der Helfer nichts.
    string literal = Root.Replace("'","''");
    string script = "Start-Sleep -Seconds 2; $target='"+literal+"'; $resolved=(Resolve-Path -LiteralPath $target -ErrorAction Stop).Path; $token=Join-Path $target '"+UninstallToken+"'; if ($resolved -eq $target -and (Test-Path -LiteralPath (Join-Path $target 'tecmon-app.marker')) -and (Test-Path -LiteralPath $token) -and ((Get-Content -LiteralPath $token -Raw).Trim() -eq '"+token+"')) { Remove-Item -LiteralPath $target -Recurse -Force }";
    // Arbeitsverzeichnis außerhalb des Zielordners, sonst sperrt Windows ihn und Remove-Item lässt ihn liegen (PC-Test 13.12.2026).
    var helper=Info("powershell.exe","-NoProfile","-EncodedCommand",Convert.ToBase64String(Encoding.Unicode.GetBytes(script)));helper.WorkingDirectory=Path.GetTempPath();
    Process.Start(helper);
  }
  public sealed class LockedFile { public string path { get; set; } public string sha256 { get; set; } }
  public sealed class RenderRequest { public string exe { get; set; } public string cwd { get; set; } public string[] args { get; set; } public LockedFile[] files { get; set; } public int timeout { get; set; } }
  public static int RenderLocked() {
    string input; using(var reader=new StreamReader(Console.OpenStandardInput(),new UTF8Encoding(false),true)) input=reader.ReadToEnd();
    if(input.Length>1048576) throw new Exception("Render request too large");
    var request=Json.Deserialize<RenderRequest>(input);
    if(request==null || request.files==null || request.files.Length>2048 || request.args==null || request.args.Length>1024 || !Path.IsPathRooted(request.exe) || Path.GetFileName(request.exe).ToLowerInvariant()!="ffmpeg.exe" || !Directory.Exists(request.cwd)) throw new Exception("Invalid render request");
    var locks=new List<FileStream>();
    try {
      foreach(var file in request.files) {
        if(!Path.IsPathRooted(file.path) || file.sha256==null || file.sha256.Length!=64) throw new Exception("Invalid render file");
        // Deny writes and replacement throughout FFmpeg's use, including through another hard link.
        var stream=new FileStream(file.path,FileMode.Open,FileAccess.Read,FileShare.Read); locks.Add(stream);
        using(var hash=System.Security.Cryptography.SHA256.Create()) {
          var actual=BitConverter.ToString(hash.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
          if(actual!=file.sha256) throw new Exception("Render file checksum mismatch: "+Path.GetFileName(file.path));
        }
        stream.Position=0;
      }
      var info=new ProcessStartInfo(request.exe,String.Join(" ",request.args.Select(Q))) { UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=request.cwd,RedirectStandardOutput=true,RedirectStandardError=true };
      using(var child=Process.Start(info)) {
        var stdout=child.StandardOutput.ReadToEndAsync(); var stderr=child.StandardError.ReadToEndAsync();
        int timeout=Math.Max(1000,Math.Min(request.timeout,1800000));
        if(!child.WaitForExit(timeout)) { child.Kill(); child.WaitForExit(); throw new Exception("Local render timed out"); }
        Task.WaitAll(stdout,stderr);
        Console.Out.Write(stdout.Result); Console.Error.Write(stderr.Result);
        return child.ExitCode;
      }
    } finally {foreach(var stream in locks) stream.Dispose();}
  }
  [STAThread] public static int Main(string[] args) {
    if(args.Length > 0 && args[0] == "--render-locked") {
      try { return RenderLocked(); } catch(Exception error) {Console.Error.WriteLine(error.Message); return 1;}
    }
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
    try {
      if(args.Length > 0 && args[0] == "--private") { Private(args[1]); return 0; }
      if(args.Length > 0 && args[0] == "--extract-test") { Extract(args[1]); return 0; }
      if(args.Length > 0 && args[0] == "--prepare-update-test") { PrepareUpdate(args[1]); return 0; }
      if(args.Length > 0 && args[0] == "--apply-update") {
        try {ApplyUpdate(args[1],args.Length>2 ? args[2] : "");return 0;}
        catch(Exception error) {WriteUpdateResult(args[1],"error",error.Message);if(args.Length>2)RelaunchAfterFailedUpdate(args[1]);throw;}
      }
      if(args.Length > 0 && args[0] == "--apply-update-cli") {
        try {ApplyUpdate(args[1],"",false);return 0;} catch(Exception error) {WriteUpdateResult(args[1],"error",error.Message);Console.Error.WriteLine(error.Message);return 1;}
      }
      if(args.Length>2 && args[0]=="--figure-design-preview"){FigurePaintStudio.DesignPreview(args[1],args[2]);return 0;}
      if(args.Length>2 && args[0]=="--figure-pack-preview"){FigurePaintStudio.PackPreview(args[1],args[2]);return 0;}
      if(args.Length>1 && args[0]=="--figure-eye-preview"){FigurePaintStudio.ExportEyePacks(args[1]);return 0;}
      if(args.Length>1 && args[0]=="--figure-paint-selftest"){FigurePaintStudio.SelfTest(args[1]);return 0;}
      if(args.Length>1 && args[0]=="--desktop-export-sheet"){DesktopPet.ExportSheet(args[1]);return 0;}
      /* Echtzeit-3D-Figur prüfen: einige Winkel und Gesichter als PNG und die Zeit je Bild. */
      if(args.Length>1 && args[0]=="--desktop-preview-model") {using(var pet=new DesktopPet(true)){if(!pet.LoadFigureNow())throw new Exception("3D-Modell fehlt");int n=0;foreach(var spec in new[]{"0,-1","32.5,-1","90,-1","150,-1","180,-1","0,73","0,74","0,85","20,82"}){var parts=spec.Split(',');using(var frame=pet.Preview(double.Parse(parts[0],System.Globalization.CultureInfo.InvariantCulture),int.Parse(parts[1])))frame.Save(Path.Combine(args[1],"model-"+(n++)+".png"),System.Drawing.Imaging.ImageFormat.Png);}
        var watch=Stopwatch.StartNew();for(int i=0;i<120;i++)using(var frame=pet.Preview(i*3.1,-1)){}string timing="3D-Figur: "+(watch.Elapsed.TotalMilliseconds/120).ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+" ms je Bild, "+Environment.ProcessorCount+" Kerne";File.WriteAllText(Path.Combine(args[1],"timing.txt"),timing);Console.WriteLine(timing);}return 0;}
      if(args.Length>1 && args[0]=="--desktop-preview-3d") {using(var pet=new DesktopPet(true)){if(!pet.HasModel)throw new Exception("3D-Figur fehlt");int n=0;foreach(var spec in new[]{"0,-1","32.5,-1","90,-1","150,-1","180,-1","0,72","0,73","0,74","0,75","0,77","0,78","0,79","0,85","0,88","0,89"}){var parts=spec.Split(',');using(var frame=pet.Preview(double.Parse(parts[0]),int.Parse(parts[1])))frame.Save(Path.Combine(args[1],"pet-"+(n++)+".png"),System.Drawing.Imaging.ImageFormat.Png);}}using(var bubble=new TipBubble())using(var image=bubble.Preview("Kauf-Check","Volle Ausrüstung möglich: Rifle, Kevlar + Helm und zwei Granaten."))image.Save(Path.Combine(args[1],"bubble.png"),System.Drawing.Imaging.ImageFormat.Png);using(var pet=new DesktopPet(true))using(var menu=pet.BuildQuick(Point.Empty)){menu.Fit();using(var shot=new Bitmap(menu.Width,menu.Height)){menu.DrawToBitmap(shot,new Rectangle(0,0,menu.Width,menu.Height));shot.Save(Path.Combine(args[1],"menu.png"),System.Drawing.Imaging.ImageFormat.Png);}}using(var panel=new DesktopPanel()){panel.ClientSize=new Size(520,640);using(var shot=new Bitmap(panel.Width,panel.Height)){panel.DrawToBitmap(shot,new Rectangle(0,0,panel.Width,panel.Height));shot.Save(Path.Combine(args[1],"panel.png"),System.Drawing.Imaging.ImageFormat.Png);}}return 0;}
      if(args.Length>1 && args[0]=="--quick-preview") {using(var pet=new DesktopPet(true))using(var menu=pet.BuildQuick(Point.Empty)){menu.Status="● Mit TecMon verbunden";menu.Fit();using(var shot=new Bitmap(menu.Width,menu.Height)){menu.DrawToBitmap(shot,new Rectangle(0,0,menu.Width,menu.Height));shot.Save(args[1],System.Drawing.Imaging.ImageFormat.Png);}}return 0;}
      if(args.Length>1 && args[0]=="--desktop-preview") {using(var pet=new DesktopPet(true))using(var frame=pet.Frame())frame.Save(args[1],System.Drawing.Imaging.ImageFormat.Png);return 0;}
      if(args.Length>0 && args[0]=="--desktop-self-test") {var result=DesktopPet.Fit(new Point(5000,-5000),new Rectangle(-1920,0,1920,1080),new Size(144,164));if(result.X!=-144||result.Y!=0)throw new Exception("Desktop bounds failed");return 0;}
      if(args.Length > 1 && args[0] == "--setup-preview") {using(var form=new SetupWindow(args.Length>2?args[2]:"de"))form.Preview(args[1]);return 0;}
      if(args.Length > 1 && args[0] == "--splash-preview") {using(var form=new SplashWindow(true)) using(var bitmap=new Bitmap(form.ClientSize.Width,form.ClientSize.Height)) {using(var graphics=Graphics.FromImage(bitmap))graphics.Clear(form.BackColor);foreach(Control control in form.Controls)control.DrawToBitmap(bitmap,control.Bounds);bitmap.Save(args[1],System.Drawing.Imaging.ImageFormat.Png);}return 0;}
      if(args.Length > 0 && args[0] == "--apply-update-test") { ApplyUpdate(args[1],"",false); return 0; }
      if(args.Length > 0 && args[0] == "--self-test") {
        if(Q("a b") != "\"a b\"") throw new Exception("Argument quoting failed");
        Console.WriteLine("TecMon native launcher OK"); return 0;
      }
      if(args.Length > 0 && args[0].StartsWith("--pick-")) {
        string selected = null;
        if(args[0] == "--pick-folder") { using(var dialog = new FolderBrowserDialog { Description = "TecMon · Ordner auf beliebigem Laufwerk wählen", ShowNewFolderButton = true }) if(dialog.ShowDialog() == DialogResult.OK) selected=dialog.SelectedPath; }
        else using(var dialog = new OpenFileDialog { Title="TecMon · Datei auf beliebigem Laufwerk wählen", Filter=args[0] == "--pick-demo" ? "CS2-Demos (*.dem)|*.dem" : "Programme (*.exe)|*.exe", CheckFileExists=true, RestoreDirectory=true }) if(dialog.ShowDialog() == DialogResult.OK) selected=dialog.FileName;
        Console.WriteLine(Json.Serialize(new { path=selected })); return 0;
      }
      if(args.Length > 0 && args[0] == "--uninstall") { Uninstall(); return 0; }
      if(Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("TecMonUpdate")) {
        string target=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"Programs\TecMon Companion");
        using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\TecMonCompanion")) if(key!=null) target=Convert.ToString(key.GetValue("InstallLocation",target));
        if(!File.Exists(Path.Combine(target,"installation.json"))) using(var dialog=new FolderBrowserDialog { Description="Bestehenden TecMon-Programmordner wählen",SelectedPath=target }) {if(dialog.ShowDialog()!=DialogResult.OK)return 0;target=dialog.SelectedPath;}
        if(MessageBox.Show("TecMon Companion auf 0.97.0 aktualisieren?\n\nVorher den Companion schließen. Nur Programmdateien werden ersetzt. Tools, Demos, Videos und Einstellungen bleiben erhalten.","TecMon Update",MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes) ApplyUpdate(target,"");
        return 0;
      }
      if(Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("TecMonPayload")) { Application.Run(new SetupWindow()); return 0; }
      Application.Run(new SplashWindow()); return 0;
    } catch(Exception error) { MessageBox.Show(error.Message,"TecMon",MessageBoxButtons.OK,MessageBoxIcon.Error); return 1; }
  }
}

class SplashBar : Control {
  readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();int offset=180;
  public SplashBar() {DoubleBuffered=true;BackColor=Color.FromArgb(31,24,48);AccessibleName="Companion wird geladen";AccessibleRole=AccessibleRole.ProgressBar;timer.Interval=30;timer.Tick+=(s,e)=>{offset=(offset+5)%Math.Max(1,Width+120);Invalidate();};timer.Start();}
  protected override void OnPaint(PaintEventArgs e) {base.OnPaint(e);using(var brush=new SolidBrush(TecMon.Gold))e.Graphics.FillRectangle(brush,offset-120,0,120,Height);}
  protected override void Dispose(bool disposing) {if(disposing)timer.Dispose();base.Dispose(disposing);}
}
class SplashWindow : Form {
  readonly Label status=new Label();readonly bool preview;
  public SplashWindow(bool previewOnly=false) {
    preview=previewOnly;Text="TecMon Companion · Start";ClientSize=new Size(620,430);FormBorderStyle=FormBorderStyle.FixedDialog;ControlBox=false;ShowInTaskbar=true;StartPosition=FormStartPosition.CenterScreen;BackColor=TecMon.Background;ForeColor=Color.White;AutoScaleMode=AutoScaleMode.Dpi;
    Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    var picture=new PictureBox {Left=180,Top=24,Width=260,Height=260,SizeMode=PictureBoxSizeMode.Zoom,BackColor=Color.Transparent};
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonLogo")) if(stream!=null)using(var image=Image.FromStream(stream))picture.Image=new Bitmap(image);
    Controls.Add(picture);
    Controls.Add(new Label {Text="TECMON COMPANION",Left=30,Top=290,Width=560,Height=38,TextAlign=ContentAlignment.MiddleCenter,ForeColor=TecMon.Gold,Font=new Font("Segoe UI",20,FontStyle.Bold)});
    status.SetBounds(30,337,560,26);status.Text="Lokales Studio wird gestartet …";status.TextAlign=ContentAlignment.MiddleCenter;status.ForeColor=TecMon.Violet;status.Font=new Font("Segoe UI",10);Controls.Add(status);
    Controls.Add(new SplashBar {Left=70,Top=383,Width=480,Height=6});
    Shown+=async(s,e)=>{
      if(preview)return;
      try {await Task.Run(()=>TecMon.Launch(message=>{if(!IsDisposed)BeginInvoke(new Action(()=>status.Text=message));}));Hide();using(var pet=new DesktopPet())await ShowUntilClosed(pet);}
      catch(Exception error) {TecMon.WriteUpdateResult(TecMon.Root,"start-error",error.Message);MessageBox.Show(this,error.Message,"TecMon Start",MessageBoxButtons.OK,MessageBoxIcon.Error);}
      finally {Close();}
    };
    FormClosed+=(s,e)=>{if(picture.Image!=null)picture.Image.Dispose();};
  }
  // Hide ends ShowDialog's modal loop. The desktop pet must survive hiding for the studio.
  public static Task ShowUntilClosed(Form window){
    var closed=new TaskCompletionSource<bool>();
    window.FormClosed+=(s,e)=>closed.TrySetResult(true);
    window.Show();return closed.Task;
  }
}

/* Auswahlkarte im TecMon-Stil für den Setup-Assistenten: abgeschnittene Ecken, lila Rahmen, Gold für die aktive Wahl und den Fokus. */
class ChoiceCard : Control {
  public string Title="",Detail="",Badge="";public bool Radio;bool on,hot;
  public event EventHandler CheckedChanged;
  static readonly Color Muted=Color.FromArgb(178,170,198),Fill=Color.FromArgb(23,18,31);
  readonly Font titleFont=new Font("Segoe UI",11.5f,FontStyle.Bold),detailFont=new Font("Segoe UI",9.5f),badgeFont=new Font("Segoe UI",7.5f,FontStyle.Bold);
  public ChoiceCard(){
    SetStyle(ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.UserPaint|ControlStyles.ResizeRedraw|ControlStyles.Selectable,true);
    TabStop=true;Cursor=Cursors.Hand;BackColor=TecMon.Background;ForeColor=Color.White;AccessibleRole=AccessibleRole.CheckButton;
  }
  public bool Checked{get{return on;}set{if(on==value)return;on=value;AccessibleDescription=(on?UiText.T("Ausgewählt.")+" ":"")+Detail;Invalidate();if(CheckedChanged!=null)CheckedChanged(this,EventArgs.Empty);}}
  public void Pick(){
    if(Radio){if(on)return;if(Parent!=null)foreach(Control c in Parent.Controls){var other=c as ChoiceCard;if(other!=null&&other!=this&&other.Radio)other.Checked=false;}Checked=true;}
    else Checked=!on;
  }
  protected override void OnClick(EventArgs e){base.OnClick(e);Focus();Pick();}
  protected override void OnKeyDown(KeyEventArgs e){base.OnKeyDown(e);if(e.KeyCode==Keys.Space||e.KeyCode==Keys.Enter){Pick();e.Handled=true;}}
  protected override void OnMouseEnter(EventArgs e){base.OnMouseEnter(e);hot=true;Invalidate();}
  protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hot=false;Invalidate();}
  protected override void OnGotFocus(EventArgs e){base.OnGotFocus(e);Invalidate();}
  protected override void OnLostFocus(EventArgs e){base.OnLostFocus(e);Invalidate();}
  protected override void OnTextChanged(EventArgs e){base.OnTextChanged(e);Invalidate();}
  internal static System.Drawing.Drawing2D.GraphicsPath Cut(RectangleF r,float c){var p=new System.Drawing.Drawing2D.GraphicsPath();p.AddPolygon(new[]{new PointF(r.Left+c,r.Top),new PointF(r.Right,r.Top),new PointF(r.Right,r.Bottom-c),new PointF(r.Right-c,r.Bottom),new PointF(r.Left,r.Bottom),new PointF(r.Left,r.Top+c)});return p;}
  protected override void OnPaint(PaintEventArgs e){
    var g=e.Graphics;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.Clear(BackColor);
    var box=new RectangleF(1,1,Width-3,Height-3);
    using(var path=Cut(box,12)){
      using(var fill=new SolidBrush(on?Color.FromArgb(44,34,62):hot?Color.FromArgb(32,26,44):Fill))g.FillPath(fill,path);
      using(var pen=new Pen(on||Focused?TecMon.Gold:Color.FromArgb(hot?200:110,TecMon.Violet),on?2f:1.2f))g.DrawPath(pen,path);
    }
    /* Auswahlzeichen: Raute für eine Wahl aus mehreren, Kästchen für Mehrfachauswahl. */
    float mx=18,my=20;
    if(Radio){var diamond=new[]{new PointF(mx+8,my),new PointF(mx+16,my+8),new PointF(mx+8,my+16),new PointF(mx,my+8)};
      using(var pen=new Pen(on?TecMon.Gold:TecMon.Violet,1.6f))g.DrawPolygon(pen,diamond);
      if(on){var inner=new[]{new PointF(mx+8,my+4),new PointF(mx+12,my+8),new PointF(mx+8,my+12),new PointF(mx+4,my+8)};using(var fill=new SolidBrush(TecMon.Gold))g.FillPolygon(fill,inner);}}
    else{using(var pen=new Pen(on?TecMon.Gold:TecMon.Violet,1.6f))g.DrawRectangle(pen,mx,my,16,16);
      if(on)using(var pen=new Pen(TecMon.Gold,2.4f))g.DrawLines(pen,new[]{new PointF(mx+3.5f,my+8.5f),new PointF(mx+7,my+12),new PointF(mx+13,my+4.5f)});}
    int left=48,right=Width-18;
    if(Badge!=""){var size=TextRenderer.MeasureText(Badge,badgeFont);var badge=new Rectangle(right-size.Width-8,14,size.Width+8,20);
      using(var fill=new SolidBrush(Color.FromArgb(40,TecMon.Gold)))g.FillRectangle(fill,badge);
      TextRenderer.DrawText(g,Badge,badgeFont,badge,TecMon.Gold,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPrefix);right=badge.Left-8;}
    TextRenderer.DrawText(g,Title,titleFont,new Rectangle(left,14,right-left,26),on?TecMon.Gold:Color.White,TextFormatFlags.EndEllipsis|TextFormatFlags.NoPrefix|TextFormatFlags.VerticalCenter);
    TextRenderer.DrawText(g,Detail,detailFont,new Rectangle(left,42,Width-left-18,Height-50),Muted,TextFormatFlags.WordBreak|TextFormatFlags.NoPrefix);
  }
  protected override void Dispose(bool disposing){if(disposing){titleFont.Dispose();detailFont.Dispose();badgeFont.Dispose();}base.Dispose(disposing);}
}

/*
 * Setup-Assistent (Nutzerwunsch 25.11.2026): wenige einfache Fragen statt einer Seite voller Pfade.
 * 1. Spiele, 2. mit Video-Aufnahme (HLAE und FFmpeg) oder nur Stats und Tipps; ohne CS2 Clip-Puffer (nur FFmpeg) ja/nein,
 * 3. Ansicht Einfach/Erweitert, 4. Chat-Übersetzer schnell (Bergamot) oder zusätzlich ausgewogen (Hy-MT3) bzw. genau
 * (Gemma), freiwilliger Download nach dem Start (Nutzerentscheid 12.12.2026), 5. Speicherort und Lizenzen (Ordner erst
 * nach „Ordner ändern“), 6. Einrichtung. Jedes Paket ist damit abwählbar (Prüfung 15.12.2026). Die Antworten gehen als
 * `games`, `videoTools`, `ui` und `gemma` an install-backend.mjs (managed-installation.mjs).
 */
class SetupWindow : Form {
  TextBox app = new TextBox(), data = new TextBox(), demo = new TextBox(), game = new TextBox(), log = new TextBox();
  CheckBox accept = new CheckBox(); Button install = new Button(), back = new Button(); ProgressBar progress = new ProgressBar(); bool busy=false, complete=false;
  readonly List<Panel> pages=new List<Panel>();int page;
  readonly Label step=new Label(),heading=new Label(),lead=new Label(),summary=new Label(),cs2Hint=new Label();
  readonly ChoiceCard cs2=new ChoiceCard(),dota=new ChoiceCard(),fortnite=new ChoiceCard(),others=new ChoiceCard(),full=new ChoiceCard(),slim=new ChoiceCard(),simple=new ChoiceCard(),expert=new ChoiceCard(),quick=new ChoiceCard(),balanced=new ChoiceCard(),exact=new ChoiceCard(),perfAuto=new ChoiceCard(),perfEco=new ChoiceCard(),perfHigh=new ChoiceCard(),streamSafe=new ChoiceCard();
  readonly Panel folders=new Panel();LinkLabel changeFolders,licenses;
  readonly List<Label> rowLabels=new List<Label>();readonly List<Button> browseButtons=new List<Button>();
  static readonly Color Muted=Color.FromArgb(178,170,198);
  const int PageLanguage=0,PageGames=1,PagePurpose=2,PageView=3,PageTranslate=4,PagePerformance=5,PageFinish=6,PageInstall=7;
  /* Sprachwahl als erster Schritt (Nutzerwunsch 13.12.2026). Namen und Zeile immer in der eigenen Sprache, damit man
     zurückfindet. Reihenfolge wie UI_LANGUAGES; die Wahl geht als „language“ an install-backend.mjs (desktop.json). */
  static readonly string[][] Languages={
    new[]{"de","Deutsch","Einrichtung und Companion auf Deutsch"},new[]{"en","English","Setup and Companion in English"},
    new[]{"es","Español","Instalación y Companion en español"},new[]{"fr","Français","Installation et Companion en français"},
    new[]{"pt","Português","Instalação e Companion em português"},new[]{"pl","Polski","Instalacja i Companion po polsku"},
    new[]{"tr","Türkçe","Kurulum ve Companion Türkçe"},new[]{"ru","Русский","Установка и Companion на русском"}};
  readonly ChoiceCard[] languageCards=new ChoiceCard[8];string language="de";
  static string T(string text){return UiText.T(text);}
  static string F(string text,params object[] values){return string.Format(T(text),values);}
  public SetupWindow():this(null){}
  public SetupWindow(string preset) {
    Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    Size=new Size(850,640); MinimumSize=new Size(850,640); StartPosition=FormStartPosition.CenterScreen; BackColor=TecMon.Background; ForeColor=Color.White; Font=new Font("Segoe UI",10); AutoScaleMode=AutoScaleMode.Dpi;
    Controls.Add(new Label { Text="TECMON  /  COMPANION SETUP", Left=32, Top=20, Width=560, Height=38, ForeColor=TecMon.Gold, Font=new Font("Segoe UI",20,FontStyle.Bold) });
    step.SetBounds(600,30,176,24);step.TextAlign=ContentAlignment.MiddleRight;step.ForeColor=TecMon.Violet;step.Font=new Font("Segoe UI",9,FontStyle.Bold);Controls.Add(step);
    heading.SetBounds(34,70,740,34);heading.Font=new Font("Segoe UI",15,FontStyle.Bold);Controls.Add(heading);
    lead.SetBounds(34,106,740,44);lead.ForeColor=Muted;Controls.Add(lead);
    app.Text=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","TecMon Companion");
    data.Text=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TecMon","Data");
    game.Text=TecMon.DetectGame();
    /* Seite 1: Sprache (zwei Spalten) */
    var languagePage=Page();
    for(int i=0;i<Languages.Length;i++){
      var card=new ChoiceCard();languageCards[i]=card;string code=Languages[i][0];
      card.Title=Languages[i][1];card.Detail=Languages[i][2];card.Radio=true;card.AccessibleName=Languages[i][1];card.AccessibleDescription=Languages[i][2];
      card.SetBounds(i%2==0?0:375,(i/2)*88,365,80);languagePage.Controls.Add(card);
      card.CheckedChanged+=(s,e)=>{if(((ChoiceCard)s).Checked)SetLanguage(code);};
    }
    /* Seite 2: Spiele */
    var games=Page();
    Card(games,cs2,false,0,96);cs2.Checked=true;
    Card(games,dota,false,106,80);
    /* Fortnite-Paket seit 0.72.0 (Nutzerwunsch 15.12.2026): nur eigene Replays, kein Zugriff aufs Spiel. */
    Card(games,fortnite,false,196,80);
    /* Wardogs-Paket entfällt seit 0.71.4; „Andere Spiele“ braucht kein Paket (Chat-Übersetzer und Clip-Puffer gelten für alle Spiele). */
    Card(games,others,false,286,80);
    cs2.CheckedChanged+=(s,e)=>{PurposeCards();UpdateTexts();};
    /* Seite 3: Video-Aufnahme ja oder nein */
    var purpose=Page();
    Card(purpose,full,true,0,128);full.Checked=true;
    Card(purpose,slim,true,138,110);
    /* Seite 4: Ansicht */
    var view=Page();
    Card(view,simple,true,0,110);simple.Checked=true;
    Card(view,expert,true,120,100);
    /* Seite 5: Chat-Übersetzer. Gemma wird nicht vom Installer geladen, sondern danach im Hintergrund (EXE bleibt klein). */
    var translate=Page();
    /* Seit 0.72.1 auch „Ausgewogen“ (Hy-MT3, rund 1,3 GB), damit jedes Übersetzer-Paket im Setup wählbar ist. */
    Card(translate,quick,true,0,80);quick.Checked=true;
    Card(translate,balanced,true,88,112);
    Card(translate,exact,true,208,152);
    /* Seite 6: Leistung und Stream (Nutzerwunsch 17.12.2026: „damit man gleich unnötige Sachen vermeidet“). Nur vormerken,
       der Companion stellt beim ersten Start um; „Automatisch“ liest dafür Prozessor, Arbeitsspeicher und Grafikkarte. */
    var performance=Page();
    Card(performance,perfAuto,true,0,84);perfAuto.Checked=true;
    Card(performance,perfEco,true,92,84);
    Card(performance,perfHigh,true,184,72);
    Card(performance,streamSafe,false,264,96);
    /* Seite 7: Zusammenfassung, Speicherort, Lizenzen */
    var finish=Page();
    summary.SetBounds(0,0,740,96);summary.ForeColor=Color.White;finish.Controls.Add(summary);
    cs2Hint.SetBounds(0,80,740,38);cs2Hint.ForeColor=TecMon.Gold;finish.Controls.Add(cs2Hint);
    changeFolders=new LinkLabel { Left=0,Top=136,Width=300,Height=24,LinkColor=TecMon.Violet,ActiveLinkColor=TecMon.Gold };
    changeFolders.LinkClicked+=(s,e)=>{folders.Visible=!folders.Visible;FolderLink();PlaceConsent();};finish.Controls.Add(changeFolders);
    /* Zeilen enger (36 px) seit der Zeile „Leistung“ in der Zusammenfassung, damit alles über den Knöpfen bleibt. */
    folders.SetBounds(0,164,746,142);folders.Visible=false;finish.Controls.Add(folders);
    Row(folders,app,0,false); Row(folders,data,36,false); Row(folders,demo,72,false); Row(folders,game,108,true);
    game.TextChanged+=(s,e)=>UpdateTexts();
    accept.ForeColor=Color.White;finish.Controls.Add(accept);
    licenses=new LinkLabel { Width=400,Height=24,LinkColor=TecMon.Gold,Name="licenses" }; licenses.LinkClicked+=(s,e)=>ShowLicenses(); finish.Controls.Add(licenses);
    /* Seite 8: Einrichtung */
    var running=Page();
    log.SetBounds(0,0,740,300); log.Multiline=true; log.ReadOnly=true; log.ScrollBars=ScrollBars.Vertical; log.BackColor=Color.FromArgb(21,22,35); log.ForeColor=Color.White; log.BorderStyle=BorderStyle.FixedSingle; running.Controls.Add(log);
    progress.SetBounds(0,316,740,10); running.Controls.Add(progress);
    back.SetBounds(34,541,140,40);back.FlatStyle=FlatStyle.Flat;back.FlatAppearance.BorderColor=TecMon.Violet;back.BackColor=TecMon.Background;back.ForeColor=Color.White;back.Click+=(s,e)=>Go(-1);Controls.Add(back);
    install.SetBounds(560,541,214,40); install.BackColor=TecMon.Gold; install.ForeColor=Color.Black; install.FlatStyle=FlatStyle.Flat; install.FlatAppearance.BorderColor=TecMon.Gold; install.Font=new Font("Segoe UI",10,FontStyle.Bold); install.Click+=async(s,e)=>await Next(); Controls.Add(install);
    AcceptButton=install;
    FormClosing+=(s,e)=> { if(busy) e.Cancel=true; };
    /* Vorauswahl: Sprache von Windows, wenn TecMon sie kennt, sonst Englisch. */
    string wanted=preset;
    if(wanted==null||!UiText.Known(wanted)){wanted=System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;if(!UiText.Known(wanted))wanted="en";}
    for(int i=0;i<Languages.Length;i++)if(Languages[i][0]==wanted)languageCards[i].Pick();
    log.Text=T("Einrichtung startet …");
    ShowPage(PageLanguage);
  }
  /* Katalog der Companion-Seite aus dem Installationspaket (public/i18n/<code>.json), sonst neben der EXE (Vorschau).
     Fehlt er, bleibt das Setup deutsch. Nur feste Sprachkennungen, keine Pfade aus Eingaben. */
  static Dictionary<string,object> LoadCatalog(string code){
    if(!UiText.Known(code)||code=="de")return null;
    try{
      string text=null;
      using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonPayload")){
        if(stream!=null)using(var zip=new ZipArchive(stream,ZipArchiveMode.Read))foreach(var entry in zip.Entries)
          if(entry.FullName.Replace('\\','/')=="public/i18n/"+code+".json"){using(var reader=new StreamReader(entry.Open(),Encoding.UTF8))text=reader.ReadToEnd();break;}
      }
      if(text==null)foreach(var dir in new[]{Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"public","i18n"),Path.Combine(Environment.CurrentDirectory,"public","i18n")}){
        var file=Path.Combine(dir,code+".json");if(File.Exists(file)){text=File.ReadAllText(file,Encoding.UTF8);break;}}
      return text==null?null:TecMon.Json.Deserialize<Dictionary<string,object>>(text);
    }catch(Exception){return null;}
  }
  void SetLanguage(string code){
    var catalog=LoadCatalog(code);language=catalog==null&&code!="de"?"de":code;
    UiText.Use(code,catalog);ApplyTexts();if(pages.Count>PageInstall)ShowPage(page);
  }
  void SetCard(ChoiceCard card,string title,string detail,string badge){card.Title=title;card.Detail=detail;card.Badge=badge;card.AccessibleName=title;card.AccessibleDescription=(card.Checked?T("Ausgewählt.")+" ":"")+detail;card.Invalidate();}
  /* Alle festen Texte des Setups; nach einem Sprachwechsel erneut. Jeder Text braucht einen Eintrag in den Katalogen
     (test/i18n.test.mjs prüft die T(„…“)-Aufrufe dieser Klasse). */
  void ApplyTexts(){
    Text=T("TecMon Companion · Installation");
    SetCard(cs2,"Counter-Strike 2",T("Highlight-Videos aus deinen Matches, Tipps in der Kaufzeit, Chat-Übersetzer und deine Stats auf TecMon.online."),"");
    SetCard(dota,T("Dota 2 · ALPHA"),T("Kurze Tipps in Pausen und nach deinem Tod."),"");
    SetCard(fortnite,T("Fortnite · ALPHA"),T("Findet deine Replays für die Auswertung auf TecMon.online, dazu Karte, Landeplan und Stats."),"");
    SetCard(others,T("Andere Spiele"),T("Chat-Übersetzer und Clip-Puffer für jedes Spiel, ohne eigenes Paket."),"");
    PurposeCards();
    SetCard(simple,T("Einfach"),T("Nur das Wichtigste, mit kurzen Erklärungen. Beim ersten Start zeigt dir TecMon in einem kurzen Rundgang, wo du was findest."),T("EMPFOHLEN"));
    SetCard(expert,T("Erweitert"),T("Alle Optionen einzeln: jede Tipp-Art, Overlays, Configs, Clip-Puffer und mehr. Für alle, die genau wissen, was sie wollen."),"");
    SetCard(quick,T("Schneller Übersetzer"),T("Bergamot übersetzt Chatnachrichten sofort und offline auf deinem PC. Braucht nichts extra."),T("EMPFOHLEN"));
    SetCard(balanced,T("Zusätzlich ausgewogener Übersetzer (Hy-MT3, rund 1,3 GB)"),T("Lädt nach der Installation im Hintergrund das Übersetzungsmodell Hy-MT3 1.8B (Apache 2.0) und llama.cpp und prüft die Prüfsummen. Genauer als der schnelle, braucht weniger Grafikspeicher als Gemma (ab rund 2,5 GB). Später in den Einstellungen ladbar oder löschbar."),"");
    SetCard(exact,T("Zusätzlich genauer Übersetzer (Gemma, rund 5 GB)"),T("Lädt nach der Installation im Hintergrund das KI-Modell Gemma 4 E4B (Google, Apache 2.0) und llama.cpp direkt von den Herstellern und prüft die Prüfsummen. Versteht Slang und Tippfehler besser. Braucht eine eigene Grafikkarte mit mindestens 5 GB Speicher; ohne bleibt TecMon beim schnellen Übersetzer. Ein Abbruch stört die Installation nicht, du kannst Gemma später in den Einstellungen laden oder löschen."),"");
    SetCard(perfAuto,T("Automatisch"),T("TecMon schaut beim ersten Start, wie stark dein PC ist (Prozessor, Arbeitsspeicher, Grafikkarte), und wählt Sparsam, Ausgewogen oder Gaming. Beim Spielen bleibt TecMon sparsam."),T("EMPFOHLEN"));
    SetCard(perfEco,T("Sparsam"),T("Für schwächere PCs und grafisch aufwendige Spiele: einfache Figur, die stillsteht und nicht der Maus folgt, schneller Übersetzer, Chat seltener lesen."),"");
    SetCard(perfHigh,T("Highend"),T("Für starke PCs: alles an, auch beim Spielen, mit dem besten geladenen Übersetzer."),"");
    SetCard(streamSafe,T("Ich streame oder nehme meinen Bildschirm auf"),T("Du siehst TecMon weiter, aber in OBS, Discord und Aufnahmen fehlen Figur, Sprechblasen, Overlays und Übersetzer. Auch TecMons eigene Clips zeigen sie dann nicht."),"");
    var rows=new[]{T("Programmordner"),T("Daten und Videos"),T("Demo-Ordner (optional)"),T("CS2 · cs2.exe")};
    for(int i=0;i<rowLabels.Count&&i<rows.Length;i++)rowLabels[i].Text=rows[i];
    foreach(var b in browseButtons)b.Text=T("Wählen …");
    accept.Text=T("Ich habe die Lizenzhinweise der enthaltenen Programme gelesen und akzeptiere sie");
    licenses.Text=T("Lizenzen und Paketversionen ansehen");back.Text=T("Zurück");
    FolderLink();UpdateTexts();
  }
  /* Paketfrage passend zur Spielauswahl: mit CS2 HLAE und FFmpeg (Demo-Aufnahme), sonst nur FFmpeg (Clip-Puffer). */
  void PurposeCards(){
    if(Cs2()){
      SetCard(full,T("Videos und Stats (Videowerkzeuge nachladen)"),T("HLAE und FFmpeg jetzt herunterladen? Mit dieser Auswahl lädt der Installer beide Videowerkzeuge direkt vom Hersteller und prüft ihre Prüfsummen. Damit kannst du Demos aufnehmen und auswerten."),T("EMPFOHLEN"));
      SetCard(slim,T("Nur Stats und Tipps (reine Auswertung)"),T("Schlanker und schneller installiert: Rundentipps, Stats-Upload und Chat-Übersetzer, aber keine Video-Aufnahme. Die kannst du später in den Einstellungen mit einem Klick nachinstallieren."),"");
      return;
    }
    SetCard(full,T("Clips aufnehmen (FFmpeg nachladen)"),T("FFmpeg jetzt herunterladen? Den Clip-Puffer schaltest du danach selbst unter Spiele › Für alle Spiele ein; dann speichert er auf Strg+Alt+T die letzten Sekunden deines Spiels als Clip mit TecMon-Branding. Der Installer lädt FFmpeg direkt vom Hersteller und prüft die Prüfsumme."),"");
    SetCard(slim,T("Ohne Clip-Puffer"),T("Schlanker: Tipps und Chat-Übersetzer gehen auch ohne. Den Clip-Puffer kannst du später unter Spiele › Spiel-Pakete mit „Highlights & Clips“ nachinstallieren."),"");
  }
  void FolderLink(){if(changeFolders!=null)changeFolders.Text=folders.Visible?T("Speicherorte ausblenden"):T("Speicherorte ändern …");}
  Panel Page(){var panel=new Panel{Left=34,Top=160,Width=746,Height=370,Visible=false,BackColor=TecMon.Background};pages.Add(panel);Controls.Add(panel);return panel;}
  void Card(Panel page,ChoiceCard card,bool radio,int top,int height){card.Radio=radio;card.SetBounds(0,top,740,height);page.Controls.Add(card);}
  /* Seite „Fast fertig“ von oben nach unten: Zusammenfassung, CS2-Hinweis (nur wenn nötig), Speicherorte (aufklappbar), Lizenzen. */
  void PlaceConsent(){
    if(changeFolders==null||licenses==null)return;
    int y=summary.Bottom+4;cs2Hint.Visible=cs2Hint.Text!="";if(cs2Hint.Visible){cs2Hint.Top=y;y=cs2Hint.Bottom+4;}
    changeFolders.Top=y;y+=28;folders.Top=y;y=folders.Visible?folders.Bottom+8:y+4;
    accept.SetBounds(0,y,740,28);licenses.SetBounds(20,y+28,400,24);
  }
  bool Cs2(){return cs2.Checked;}
  /* Freier Platz für Gemma (Download rund 5 GB plus Puffer) auf dem Laufwerk des Datenordners, nur als Hinweis. */
  string GemmaSpace(){
    try{var root=Path.GetPathRoot(Path.GetFullPath(data.Text));var free=new DriveInfo(root).AvailableFreeSpace;
      return free<6L*1024*1024*1024?" · "+F("Achtung: auf {0} sind nur {1} GB frei",root,free/1073741824):"";}
    catch{return "";}
  }
  void UpdateTexts(){
    var chosen=new List<string>();if(cs2.Checked)chosen.Add("CS2");if(dota.Checked)chosen.Add("Dota 2");if(fortnite.Checked)chosen.Add("Fortnite");if(others.Checked)chosen.Add(T("andere Spiele"));
    string video=!Cs2()?(full.Checked?T("mit Clip-Puffer (FFmpeg)"):T("ohne Clip-Puffer, später nachinstallierbar")):full.Checked?T("mit Video-Aufnahme (HLAE und FFmpeg)"):T("nur Stats und Tipps, Video-Aufnahme später nachinstallierbar");
    summary.Text=T("Spiele:")+" "+(chosen.Count>0?String.Join(", ",chosen.ToArray()):T("keine"))+" · "+T("Steam muss installiert sein.")
      +"\n"+T("Paket:")+" "+video+(Cs2()&&full.Checked?" · "+T("rund 250 MB"):"")
      +"\n"+T("Ansicht:")+" "+(simple.Checked?T("Einfach, mit kurzem Rundgang beim ersten Start"):T("Erweitert"))
      +"\n"+T("Chat-Übersetzer:")+" "+(exact.Checked?T("schnell, dazu Gemma (rund 5 GB, lädt nach dem Start)")+GemmaSpace():balanced.Checked?T("schnell, dazu Hy-MT3 (rund 1,3 GB, lädt nach dem Start)"):T("schnell (Bergamot)"))
      +"\n"+T("Leistung:")+" "+(perfEco.Checked?T("Sparsam"):perfHigh.Checked?T("Highend"):T("automatisch nach deinem PC"))+(streamSafe.Checked?" · "+T("im Stream unsichtbar"):"");
    cs2Hint.Text=Cs2()&&String.IsNullOrWhiteSpace(game.Text)?T("CS2 wurde nicht automatisch gefunden. Unter „Speicherorte ändern“ kannst du die cs2.exe selbst wählen oder das später im Companion erledigen."):"";
    PlaceConsent();
  }
  void ShowPage(int index){
    page=index;for(int i=0;i<pages.Count;i++)pages[i].Visible=i==index;UpdateTexts();
    int total=7,number=index==PageInstall?total:Math.Min(index+1,total);
    step.Text=index==PageInstall?T("EINRICHTUNG"):F("SCHRITT {0} VON {1}",number,total);
    switch(index){
      case PageLanguage:heading.Text=T("In welcher Sprache möchtest du TecMon nutzen?");lead.Text=T("Gilt für die Einrichtung und den Companion. Du kannst das später unter Einstellungen ändern.");break;
      case PageGames:heading.Text=T("Welche Spiele spielst du?");lead.Text=T("Wähle alles, wofür TecMon dir helfen soll. Du kannst später jederzeit Spiele hinzufügen oder entfernen.");break;
      case PagePurpose:heading.Text=T("Was soll TecMon für dich machen?");lead.Text=Cs2()?T("Möchtest du Highlight-Videos aus deinen CS2-Matches oder reichen dir Stats und Tipps?"):T("Möchtest du Clips aus deinen Spielen speichern?");break;
      case PageView:heading.Text=T("Wie viel möchtest du sehen?");lead.Text=T("Du kannst das jederzeit unter Einstellungen umstellen.");break;
      case PageTranslate:heading.Text=T("Wie genau soll der Chat-Übersetzer sein?");lead.Text=T("Der schnelle Übersetzer ist immer dabei. Den genauen kannst du jederzeit in den Einstellungen nachladen oder löschen.");break;
      case PagePerformance:heading.Text=T("Wie viel Leistung darf TecMon nutzen?");lead.Text=T("Später unter Einstellungen › Leistung und Stream änderbar, dort auch mit Leistungstest.");break;
      case PageFinish:heading.Text=T("Fast fertig");lead.Text=T("So richtet TecMon sich ein. Speicherorte musst du nur ändern, wenn du etwas Bestimmtes möchtest.");break;
      default:heading.Text=complete?T("Fertig!"):T("TecMon wird eingerichtet …");lead.Text=complete?T("Alles bereit. Beim ersten Start zeigt dir TecMon kurz, wo du was findest."):T("Das dauert je nach Internet ein paar Minuten. Du kannst dieses Fenster offen lassen.");break;
    }
    back.Visible=index!=PageLanguage&&!(index==PageInstall&&(busy||complete));
    install.Text=index==PageFinish?T("Installieren"):index==PageInstall?(complete?T("TecMon starten"):T("Erneut versuchen")):T("Weiter");
    install.Enabled=!(index==PageInstall&&busy);
    Control focus=install;
    if(index==PageLanguage){foreach(var c in languageCards)if(c.Checked)focus=c;}
    else if(index==PageGames)focus=cs2;else if(index==PagePurpose)focus=full.Checked?full:slim;else if(index==PageView)focus=simple.Checked?simple:expert;else if(index==PageTranslate)focus=quick.Checked?quick:balanced.Checked?balanced:exact;else if(index==PagePerformance)focus=perfEco.Checked?perfEco:perfHigh.Checked?perfHigh:perfAuto;
    if(focus.CanFocus)focus.Focus();
  }
  void Go(int direction){
    if(busy)return;int next=page==PageInstall&&direction<0?PageFinish:page+direction;
    if(next<PageLanguage)next=PageLanguage;ShowPage(next);
  }
  async Task Next(){
    if(page==PageGames&&!cs2.Checked&&!dota.Checked&&!fortnite.Checked&&!others.Checked){MessageBox.Show(this,T("Bitte wähle mindestens ein Spiel."),"TecMon Setup",MessageBoxButtons.OK,MessageBoxIcon.Information);return;}
    if(page<PageFinish){Go(1);return;}
    await Install();
  }
  void Row(Panel parent,TextBox box, int y, bool exe) {
    var label=new Label { Left=0,Top=y+5,Width=190,Height=24,ForeColor=Muted };rowLabels.Add(label);parent.Controls.Add(label);
    box.SetBounds(196,y,452,29); box.BackColor=Color.FromArgb(23,24,37); box.ForeColor=Color.White; box.BorderStyle=BorderStyle.FixedSingle; parent.Controls.Add(box);
    var browse=new Button { Left=658,Top=y-1,Width=82,Height=31,FlatStyle=FlatStyle.Flat,BackColor=TecMon.Background,ForeColor=Color.White }; browse.FlatAppearance.BorderColor=TecMon.Violet;browseButtons.Add(browse); browse.Click+=(s,e)=> {
      if(exe) using(var d=new OpenFileDialog { Filter="CS2 (cs2.exe)|cs2.exe",Title=T("CS2 auf beliebigem Laufwerk wählen") }) { if(d.ShowDialog()==DialogResult.OK) box.Text=d.FileName; }
      else using(var d=new FolderBrowserDialog { Description=label.Text+" · "+T("beliebiges Laufwerk"),ShowNewFolderButton=true }) { if(d.ShowDialog()==DialogResult.OK) box.Text=d.SelectedPath; }
    }; parent.Controls.Add(browse);
  }
  void ShowLicenses() {
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonNotices")) using(var reader=new StreamReader(stream)) {
      var window=new Form { Text=T("TecMon · Lizenzhinweise"),Size=new Size(760,620),StartPosition=FormStartPosition.CenterParent };
      window.Controls.Add(new TextBox { Text=reader.ReadToEnd(),Multiline=true,ReadOnly=true,ScrollBars=ScrollBars.Vertical,Dock=DockStyle.Fill }); window.ShowDialog(this);
    }
  }
  /* Vorschau der Seiten als Bilder (--setup-preview <Ordner> [Sprache]), ohne zu installieren. */
  public void Preview(string folder){
    Opacity=0;Show();Application.DoEvents();
    for(int i=0;i<pages.Count;i++){
      if(i==PageFinish)folders.Visible=true;
      ShowPage(i);PlaceConsent();
      Shot(folder,"setup-"+i);
    }
    /* Ohne CS2: Paketfrage zum Clip-Puffer und Zusammenfassung (seit 0.72.1). */
    cs2.Checked=false;dota.Checked=true;
    ShowPage(PagePurpose);PlaceConsent();Shot(folder,"setup-"+PagePurpose+"-ohne-cs2");
    ShowPage(PageFinish);PlaceConsent();Shot(folder,"setup-"+PageFinish+"-ohne-cs2");
  }
  void Shot(string folder,string name){
    using(var shot=new Bitmap(ClientSize.Width,ClientSize.Height)){using(var g=Graphics.FromImage(shot))g.Clear(BackColor);Paint(this,shot,Point.Empty);shot.Save(Path.Combine(folder,name+".png"),System.Drawing.Imaging.ImageFormat.Png);}
  }
  static void Paint(Control parent,Bitmap shot,Point offset){
    for(int k=parent.Controls.Count-1;k>=0;k--){var c=parent.Controls[k];if(!c.Visible||c.Width<1||c.Height<1)continue;var at=new Point(offset.X+c.Left,offset.Y+c.Top);
      using(var part=new Bitmap(c.Width,c.Height)){c.DrawToBitmap(part,new Rectangle(0,0,c.Width,c.Height));using(var g=Graphics.FromImage(shot))g.DrawImage(part,at);}
      if(c.Controls.Count>0)Paint(c,shot,at);}
  }
  async Task Install() {
    // Installierte EXE als eigenen Prozess starten: ShowDialog() endete mit Hide() und das Setup nahm die Figur mit (PC-Test 13.12.2026).
    if(complete) {
      try { string dir=Path.GetFullPath(app.Text).TrimEnd('\\');Process.Start(new ProcessStartInfo(Path.Combine(dir,"TecMon Companion.exe")){WorkingDirectory=dir,UseShellExecute=false}); }
      catch(Exception e) { MessageBox.Show(this,T("TecMon Companion konnte nicht gestartet werden.")+"\n\n"+e.Message+"\n\n"+T("Du kannst es hier erneut versuchen oder TecMon über das Startmenü öffnen."),"TecMon Setup",MessageBoxButtons.OK,MessageBoxIcon.Warning); return; }
      Close();return; }
    if(!accept.Checked) { MessageBox.Show(this,T("Bitte zuerst die Lizenzhinweise lesen und bestätigen."),"TecMon Setup",MessageBoxButtons.OK,MessageBoxIcon.Information); if(page!=PageFinish)ShowPage(PageFinish); return; }
    string target, dataDir;
    try { target=Path.GetFullPath(app.Text).TrimEnd('\\'); dataDir=Path.GetFullPath(data.Text).TrimEnd('\\');
      if(dataDir.Equals(target,StringComparison.OrdinalIgnoreCase) || dataDir.StartsWith(target+"\\",StringComparison.OrdinalIgnoreCase)) throw new Exception(T("Der Datenordner muss außerhalb des Programmordners liegen."));
      var demoDir=demo.Text.Trim(); if(demoDir.Length>0&&Path.IsPathRooted(demoDir)&&TecMon.Inside(demoDir,target)) throw new Exception(T("Der Demo-Ordner muss außerhalb des Programmordners liegen."));
    } catch(Exception e) { MessageBox.Show(this,e.Message,"TecMon Setup"); if(page!=PageFinish)ShowPage(PageFinish); folders.Visible=true; FolderLink(); PlaceConsent(); return; }
    var chosen=new List<string>();if(cs2.Checked)chosen.Add("cs2");if(dota.Checked)chosen.Add("dota2");if(fortnite.Checked)chosen.Add("fortnite");
    var options=TecMon.Json.Serialize(new { dataDir=dataDir,demoDir=demo.Text,cs2Exe=cs2.Checked?game.Text:"",acceptLicenses=true,games=chosen.ToArray(),videoTools=full.Checked,ui=simple.Checked?"simple":"advanced",gemma=exact.Checked?(object)true:balanced.Checked?(object)"balanced":(object)false,language=language,performance=perfEco.Checked?"eco":perfHigh.Checked?"highend":"auto",streamSafe=streamSafe.Checked });
    busy=true; log.Text=T("Einrichtung startet …"); ShowPage(PageInstall); progress.Style=ProgressBarStyle.Marquee;
    bool success=false;
    try {
      await Task.Run(()=> {
        // Meldungen des Dienstes sind deutsch; bekannte Texte übersetzt der Katalog, der Rest bleibt deutsch.
        Action<string> report=message=>BeginInvoke((Action)(()=>log.AppendText(Environment.NewLine+T(message))));
        report("Vorhandene TecMon-Installation prüfen …"); TecMon.PrepareUpdate(target);
        report("Programmdateien entpacken …"); TecMon.Extract(target);
        report("Windows-Laufzeit prüfen …"); TecMon.EnsureRuntime(target);
        var info=TecMon.Info(Path.Combine(target,"runtime","node.exe"),Path.Combine(target,"install-backend.mjs")); info.WorkingDirectory=target;
        info.RedirectStandardInput=true; info.RedirectStandardOutput=true; info.RedirectStandardError=true; info.StandardOutputEncoding=Encoding.UTF8;
        using(var child=Process.Start(info)) {
          child.ErrorDataReceived+=(s,e)=> { /* Raw tool errors never go to the wizard log. */ }; child.BeginErrorReadLine();
          using(var writer=new StreamWriter(child.StandardInput.BaseStream,new UTF8Encoding(false))) writer.Write(options);
          string line; while((line=child.StandardOutput.ReadLine())!=null) {
            var value=TecMon.Json.Deserialize<Dictionary<string,object>>(line);
            if(value.ContainsKey("message")) report(Convert.ToString(value["message"]));
            if(value.ContainsKey("error")) throw new Exception(Convert.ToString(value["error"]));
          }
          child.WaitForExit(); if(child.ExitCode!=0) throw new Exception(T("Einrichtung fehlgeschlagen. Hinweise im Protokoll prüfen und Setup erneut starten."));
        }
        TecMon.Register(target);
      });
      success=true; log.AppendText(Environment.NewLine+T("Fertig. Desktop- und Startmenü-Verknüpfungen wurden angelegt.")); complete=true;
    } catch(Exception error) { MessageBox.Show(this,error.Message,T("TecMon Einrichtung"),MessageBoxButtons.OK,MessageBoxIcon.Error); log.AppendText(Environment.NewLine+T("Einrichtung noch nicht abgeschlossen. Mit „Zurück“ kannst du die Auswahl ändern und es erneut versuchen.")); }
    finally { busy=false; progress.Style=ProgressBarStyle.Blocks; progress.Value=success?100:0; ShowPage(PageInstall); }
  }
}

// Native Windows desktop host. Only the authenticated loopback UI is embedded.
class DesktopPanel : Form {
  Control web;Label fallback=new Label();bool initialized;
  readonly Panel surface=new Panel(),chrome=new Panel();bool tailLeft;Point headerDrag,windowDrag;bool moving;
  public bool TailLeft {get{return tailLeft;}set{if(tailLeft==value)return;tailLeft=value;Shape();}}
  /* Höhe der Spitze im Fenster: zeigt immer auf die Figur. */
  int tailY=-1;public int TailY {get{return tailY;}set{int v=Math.Max(Edge+Cut+16,Math.Min(ClientSize.Height-Edge-Cut-16,value));if(v==tailY)return;tailY=v;Shape();}}
  static readonly Color Violet=Color.FromArgb(167,139,250);
  /* Eigenes Menü-Popup: abgeschrägte Ecken ohne Sprechblasen-Spitze. */
  const int Edge=8,Tail=16,Cut=16;
  System.Drawing.Drawing2D.GraphicsPath Bubble(int grow){return CutRect(new RectangleF(Edge-grow,Edge-grow,ClientSize.Width-2*Edge+2*grow,ClientSize.Height-2*Edge+2*grow),Cut);}
  public static System.Drawing.Drawing2D.GraphicsPath Bubble(Size size,bool left,int grow,int tailAt){
    float l=Edge+(left?Tail:0)-grow,t=Edge-grow,r=size.Width-1-Edge-(left?0:Tail)+grow,b=size.Height-1-Edge+grow,c=Cut+grow*0.42f,tip=Tail-2+grow,half=12+grow,ty=tailAt;var p=new List<PointF>();
    p.Add(new PointF(l+c,t));p.Add(new PointF(r-c,t));p.Add(new PointF(r,t+c));
    if(!left){p.Add(new PointF(r,ty-half));p.Add(new PointF(r+tip,ty));p.Add(new PointF(r,ty+half));}
    p.Add(new PointF(r,b-c));p.Add(new PointF(r-c,b));p.Add(new PointF(l+c,b));p.Add(new PointF(l,b-c));
    if(left){p.Add(new PointF(l,ty+half));p.Add(new PointF(l-tip,ty));p.Add(new PointF(l,ty-half));}
    p.Add(new PointF(l,t+c));
    var path=new System.Drawing.Drawing2D.GraphicsPath();path.AddPolygon(p.ToArray());return path;
  }
  void Shape(){if(ClientSize.Width<100)return;using(var path=Bubble(Edge-1)){var previous=Region;Region=new Region(path);if(previous!=null)previous.Dispose();}int x=Edge+14;int w=ClientSize.Width-2*Edge-28;chrome.SetBounds(x,Edge+10,w,42);surface.SetBounds(x,Edge+58,w,ClientSize.Height-2*Edge-72);Invalidate();}
  Button ChromeButton(string label,string accessible,Color color,Action action){var b=new Button{Text=label,AccessibleName=accessible,FlatStyle=FlatStyle.Flat,ForeColor=color,BackColor=Color.FromArgb(27,22,38),Font=new Font("Segoe UI",13),Size=new Size(34,30),Cursor=Cursors.Hand,TabStop=true};b.FlatAppearance.BorderSize=0;b.FlatAppearance.MouseOverBackColor=Color.FromArgb(47,36,64);b.Click+=(s,e)=>action();
    /* Abgeschnittene Ecken wie die Knöpfe im Fenster und auf tecmon.online. */
    using(var shape=CutRect(new RectangleF(0,0,b.Width,b.Height),7))b.Region=new Region(shape);
    b.Paint+=(s,e)=>{e.Graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;using(var edge=CutRect(new RectangleF(0.5f,0.5f,b.Width-2f,b.Height-2f),6.5f))using(var pen=new Pen(Color.FromArgb(b.Focused||b.ClientRectangle.Contains(b.PointToClient(Cursor.Position))?255:140,color),1.2f))e.Graphics.DrawPath(pen,edge);};
    return b;}
  static System.Drawing.Drawing2D.GraphicsPath CutRect(RectangleF r,float c){var p=new System.Drawing.Drawing2D.GraphicsPath();p.AddPolygon(new[]{new PointF(r.Left+c,r.Top),new PointF(r.Right-c,r.Top),new PointF(r.Right,r.Top+c),new PointF(r.Right,r.Bottom-c),new PointF(r.Right-c,r.Bottom),new PointF(r.Left+c,r.Bottom),new PointF(r.Left,r.Bottom-c),new PointF(r.Left,r.Top+c)});return p;}
  /* Wie die Sprechblase: lila Schein, dunkle Fläche, goldener Rahmen und ein umlaufender Lichtstreifen. */
  protected override void OnPaintBackground(PaintEventArgs e){
    var g=e.Graphics;g.Clear(Color.FromArgb(11,10,17));g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    using(var path=Bubble(0)){
      using(var glow=new Pen(Color.FromArgb(45,Violet),12))g.DrawPath(glow,path);
      using(var fill=new System.Drawing.Drawing2D.LinearGradientBrush(ClientRectangle,Color.FromArgb(27,22,38),Color.FromArgb(11,10,17),70))g.FillPath(fill,path);
      using(var glow=new Pen(Color.FromArgb(80,Violet),4))g.DrawPath(glow,path);
      using(var pen=new Pen(TecMon.Gold,1.8f))g.DrawPath(pen,path);
      TipBubble.Runner(g,path,runnerPhase);
    }
  }
  float runnerPhase;readonly System.Windows.Forms.Timer runner=new System.Windows.Forms.Timer{Interval=33};

  public DesktopPanel() {
    Text="TecMon · Menü";var startArea=Screen.FromPoint(Cursor.Position).WorkingArea;MinimumSize=new Size(Math.Min(440,startArea.Width),Math.Min(450,startArea.Height));ClientSize=DynamicSize(startArea);StartPosition=FormStartPosition.Manual;BackColor=TecMon.Background;ForeColor=Color.White;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;DoubleBuffered=true;KeyPreview=true;Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    surface.BackColor=Color.FromArgb(14,11,22);Controls.Add(surface);chrome.BackColor=Color.FromArgb(27,22,38);Controls.Add(chrome);
    var title=new Label{Text="TecMon",AutoSize=false,ForeColor=TecMon.Gold,Font=new Font("Segoe UI",10,FontStyle.Bold),TextAlign=ContentAlignment.MiddleLeft,Dock=DockStyle.Fill,Cursor=Cursors.SizeAll};chrome.Controls.Add(title);
    /* TecMon-Logo oben links im Fensterkopf (Nutzerwunsch 13.12.2026). */
    var logo=new PictureBox{Dock=DockStyle.Left,Width=40,SizeMode=PictureBoxSizeMode.Zoom,Padding=new Padding(6,5,6,5),BackColor=Color.Transparent};
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonLogo"))if(stream!=null)using(var image=Image.FromStream(stream))logo.Image=new Bitmap(image);
    chrome.Controls.Add(logo);
    var close=ChromeButton("×","Menü schließen",Color.FromArgb(251,113,133),()=>Hide());var collapse=ChromeButton("−","Menü einklappen",Violet,()=>Hide());var expand=ChromeButton("★","Nur Favoriten / ganzes Menü",TecMon.Gold,()=>ToggleFavorites());chrome.Controls.Add(close);chrome.Controls.Add(collapse);chrome.Controls.Add(expand);
    chrome.Resize+=(sender,args)=>{close.Location=new Point(chrome.Width-36,5);collapse.Location=new Point(chrome.Width-76,5);expand.Location=new Point(chrome.Width-116,5);title.Width=Math.Max(100,chrome.Width-130);close.BringToFront();collapse.BringToFront();expand.BringToFront();};
    title.MouseDown+=(sender,args)=>{if(args.Button!=MouseButtons.Left)return;moving=true;headerDrag=Cursor.Position;windowDrag=Location;title.Capture=true;};title.MouseMove+=(sender,args)=>{if(!moving)return;var point=DesktopPet.Fit(new Point(windowDrag.X+Cursor.Position.X-headerDrag.X,windowDrag.Y+Cursor.Position.Y-headerDrag.Y),Screen.FromPoint(Cursor.Position).WorkingArea,Size);int dx=point.X-Left,dy=point.Y-Top;Location=point;};title.MouseUp+=(sender,args)=>{moving=false;title.Capture=false;};
    KeyDown+=(sender,args)=>{if(args.KeyCode==Keys.Escape)Hide();};Resize+=(sender,args)=>Shape();Shape();
    /* Lichtstreifen nur zeichnen, solange das Fenster offen ist; die eingebettete Seite bleibt davon unberührt. */
    runner.Tick+=(sender,args)=>{runnerPhase=(runnerPhase+0.006f)%1f;Invalidate(false);};VisibleChanged+=(sender,args)=>{if(Visible)runner.Start();else runner.Stop();TellPage();};Disposed+=(sender,args)=>runner.Dispose();
    fallback.Dock=DockStyle.Fill;fallback.Padding=new Padding(24);fallback.ForeColor=TecMon.Gold;fallback.Font=new Font("Segoe UI",11);fallback.Text="Dein Companion-Fenster wird geöffnet …";surface.Controls.Add(fallback);
    FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();}};
    Shown+=async(s,e)=>{if(initialized)return;initialized=true;try{
      Assembly.LoadFrom(Path.Combine(TecMon.Root,"Microsoft.Web.WebView2.Core.dll"));
      var assembly=Assembly.LoadFrom(Path.Combine(TecMon.Root,"Microsoft.Web.WebView2.WinForms.dll"));
      dynamic view=Activator.CreateInstance(assembly.GetType("Microsoft.Web.WebView2.WinForms.WebView2",true));web=(Control)view;web.Dock=DockStyle.Fill;surface.Controls.Add(web);web.BringToFront();
      dynamic properties=Activator.CreateInstance(assembly.GetType("Microsoft.Web.WebView2.WinForms.CoreWebView2CreationProperties",true));
      properties.UserDataFolder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TecMon","Desktop-WebView2");view.CreationProperties=properties;
      await (Task)view.EnsureCoreWebView2Async(null);
      object core=view.CoreWebView2;
      Attach(core,"NavigationStarting","Navigation");Attach(core,"NewWindowRequested","NewWindow");Attach(core,"PermissionRequested","Permission");Attach(core,"WebMessageReceived","WebMessage");
      dynamic settings=view.CoreWebView2.Settings;settings.AreDevToolsEnabled=false;settings.AreDefaultContextMenusEnabled=false;settings.IsStatusBarEnabled=false;
      view.Source=new Uri("http://127.0.0.1:31977/?desktop=1"+startHash);
    }catch(Exception){if(web!=null){web.Dispose();web=null;}fallback.BringToFront();fallback.Text="Das eingebettete Fenster benötigt Microsoft Edge WebView2 Runtime.\n\nDie Figur bleibt verfügbar. Über das Rechtsklick-Menü kannst du das Studio im Browser öffnen oder zur offiziellen WebView2-Downloadseite wechseln.";}};
  }
  /* Dynamische Größe (Nutzerwunsch 13.12.2026): passt sich beim Öffnen dem Bildschirm an (rund 62 % Breite, 86 % Höhe,
     980×760 als Untergrenze, wo der Platz reicht) und lässt sich an den Rändern frei ziehen. Selbst gezogene Größe bleibt bis
     zum Beenden, wird aber immer auf den aktuellen Arbeitsbereich begrenzt. */
  // Selbst gezogene Größe gilt bis zum Beenden, auch wenn der Sparmodus das versteckte Fenster freigibt.
  static Size userSize=Size.Empty;
  static int Clamp(int value,int low,int high){return Math.Max(low,Math.Min(high,value));}
  internal static Size DynamicSize(Rectangle area){
    int w=Clamp((int)(area.Width*0.62),Math.Min(980,area.Width),Math.Min(1600,area.Width));
    int h=Clamp((int)(area.Height*0.86),Math.Min(760,area.Height),Math.Min(1300,area.Height));
    return new Size(w,h);
  }
  public void FitScreen(Rectangle area){
    var size=!userSize.IsEmpty?new Size(Math.Min(userSize.Width,area.Width),Math.Min(userSize.Height,area.Height)):DynamicSize(area);
    if(size!=ClientSize)ClientSize=size;
  }
  Size sizeBefore;
  protected override void OnResizeBegin(EventArgs e){base.OnResizeBegin(e);sizeBefore=ClientSize;}
  // ResizeEnd kommt auch nach bloßem Verschieben: nur eine geänderte Größe merken.
  protected override void OnResizeEnd(EventArgs e){base.OnResizeEnd(e);if(ClientSize!=sizeBefore)userSize=ClientSize;}
  protected override void WndProc(ref Message message){
    base.WndProc(ref message);
    if(message.Msg!=0x84||message.Result.ToInt32()!=1)return;// WM_NCHITTEST, nur Client-Fläche umdeuten
    long raw=message.LParam.ToInt64();var point=PointToClient(new Point((short)(raw&0xFFFF),(short)((raw>>16)&0xFFFF)));
    const int grip=Edge+8;bool left=point.X<grip,right=point.X>=ClientSize.Width-grip,top=point.Y<grip,bottom=point.Y>=ClientSize.Height-grip;
    /* Ecken sind abgeschrägt (Cut): dort trifft der schmale Rand kaum. Eigenes Quadrat je Ecke (PC-Test 13.12.2026). */
    const int corner=Cut+Edge+12;bool cl=point.X<corner,cr=point.X>=ClientSize.Width-corner,ct=point.Y<corner,cb=point.Y>=ClientSize.Height-corner;
    if((cl||cr)&&(ct||cb)&&(left||right||top||bottom||point.X+point.Y<corner+grip||ClientSize.Width-point.X+point.Y<corner+grip||point.X+ClientSize.Height-point.Y<corner+grip||ClientSize.Width-point.X+ClientSize.Height-point.Y<corner+grip)){left=cl;right=cr;top=ct;bottom=cb;}
    int hit=top&&left?13:top&&right?14:bottom&&left?16:bottom&&right?17:left?10:right?11:top?12:bottom?15:0;
    if(hit!=0)message.Result=(IntPtr)hit;
  }
  /* Optimierung 15.12.2026: Die Seite fragt versteckt nichts ab (app.js poll()); hier sagt das Fenster, ob es zu sehen ist. */
  void TellPage(){
    if(web==null)return;
    try{dynamic view=web;if(view.CoreWebView2!=null)view.CoreWebView2.ExecuteScriptAsync("window.tecmonPanelVisible&&window.tecmonPanelVisible("+(Visible?"true":"false")+");");}catch(Exception){}
  }
  /* Zu einem Bereich der Seite springen (feste IDs), optional ein Spiel starten. */
  /* Seit 13.12.2026 kein schmales Menü mehr (Nutzerwunsch): das Fenster öffnet groß, der Stern zeigt nur die Favoriten. */
  public void ToggleFavorites(){
    const string script="window.companionMenu&&window.companionMenu.toggleFavorites&&window.companionMenu.toggleFavorites();";
    if(web==null){startHash=startHash=="#companion-page-favorites"?"":"#companion-page-favorites";return;}
    try{dynamic view=web;if(view.CoreWebView2!=null)view.CoreWebView2.ExecuteScriptAsync(script);}catch(Exception){}
  }
  string startHash="";
  public void Jump(string id,string game){
    if(!System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-z0-9-]+$")||!System.Text.RegularExpressions.Regex.IsMatch(game??"","^[a-z]*$"))return;
    string script=id=="tutorial"?"window.startTutorial&&window.startTutorial();":"document.getElementById('"+id+"')?.scrollIntoView({behavior:'smooth'});"+(string.IsNullOrEmpty(game)?"":"document.querySelector('[data-game="+game+"]')?.click();");
    if(web==null){startHash="#"+id;return;}
    try{dynamic view=web;if(view.CoreWebView2!=null)view.CoreWebView2.ExecuteScriptAsync(script);}catch(Exception){}
  }
  void Attach(object core,string eventName,string method) {var info=core.GetType().GetEvent(eventName);info.AddEventHandler(core,Delegate.CreateDelegate(info.EventHandlerType,this,GetType().GetMethod(method,BindingFlags.Instance|BindingFlags.Public)));}
  public void Navigation(object sender,object args) {dynamic e=args;Uri uri;if(!Uri.TryCreate((string)e.Uri,UriKind.Absolute,out uri)||uri.Scheme!="http"||uri.Host!="127.0.0.1"||uri.Port!=31977){e.Cancel=true;OpenExternal((string)e.Uri);}}
  public void NewWindow(object sender,object args) {dynamic e=args;e.Handled=true;OpenExternal((string)e.Uri);}
  public void WebMessage(object sender,object args){try{dynamic e=args;Uri source;if(Uri.TryCreate((string)e.Source,UriKind.Absolute,out source)&&source.Scheme=="http"&&source.Host=="127.0.0.1"&&source.Port==31977&&(string)e.TryGetWebMessageAsString()=="menu-close")Hide();}catch{}}
  public void Permission(object sender,object args) {var property=args.GetType().GetProperty("State");property.SetValue(args,Enum.Parse(property.PropertyType,"Deny"),null);}
  public static bool WebViewInstalled() {
    const string client=@"\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
    foreach(var path in new[]{@"SOFTWARE\WOW6432Node"+client,@"SOFTWARE"+client}) {
      foreach(var hive in new[]{Registry.LocalMachine,Registry.CurrentUser}) {
        try{using(var key=hive.OpenSubKey(path)){var version=key==null?null:Convert.ToString(key.GetValue("pv"));if(!string.IsNullOrEmpty(version)&&version!="0.0.0.0")return true;}}catch{}
      }
    }
    return false;
  }
  public static void OpenExternal(string address) {Uri uri;if(!Uri.TryCreate(address,UriKind.Absolute,out uri))return;if(uri.Scheme!="https")return;if(!new[]{"tecmon.online","app.tecmon.app","github.com","developer.microsoft.com"}.Contains(uri.Host))return;Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});}
  protected override void Dispose(bool disposing) {if(disposing&&web!=null)web.Dispose();base.Dispose(disposing);}
}

// Kurzer CS2-Rundentipp neben der Figur. Wird nie aktiviert, damit CS2 den Fokus behält.
/* Rechtsklick-Menü im Stil der Rundentipp-Sprechblase: dunkle Fläche, goldener Rahmen, lila Auswahl. */
class TecMonMenu : ToolStripProfessionalRenderer {
  static readonly Color Top=Color.FromArgb(27,22,38),Bottom=Color.FromArgb(11,10,17),Violet=Color.FromArgb(167,139,250),Text=Color.FromArgb(232,230,240),Muted=Color.FromArgb(150,146,168);
  public TecMonMenu():base(new Colors()){RoundedEdges=false;}
  class Colors : ProfessionalColorTable {
    public override Color ToolStripDropDownBackground {get{return Bottom;}}
    public override Color ImageMarginGradientBegin {get{return Top;}}
    public override Color ImageMarginGradientMiddle {get{return Top;}}
    public override Color ImageMarginGradientEnd {get{return Top;}}
    public override Color MenuBorder {get{return TecMon.Gold;}}
    public override Color MenuItemBorder {get{return Color.FromArgb(120,Violet);}}
    public override Color MenuItemSelected {get{return Color.FromArgb(60,Violet);}}
    public override Color SeparatorDark {get{return Color.FromArgb(90,TecMon.Gold);}}
    public override Color SeparatorLight {get{return Color.Transparent;}}
  }
  /* Jeder Eintrag sieht aus wie ein Button: eigene Flaeche, Hover-Zustand, beim Druecken gibt er sichtbar nach. Mindesthoehe 32 px. */
  public static void Apply(ToolStripDropDown menu){menu.Renderer=new TecMonMenu();menu.Font=new Font("Segoe UI",10f);menu.Padding=new Padding(6,8,6,8);menu.ForeColor=Text;foreach(ToolStripItem item in menu.Items){if(item is ToolStripMenuItem){item.Padding=new Padding(4,6,4,6);item.Margin=new Padding(0,2,0,2);}}}
  static System.Drawing.Drawing2D.GraphicsPath Cut(RectangleF r,float c){var p=new System.Drawing.Drawing2D.GraphicsPath();p.AddPolygon(new[]{new PointF(r.Left+c,r.Top),new PointF(r.Right,r.Top),new PointF(r.Right,r.Bottom-c),new PointF(r.Right-c,r.Bottom),new PointF(r.Left,r.Bottom),new PointF(r.Left,r.Top+c)});return p;}
  static readonly Color Danger=Color.FromArgb(251,113,133);
  /* Ein-/Aus-Schalter (CheckOnClick oder Tag "toggle") schließen ihr Untermenü nicht. */
  public static void KeepOpenOnCheck(ToolStripMenuItem parent){
    if(parent==null)return;
    parent.DropDown.Closing+=(s,e)=>{
      if(e.CloseReason!=ToolStripDropDownCloseReason.ItemClicked)return;
      var hit=parent.DropDown.GetItemAt(parent.DropDown.PointToClient(Cursor.Position)) as ToolStripMenuItem;
      if(hit!=null&&!hit.HasDropDownItems&&(hit.CheckOnClick||Convert.ToString(hit.Tag)=="toggle"))e.Cancel=true;
    };
  }
  protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e){using(var fill=new System.Drawing.Drawing2D.LinearGradientBrush(e.AffectedBounds,Top,Bottom,90f))e.Graphics.FillRectangle(fill,e.AffectedBounds);}
  protected override void OnRenderImageMargin(ToolStripRenderEventArgs e){}
  protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e){
    var r=new Rectangle(0,0,e.ToolStrip.Width-1,e.ToolStrip.Height-1);
    using(var glow=new Pen(Color.FromArgb(70,Violet),3))e.Graphics.DrawRectangle(glow,new Rectangle(2,2,r.Width-4,r.Height-4));
    using(var gold=new Pen(TecMon.Gold,1.4f))e.Graphics.DrawRectangle(gold,r);
  }
  protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e){
    var item=e.Item as ToolStripMenuItem;if(item==null||!item.Enabled||item.Owner is MenuStrip)return;
    var g=e.Graphics;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    RectangleF r=new RectangleF(3,1,item.Width-7,item.Height-3);
    bool down=item.Pressed&&!item.HasDropDownItems,hot=item.Selected;
    /* Gedrueckt: 2 % kleiner (entspricht scale 0.96), nie weniger. */
    if(down)r=new RectangleF(r.X+r.Width*0.02f,r.Y+r.Height*0.04f,r.Width*0.96f,r.Height*0.92f);
    using(var path=Cut(r,6)){
      using(var fill=new SolidBrush(down?Color.FromArgb(95,Violet):hot?Color.FromArgb(60,Violet):Color.FromArgb(16,255,255,255)))g.FillPath(fill,path);
      using(var pen=new Pen(hot?Color.FromArgb(200,TecMon.Gold):Color.FromArgb(55,Violet),1f))g.DrawPath(pen,path);
    }
    if(hot)using(var bar=new SolidBrush(TecMon.Gold))g.FillRectangle(bar,r.Left+1,r.Top+5,3,r.Height-10);
  }
  protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e){bool danger=Convert.ToString(e.Item.Tag)=="danger";e.TextColor=!e.Item.Enabled?Muted:danger?Danger:e.Item.Selected?Color.White:Text;base.OnRenderItemText(e);}
  protected override void OnRenderArrow(ToolStripArrowRenderEventArgs e){e.ArrowColor=TecMon.Gold;base.OnRenderArrow(e);}
  protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e){int y=e.Item.Height/2;using(var line=new Pen(Color.FromArgb(70,TecMon.Gold)))e.Graphics.DrawLine(line,12,y,e.Item.Width-12,y);}
  protected override void OnRenderItemCheck(ToolStripItemImageRenderEventArgs e){
    var r=e.ImageRectangle;e.Graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    using(var glow=new SolidBrush(Color.FromArgb(70,Violet)))e.Graphics.FillEllipse(glow,r.Left+r.Width/2-7,r.Top+r.Height/2-7,14,14);
    using(var dot=new SolidBrush(Violet))e.Graphics.FillEllipse(dot,r.Left+r.Width/2-4,r.Top+r.Height/2-4,8,8);
  }
}

/* Fenster mit echter Transparenz je Pixel (freigestellt wie ein PNG): kein dunkler Rand, keine harten Ecken. */
/*
 * Stream-sicher (Nutzerwunsch 17.12.2026, desktop.streamSafe, Standard aus): Alle TecMon-Fenster (Figur, Sprechblasen,
 * Menü, Overlays, Übersetzer) fehlen in Aufnahmen, Streams und Bildschirmfreigaben (WDA_EXCLUDEFROMCAPTURE, ab Windows 10
 * 2004). Das gilt auch für TecMons eigene Clips. Nur Fensterattribut, kein Zugriff auf andere Programme. Setup und
 * Startbild bleiben sichtbar. Angewendet wird nur bei Änderung (je Fenster gemerkt), nie je Bild.
 */
static class CaptureGuard {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr window,uint affinity);
  public static bool On,Failed;
  static readonly Dictionary<IntPtr,uint> applied=new Dictionary<IntPtr,uint>();
  static uint Want(Form f){if(On)return 0x11u;var chat=f as ChatOverlay;return chat!=null&&chat.Excluded?0x11u:0u;}
  static bool Skip(Form f){return f==null||f.IsDisposed||!f.IsHandleCreated||f is SetupWindow||f is SplashWindow;}
  /* Vom Chat-Overlay selbst gesetzt (Verdecken, Chat-Fenster): merken, damit der Durchlauf es nicht zurückdreht. */
  public static void Mark(IntPtr h,uint value){applied[h]=value;}
  public static bool Set(IntPtr h,uint value){
    uint have;if(applied.TryGetValue(h,out have)&&have==value)return true;
    bool ok=false;try{ok=SetWindowDisplayAffinity(h,value);}catch(Exception){}
    if(ok)applied[h]=value;else if(value!=0)Failed=true;
    return ok;
  }
  public static void Apply(Form f){if(Skip(f))return;Set(f.Handle,Want(f));}
  /* Alle offenen Fenster prüfen (Statusabfrage der Figur, alle 1,5 s) und vergessene Fenster austragen. */
  public static void Sweep(){
    var alive=new HashSet<IntPtr>();
    try{foreach(Form f in Application.OpenForms){if(Skip(f))continue;alive.Add(f.Handle);Set(f.Handle,Want(f));}}catch(InvalidOperationException){}
    var gone=new List<IntPtr>();foreach(var h in applied.Keys)if(!alive.Contains(h))gone.Add(h);foreach(var h in gone)applied.Remove(h);
  }
}

static class Layered {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr window);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int ReleaseDC(IntPtr window,IntPtr dc);
  [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
  [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
  [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr window,IntPtr dc,ref Point position,ref Size size,IntPtr source,ref Point origin,int key,ref Blend blend,int flags);
  [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential,Pack=1)] struct Blend {public byte operation,flags,alpha,format;}
  public static void Push(Form form,Bitmap bitmap,Point position){
    if(!form.IsHandleCreated)return;
    if(CaptureGuard.On)CaptureGuard.Apply(form);
    IntPtr screen=GetDC(IntPtr.Zero),memory=CreateCompatibleDC(screen),image=bitmap.GetHbitmap(Color.FromArgb(0)),previous=SelectObject(memory,image);
    try{Point origin=Point.Empty;Size size=bitmap.Size;var blend=new Blend{alpha=255,format=1};UpdateLayeredWindow(form.Handle,screen,ref position,ref size,memory,ref origin,0,ref blend,2);}
    finally{SelectObject(memory,previous);DeleteObject(image);DeleteDC(memory);ReleaseDC(IntPtr.Zero,screen);}
  }
}

/*
 * Quelle des 3D-Modells (seit 0.62.0): eingebettet (Selbsttests, ältere Builds) oder als Datei
 * figure-model\desktop-bot-model.zip im Programmordner. Release-Builds betten es nicht mehr ein, damit die
 * Update-EXE unter der 20-MB-Grenze älterer Companions bleibt. Setup legt die Datei bei, das Update übernimmt sie
 * aus der bisherigen EXE (Migrate), sonst lädt der lokale Dienst sie nur bei Bedarf (High process oder Malstudio,
 * POST /api/figure-model/install). Größe und SHA-256 aus figure-model.json; ohne gültiges Modell bleibt das Sprite-Sheet.
 */
static class FigureModelSource {
  static byte[] bytes;static string checkedKey="";static readonly object gate=new object();
  public static string Active="tecmon-original",Name="TecMon Original";static Dictionary<string,object> selected;
  public static bool Select(string id){
    if(id==Active)return false;
    Dictionary<string,object> next=null;string title="TecMon Original";
    if(id!="tecmon-original"){
      var items=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model-catalog.json")));
      foreach(Dictionary<string,object> item in items)if(Convert.ToString(item["id"])==id){next=Expected(TecMon.Json.Serialize(item));title=Convert.ToString(item["name"]);break;}
      if(next==null||Convert.ToString(next["file"])!=id+".zip"||!System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-z0-9-]{1,40}$"))throw new InvalidDataException("Unbekanntes Basismodell.");
    }
    lock(gate){Active=id;Name=title;selected=next;bytes=null;checkedKey="";}return true;
  }
  public static string ModelPath(string root){return Path.Combine(root,"figure-model","desktop-bot-model.zip");}
  static bool Embedded(){using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonModel"))return s!=null;}
  public static bool Available{get{return (Active=="tecmon-original"&&Embedded())||Bytes()!=null;}}
  static string Hash(byte[] data){using(var sha=System.Security.Cryptography.SHA256.Create())return BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").ToLowerInvariant();}
  /* Erwartete Werte aus figure-model.json (Text), null bei Fehler. */
  public static Dictionary<string,object> Expected(string json){
    try{var info=TecMon.Json.Deserialize<Dictionary<string,object>>(json);string hash=Convert.ToString(info["sha256"]);
      if(hash.Length!=64||Convert.ToInt64(info["size"])<1)return null;return info;}catch(Exception){return null;}
  }
  public static bool Matches(byte[] data,Dictionary<string,object> expected){
    return data!=null&&expected!=null&&data.LongLength==Convert.ToInt64(expected["size"])&&Hash(data)==Convert.ToString(expected["sha256"]).ToLowerInvariant();
  }
  static byte[] Bytes(){
    lock(gate){
      if(bytes!=null)return bytes;
      try{
        var path=Active=="tecmon-original"?ModelPath(TecMon.Root):Path.Combine(TecMon.Root,"figure-model",Convert.ToString(selected["file"]));if(!File.Exists(path))return null;
        var info=new FileInfo(path);string key=info.Length+":"+info.LastWriteTimeUtc.Ticks;
        if(key==checkedKey)return null; /* gleiche, schon abgelehnte Datei nicht bei jedem Aufruf neu prüfen */
        checkedKey=key;
        var expected=selected??Expected(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model.json")));
        var data=File.ReadAllBytes(path);if(!Matches(data,expected))return null;
        bytes=data;return bytes;
      }catch(Exception){return null;}
    }
  }
  /* Neu prüfen, nachdem der Dienst das Modell geladen hat. */
  public static void Reset(){lock(gate){checkedKey="";bytes=null;}}
  public static Stream OpenOriginal(){
    var embedded=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonModel");if(embedded!=null)return embedded;
    var data=File.ReadAllBytes(ModelPath(TecMon.Root));
    var expected=Expected(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model.json")));
    if(!Matches(data,expected))throw new InvalidDataException("Originalmodell-Prüfsumme stimmt nicht überein.");
    return new MemoryStream(data,false);
  }
  public static Stream Open(){
    if(Active=="tecmon-original")return OpenOriginal();
    var data=Bytes();return data==null?null:new MemoryStream(data,false);
  }
  /* Update: das Modell der bisherigen EXE als Datei übernehmen, bevor sie ersetzt wird, damit nichts geladen werden muss.
     Die EXE wird nur aus Bytes gelesen (keine Sperre, kein Code ausgeführt); fehlende oder fremde Modelle ignorieren. */
  public static void Migrate(string target,string expectedJson){
    try{
      var expected=Expected(expectedJson);if(expected==null)return;
      var path=ModelPath(target);
      if(File.Exists(path)&&Matches(File.ReadAllBytes(path),expected))return;
      var exe=Path.Combine(target,"TecMon Companion.exe");if(!File.Exists(exe))return;
      var assembly=Assembly.ReflectionOnlyLoad(File.ReadAllBytes(exe));
      using(var stream=assembly.GetManifestResourceStream("TecMonModel")){
        if(stream==null)return;
        using(var copy=new MemoryStream()){stream.CopyTo(copy);var data=copy.ToArray();if(!Matches(data,expected))return;
          Directory.CreateDirectory(Path.GetDirectoryName(path));var temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
          try{File.WriteAllBytes(temp,data);if(File.Exists(path))File.Delete(path);File.Move(temp,path);}finally{if(File.Exists(temp))File.Delete(temp);}}
      }
    }catch(Exception){}
  }
}

/*
 * Echtzeit-3D-Figur ("High process"): kleiner Software-Renderer für das aus der GLB erzeugte Modell
 * (scripts/figure-3d/model.py, Ressource TecMonModel). Kein GPU-Zugriff, kein 3D-Framework: nur
 * Dreiecke mit Tiefenpuffer in ein Bild, das wie bisher per Pixel-Alpha (Layered.Push) erscheint.
 * Licht, Kamera und Tonemapping folgen scripts/figure-3d/index.html, damit beide Darstellungen gleich aussehen.
 */
sealed class FigureModel : IDisposable {
  /* Grundgröße der Desktop-Figur; das Malstudio rendert mit Faktor 3 schärfer (gleiche Kamera, gleicher Ausschnitt). */
  public const int BaseW=200,BaseH=130;const int SS=2;public readonly int OutW,OutH;readonly int W,H;
  float[] pos,nrm,uv,metal,rough;int[] index;int vertices;
  byte[] diffuse,emissive,texels;int tex;Rectangle box;string face="";
  public string BaseModel="tecmon-original";byte[] faceProjection;int[] facePixels;float projectedAspect=1;
  readonly Dictionary<string,byte[]> leds=new Dictionary<string,byte[]>();
  readonly Dictionary<string,byte[]> patches=new Dictionary<string,byte[]>();readonly Dictionary<string,Bitmap> extras=new Dictionary<string,Bitmap>();
  /* Arbeitsspeicher je Bild, einmal angelegt. */
  readonly float[] depth,cr,cg,cb,bw0,bw1;readonly bool[] covered;readonly int[] tri;
  float[] sx,sy,sz,er,eg,eb,qr,qg,qb,vm,edgeLight,facing,vvx,vvy,vvz,vrough;readonly int[] output;
  bool geometryReady,paintChanged;double cachedYaw=double.NaN,cachedPitch=double.NaN;int surfaceVersion,cachedSurface=-1,cachedEffects;
  readonly bool[] dirtyPaint=new bool[256*256];int[] paintSample;
  public void InvalidateRender(){geometryReady=false;surfaceVersion++;}
  FigureModel(int scale){scale=Math.Max(1,Math.Min(4,scale));OutW=BaseW*scale;OutH=BaseH*scale;W=OutW*SS;H=OutH*SS;int n=W*H;depth=new float[n];cr=new float[n];cg=new float[n];cb=new float[n];bw0=new float[n];bw1=new float[n];covered=new bool[n];tri=new int[n];output=new int[OutW*OutH];}
  /*
   * Vor allen anderen statischen Feldern füllen: Sky, Ground und Lights rechnen mit Lin(). Früher lief die Tabelle erst im
   * statischen Konstruktor, nach den Feld-Initialisierern; alle Lichter waren dadurch 0 und die Figur nur vom Umgebungslicht
   * beleuchtet (Skins dunkel und grau statt in ihren Farben).
   */
  static readonly float[] Linear=LinearTable();static readonly byte[] Encode=new byte[4097];
  static float[] LinearTable(){var table=new float[256];for(int i=0;i<256;i++){double c=i/255.0;table[i]=(float)(c<=0.04045?c/12.92:Math.Pow((c+0.055)/1.055,2.4));}return table;}
  static FigureModel(){
    for(int i=0;i<=4096;i++){double c=i/4096.0;c=c<=0.0031308?c*12.92:1.055*Math.Pow(c,1/2.4)-0.055;Encode[i]=(byte)Math.Max(0,Math.Min(255,Math.Round(c*255)));}
  }
  public static FigureModel Load(Stream stream){return Load(stream,1);}
  public static FigureModel Load(Stream stream,int scale){
    var model=new FigureModel(scale);
    using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
      foreach(var entry in zip.Entries){
        string name=entry.FullName;
        using(var raw=entry.Open())using(var memory=new MemoryStream()){raw.CopyTo(memory);memory.Position=0;
          if(name=="mesh.bin")model.ReadMesh(memory.ToArray());
          else if(name=="box.json"){var info=TecMon.Json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(memory.ToArray()));var b=(System.Collections.ArrayList)info["box"];model.tex=Convert.ToInt32(info["tex"]);model.box=Rectangle.FromLTRB(Convert.ToInt32(b[0]),Convert.ToInt32(b[1]),Convert.ToInt32(b[2]),Convert.ToInt32(b[3]));object id;if(info.TryGetValue("baseModel",out id))model.BaseModel=Convert.ToString(id);if(info.TryGetValue("faceAspect",out id))model.projectedAspect=Convert.ToSingle(id);}
          else if(name=="model.json"){} // reserved for future additive package metadata
          else if(name=="face-map.bin")model.faceProjection=memory.ToArray();
          else if(name=="parts.bin")model.partMap=memory.ToArray();
          else if(name.StartsWith("led-")&&name.EndsWith(".rgba"))model.leds[name.Substring(4,name.Length-9)]=memory.ToArray();
          else if(name=="diffuse.png")model.diffuse=Rgb(memory);
          else if(name=="emissive.png")model.emissive=Rgb(memory);
          else if(name.StartsWith("face-")&&name.EndsWith(".png"))model.patches[name.Substring(5,name.Length-9)]=Rgb(memory);
          else if(name.StartsWith("design-")&&(name.EndsWith(".png")||name.EndsWith(".jpg")))model.LoadAtlas(name.Substring(7,name.Length-11),memory);
          else if(name.StartsWith("pattern-")&&name.EndsWith(".jpg"))model.LoadPattern(name.Substring(8,name.Length-12),memory);
          else if(name.StartsWith("extra-")&&name.EndsWith(".png"))using(var image=Image.FromStream(memory))model.extras[name.Substring(6,name.Length-10)]=new Bitmap(image);
        }
      }
    }
    model.LoadWeave();
    if(model.index==null||model.diffuse==null||model.emissive==null||model.tex<=0||model.diffuse.Length!=model.tex*model.tex*3)throw new InvalidDataException("3D-Modell unvollständig");
    if(model.BaseModel=="tecmon-original")model.MendSlivers();
    else{
      if(model.faceProjection==null||model.faceProjection.Length!=model.tex*model.tex*3||model.partMap==null||model.partMap.Length!=model.tex*model.tex||model.partMap.Any(v=>v>=PartNames.Length)||!model.leds.ContainsKey("idle")||model.leds.Values.Any(v=>v.Length!=FaceW*FaceH*4))throw new InvalidDataException("Modellmasken fehlen.");
      model.facePixels=Enumerable.Range(0,model.tex*model.tex).Where(q=>model.faceProjection[q*3+2]>0).ToArray();
      if(model.facePixels.Length==0)throw new InvalidDataException("Visiermaske fehlt.");
      foreach(int q in model.facePixels)if(model.partMap[q]!=0)throw new InvalidDataException("Visier ist nicht geschützt.");
    }
    model.texels=new byte[model.tex*model.tex*6];
    for(int i=0;i<model.tex*model.tex;i++){Buffer.BlockCopy(model.diffuse,i*3,model.texels,i*6,3);Buffer.BlockCopy(model.emissive,i*3,model.texels,i*6+3,3);}
    model.diffuse=null;model.emissive=null;model.face=model.faceProjection==null?"idle":"";model.SetFace("idle");if(model.BaseModel=="tecmon-original")FigureSkinPackages.Apply(model);return model;
  }
  /*
   * Das Modell enthält winzige UV-Inseln (höchstens 16 Ecken) am Rand der Textur, die genau auf großen Flächen liegen.
   * Eine davon sitzt unter dem Visier und holte Lampenfarbe als pinken Punkt rechts unten neben das Gesicht.
   * Solche Splitter übernehmen die UV der nächstgelegenen Ecke der großen Insel, auf der sie liegen. Nur beim Laden.
   */
  const int SliverVertices=16;const float SliverDistance=0.02f;public int MendedSlivers;
  public static bool LightsReady{get{return Sky[0]>0&&Lights[0][3]>0;}}
  void MendSlivers(){
    var root=new int[vertices];for(int i=0;i<vertices;i++)root[i]=i;
    Func<int,int> find=x=>{while(root[x]!=x){root[x]=root[root[x]];x=root[x];}return x;};
    for(int t=0;t<index.Length;t+=3){int a=find(index[t]),b=find(index[t+1]),c=find(index[t+2]);root[b]=a;root[find(c)]=a;}
    var size=new int[vertices];for(int i=0;i<vertices;i++)size[find(i)]++;
    var groups=new Dictionary<int,List<int>>();
    for(int i=0;i<vertices;i++){int r=find(i);if(size[r]>SliverVertices)continue;List<int> list;if(!groups.TryGetValue(r,out list))groups[r]=list=new List<int>();list.Add(i);}
    foreach(var sliver in groups.Values){
      var near=new int[sliver.Count];var votes=new Dictionary<int,int>();
      for(int n=0;n<sliver.Count;n++){int i=sliver[n],best=-1;float bestD=SliverDistance*SliverDistance;
        for(int j=0;j<vertices;j++){if(size[find(j)]<=SliverVertices)continue;float dx=pos[j*3]-pos[i*3],dy=pos[j*3+1]-pos[i*3+1],dz=pos[j*3+2]-pos[i*3+2],d=dx*dx+dy*dy+dz*dz;if(d<bestD){bestD=d;best=j;}}
        near[n]=best;if(best>=0){int r=find(best),c;votes.TryGetValue(r,out c);votes[r]=c+1;}}
      if(votes.Count==0||near.Contains(-1))continue;
      int island=votes.OrderByDescending(v=>v.Value).ThenBy(v=>v.Key).First().Key;
      for(int n=0;n<sliver.Count;n++){int i=sliver[n],best=-1;float bestD=float.MaxValue;
        for(int j=0;j<vertices;j++){if(find(j)!=island)continue;float dx=pos[j*3]-pos[i*3],dy=pos[j*3+1]-pos[i*3+1],dz=pos[j*3+2]-pos[i*3+2],d=dx*dx+dy*dy+dz*dz;if(d<bestD){bestD=d;best=j;}}
        uv[i*2]=uv[best*2];uv[i*2+1]=uv[best*2+1];}
      MendedSlivers++;
    }
  }
  void ReadMesh(byte[] data){
    if(data.Length<12||Encoding.ASCII.GetString(data,0,4)!="TMB1")throw new InvalidDataException("3D-Modell: falsches Format");
    vertices=BitConverter.ToInt32(data,4);int count=BitConverter.ToInt32(data,8);
    if(vertices<=0||vertices>200000||count<=0||count>600000||count%3!=0||data.Length!=12+vertices*40+count*4)throw new InvalidDataException("3D-Modell: falsche Größe");
    pos=new float[vertices*3];nrm=new float[vertices*3];uv=new float[vertices*2];metal=new float[vertices];rough=new float[vertices];index=new int[count];
    for(int i=0;i<vertices;i++){int o=12+i*40;
      for(int k=0;k<3;k++){pos[i*3+k]=BitConverter.ToSingle(data,o+k*4);nrm[i*3+k]=BitConverter.ToSingle(data,o+12+k*4);}
      uv[i*2]=BitConverter.ToSingle(data,o+24);uv[i*2+1]=BitConverter.ToSingle(data,o+28);metal[i]=BitConverter.ToSingle(data,o+32);rough[i]=BitConverter.ToSingle(data,o+36);}
    int start=12+vertices*40;
    for(int i=0;i<count;i++){int v=BitConverter.ToInt32(data,start+i*4);if(v<0||v>=vertices)throw new InvalidDataException("3D-Modell: falscher Index");index[i]=v;}
    sx=new float[vertices];sy=new float[vertices];sz=new float[vertices];er=new float[vertices];eg=new float[vertices];eb=new float[vertices];qr=new float[vertices];qg=new float[vertices];qb=new float[vertices];vm=new float[vertices];edgeLight=new float[vertices];facing=new float[vertices];vvx=new float[vertices];vvy=new float[vertices];vvz=new float[vertices];vrough=new float[vertices];
  }
  static byte[] Rgb(Stream stream){
    using(var image=Image.FromStream(stream))using(var bitmap=new Bitmap(image.Width,image.Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
      using(var g=Graphics.FromImage(bitmap))g.DrawImage(image,0,0,image.Width,image.Height);
      var data=bitmap.LockBits(new Rectangle(0,0,bitmap.Width,bitmap.Height),System.Drawing.Imaging.ImageLockMode.ReadOnly,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
      var argb=new int[bitmap.Width*bitmap.Height];System.Runtime.InteropServices.Marshal.Copy(data.Scan0,argb,0,argb.Length);bitmap.UnlockBits(data);
      var rgb=new byte[argb.Length*3];for(int i=0;i<argb.Length;i++){int c=argb[i];rgb[i*3]=(byte)(c>>16);rgb[i*3+1]=(byte)(c>>8);rgb[i*3+2]=(byte)c;}
      return rgb;
    }
  }
  public bool HasFace(string name){return patches.ContainsKey(name)||leds.ContainsKey(name);}
  /* Gesicht wechseln: nur den Visier-Ausschnitt der Textur ersetzen (links Farbe, rechts Leuchten). */
  public void SetFace(string name){SetFace(name,gazeX,gazeY);}
  /*
   * Blick zur Maus: nur der dunkle Visier-Inhalt (Augen, Mund) rutscht um wenige Texel, der goldene Rahmen im
   * Ausschnitt bleibt stehen. Werte in Bildschirmrichtung (rechts/unten positiv). Das Visier liegt in der Textur
   * um 90° gedreht: Bildschirm rechts = Textur +y, Bildschirm unten = Textur −x (mit --figure-paint-selftest geprüft).
   */
  int gazeX,gazeY;bool[] visor;byte vr=16,vg=10,vb=26;
  public int GazeRangeX{get{return faceProjection!=null?6:Math.Max(1,box.Height/7);}}
  public int GazeRangeY{get{return faceProjection!=null?4:Math.Max(1,box.Width/9);}}
  static bool FacePosition(float x,float y,float z){return Math.Abs(x)<0.48f&&y>0.3f&&y<0.9f&&z>0.3f;}
  bool[] FaceGeometry(int w,int h){
    // The rectangular patch also contains UV islands belonging to an ear. Dark
    // colour alone cannot identify the face: clip it to its real 3D surface.
    var mask=new bool[w*h];
    for(int t=0;t<index.Length;t+=3){
      int a=index[t],b=index[t+1],c=index[t+2];
      if(pos[a*3+2]<=0.3f&&pos[b*3+2]<=0.3f&&pos[c*3+2]<=0.3f)continue;
      float ax=uv[a*2]*tex-box.Left,ay=uv[a*2+1]*tex-box.Top,bx=uv[b*2]*tex-box.Left,by=uv[b*2+1]*tex-box.Top,cx=uv[c*2]*tex-box.Left,cy=uv[c*2+1]*tex-box.Top;
      float area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.Abs(area)<1e-6f)continue;
      int x0=Math.Max(0,(int)Math.Floor(Math.Min(ax,Math.Min(bx,cx)))),x1=Math.Min(w-1,(int)Math.Ceiling(Math.Max(ax,Math.Max(bx,cx))));
      int y0=Math.Max(0,(int)Math.Floor(Math.Min(ay,Math.Min(by,cy)))),y1=Math.Min(h-1,(int)Math.Ceiling(Math.Max(ay,Math.Max(by,cy))));
      for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
        float px=x+0.5f,py=y+0.5f,w0=((bx-px)*(cy-py)-(by-py)*(cx-px))/area,w1=((cx-px)*(ay-py)-(cy-py)*(ax-px))/area,w2=1-w0-w1;
        if(w0<-0.02f||w1<-0.02f||w2<-0.02f)continue;
        if(FacePosition(w0*pos[a*3]+w1*pos[b*3]+w2*pos[c*3],w0*pos[a*3+1]+w1*pos[b*3+1]+w2*pos[c*3+1],w0*pos[a*3+2]+w1*pos[b*3+2]+w2*pos[c*3+2]))mask[y*w+x]=true;
      }
    }return mask;
  }
  void LearnVisor(byte[] patch,int w,int h){
    var geometry=FaceGeometry(w,h);visor=new bool[w*h];long r=0,g=0,b=0,n=0;
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){int d=(y*w*2+x)*3,e=d+w*3;bool dark=patch[d]+patch[d+1]+patch[d+2]<170;visor[y*w+x]=dark||(patch[e]+patch[e+1]+patch[e+2]>90&&patch[e+2]>patch[e+1]);
      visor[y*w+x]&=geometry[y*w+x];
      if(visor[y*w+x]&&dark&&patch[e]+patch[e+1]+patch[e+2]<12){r+=patch[d];g+=patch[d+1];b+=patch[d+2];n++;}}
    if(n>0){vr=(byte)(r/n);vg=(byte)(g/n);vb=(byte)(b/n);}
  }
  public void SetFace(string name,int sx,int sy){
    if(faceProjection!=null){ProjectedFace(name,sx,sy);return;}
    sx=Math.Max(-GazeRangeX,Math.Min(GazeRangeX,sx));sy=Math.Max(-GazeRangeY,Math.Min(GazeRangeY,sy));
    byte[] patch;if((name==face&&sx==gazeX&&sy==gazeY)||!patches.TryGetValue(name,out patch))return;
    int w=box.Width,h=box.Height;if(patch.Length!=w*2*h*3)return;
    if(visor==null){byte[] idle;LearnVisor(patches.TryGetValue("idle",out idle)&&idle.Length==patch.Length?idle:patch,w,h);}
    surfaceVersion++;face=name;gazeX=sx;gazeY=sy;int ox=-sy,oy=sx;
    if(UsesCustom(name)){CustomFace(name=="blink"&&customBlink==null,ox,oy,CustomPixels(name));return;}
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
      int t=((box.Top+y)*tex+box.Left+x)*6,qx=x-ox,qy=y-oy;
      bool inside=visor[y*w+x]&&(ox!=0||oy!=0);
      if(inside&&(qx<0||qy<0||qx>=w||qy>=h||!visor[qy*w+qx])){texels[t]=vr;texels[t+1]=vg;texels[t+2]=vb;texels[t+3]=0;texels[t+4]=0;texels[t+5]=0;continue;}
      if(!inside){qx=x;qy=y;}
      int d=(qy*w*2+qx)*3,e=d+w*3;texels[t]=patch[d];texels[t+1]=patch[d+1];texels[t+2]=patch[d+2];texels[t+3]=patch[e];texels[t+4]=patch[e+1];texels[t+5]=patch[e+2];}
  }
  void ProjectedFace(string name,int sx,int sy){
    sx=Math.Max(-GazeRangeX,Math.Min(GazeRangeX,sx));sy=Math.Max(-GazeRangeY,Math.Min(GazeRangeY,sy));
    byte[] data;if(!leds.TryGetValue(name,out data)||(name==face&&sx==gazeX&&sy==gazeY))return;
    bool own=UsesCustom(name);if(own)data=CustomPixels(name);surfaceVersion++;face=name;gazeX=sx;gazeY=sy;
    foreach(int q in facePixels){
      float u=faceProjection[q*3]/255f,v=faceProjection[q*3+1]/255f;
      u-=sx/(float)FaceW;v-=sy/(float)FaceH;
      if(own&&name=="blink"&&customBlink==null)v=customRow+(v-customRow)*5;
      int t=q*6;texels[t]=16;texels[t+1]=10;texels[t+2]=26;texels[t+3]=texels[t+4]=texels[t+5]=0;
      if(u<0||v<0||u>=1||v>=1)continue;
      int c=((int)(v*FaceH)*FaceW+(int)(u*FaceW))*4;float a=data[c+3]/255f;
      for(int k=0;k<3;k++){texels[t+k]=(byte)(texels[t+k]+(data[c+k]*.45f-texels[t+k])*a);texels[t+3+k]=(byte)(data[c+k]*a);}
    }
  }
  /*
   * Eigene Augen (48×32 RGBA, Bildschirmrichtung) ersetzen das Grundgesicht, Seitenblicke und Fokus; Gefühle wie
   * lachen, reden, schlafen behalten ihr LED-Gesicht. Blinzeln staucht die eigenen Augen zu einem Strich.
   */
  public const int FaceW=48,FaceH=32;byte[] custom,customTalk,customBlink;  int vx0,vx1,vy0,vy1;float customRow=0.5f;
  static readonly string[] CustomNames={"idle","lookL","lookR","focus","blink"};
  public bool UsesCustom(string name){return customTalk!=null?HasFace(name):custom!=null&&Array.IndexOf(CustomNames,name)>=0;}
  byte[] CustomPixels(string name){return name=="talkA"&&customTalk!=null?customTalk:name=="blink"&&customBlink!=null?customBlink:custom??customTalk;}
  public void SetCustomFace(byte[] data,byte[] talk,byte[] blink){SetCustomFace(data);if(talk==null||blink==null||talk.Length!=FaceW*FaceH*4||blink.Length!=FaceW*FaceH*4)throw new InvalidDataException("Ungültige Gesichtsebenen.");custom=(byte[])data.Clone();customTalk=(byte[])talk.Clone();customBlink=(byte[])blink.Clone();}
  public void SetCustomFace(byte[] data){
    customTalk=customBlink=null;surfaceVersion++;
    if(data!=null&&data.Length!=FaceW*FaceH*4)throw new InvalidDataException("Ungültige Augen.");
    bool any=false;if(data!=null)for(int i=3;i<data.Length;i+=4)if(data[i]>0){any=true;break;}
    custom=any?(byte[])data.Clone():null;face="";
    if(custom!=null){double sum=0,weight=0;for(int y=0;y<FaceH;y++)for(int x=0;x<FaceW;x++){int a=custom[(y*FaceW+x)*4+3];sum+=a*(y+0.5);weight+=a;}customRow=(float)(sum/weight/FaceH);}
  }
  void CustomFace(bool blink,int ox,int oy,byte[] pixels){
    byte[] idle;int w=box.Width,h=box.Height;if(!patches.TryGetValue("idle",out idle)||idle.Length!=w*2*h*3)return;
    if(visor==null)LearnVisor(idle,w,h);
    if(vx1<=vx0)LearnFaceArea();
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
      int t=((box.Top+y)*tex+box.Left+x)*6;
      if(!visor[y*w+x]){int d=(y*w*2+x)*3,e=d+w*3;texels[t]=idle[d];texels[t+1]=idle[d+1];texels[t+2]=idle[d+2];texels[t+3]=idle[e];texels[t+4]=idle[e+1];texels[t+5]=idle[e+2];continue;}
      texels[t]=vr;texels[t+1]=vg;texels[t+2]=vb;texels[t+3]=0;texels[t+4]=0;texels[t+5]=0;
      /* Textur liegt um 90° gedreht: Bildschirm rechts = +y, unten = −x. */
      float u=(y-oy-vy0)/(float)Math.Max(1,vy1-vy0),v=(vx1-(x-ox))/(float)Math.Max(1,vx1-vx0);
      if(blink){if(Math.Abs(v-customRow)>0.035f)continue;v=customRow+(v-customRow)*5f;}
      if(u<0||v<0||u>=1||v>=1)continue;int c=(((int)(v*FaceH))*FaceW+(int)(u*FaceW))*4;int a=pixels[c+3];if(a==0)continue;
      texels[t]=(byte)(texels[t]+(pixels[c]*0.45f-texels[t])*a/255f);texels[t+1]=(byte)(texels[t+1]+(pixels[c+1]*0.45f-texels[t+1])*a/255f);texels[t+2]=(byte)(texels[t+2]+(pixels[c+2]*0.45f-texels[t+2])*a/255f);
      texels[t+3]=(byte)(pixels[c]*a/255);texels[t+4]=(byte)(pixels[c+1]*a/255);texels[t+5]=(byte)(pixels[c+2]*a/255);
    }
  }
  /*
   * Fläche der eigenen Augen (Fix 0.57): dort, wo die eingebauten LED-Gesichter leuchten, mit etwas Rand. Früher galt das ganze
   * dunkle Visier im Ausschnitt; das reicht über die sichtbare Scheibe hinaus und verschob eigene Augen nach rechts unten.
   */
  void LearnFaceArea(){
    int w=box.Width,h=box.Height;vx0=w;vy0=h;vx1=0;vy1=0;
    foreach(var patch in patches.Values){if(patch.Length!=w*2*h*3)continue;
      for(int y=0;y<h;y++)for(int x=0;x<w;x++){int e=(y*w*2+x)*3+w*3;if(visor[y*w+x]&&patch[e]+patch[e+1]+patch[e+2]>90&&patch[e+2]>patch[e+1]){vx0=Math.Min(vx0,x);vx1=Math.Max(vx1,x);vy0=Math.Min(vy0,y);vy1=Math.Max(vy1,y);}}}
    if(vx1<=vx0||vy1<=vy0){vx0=w/5;vx1=w*4/5;vy0=h/5;vy1=h*4/5;}
    int mx=Math.Max(2,(vx1-vx0)/8),my=Math.Max(2,(vy1-vy0)/14);vx0=Math.Max(0,vx0-mx);vx1=Math.Min(w-1,vx1+mx);vy0=Math.Max(0,vy0-my);vy1=Math.Min(h-1,vy1+my);
  }
  public byte[] DefaultFacePixels(){
    byte[] data;if(faceProjection!=null&&leds.TryGetValue("idle",out data))return (byte[])data.Clone();
    var result=new byte[FaceW*FaceH*4];byte[] idle;int w=box.Width,h=box.Height;if(!patches.TryGetValue("idle",out idle))return result;
    if(visor==null)LearnVisor(idle,w,h);if(vx1<=vx0)LearnFaceArea();
    for(int y=0;y<FaceH;y++)for(int x=0;x<FaceW;x++){int px=Math.Max(0,Math.Min(w-1,vx1-(int)((y+0.5)*(vx1-vx0)/FaceH))),py=Math.Max(0,Math.Min(h-1,vy0+(int)((x+0.5)*(vy1-vy0)/FaceW)));if(!visor[py*w+px])continue;int e=(py*w*2+px+w)*3,o=(y*FaceW+x)*4;if(idle[e]+idle[e+1]+idle[e+2]<12)continue;result[o]=idle[e];result[o+1]=idle[e+1];result[o+2]=idle[e+2];result[o+3]=255;}return result;
  }
  /* Breite/Höhe eines Augen-Pixels auf der Figur: der Editor zeigt die Zellen genauso, damit Gemaltes passt. */
  public float FaceAspect{get{if(faceProjection!=null)return projectedAspect;if(vx1<=vx0)LearnFaceArea();return ((vy1-vy0)/(float)FaceW)/((vx1-vx0)/(float)FaceH);}}
  public Bitmap Extra(string name){if(UsesCustom(name))return null;Bitmap b;return extras.TryGetValue(name,out b)?b:null;}

  /* Satin-Metall-Profil: weniger diffuses Licht, erhaltene Haupt-/Rand-/Fülllichter; Farben linear. */
  static float Lin(int c){return Linear[c];}
  static readonly float[] Sky={Lin(0xe6),Lin(0xdc),Lin(0xff)},Ground={Lin(0x3a),Lin(0x30),Lin(0x50)};
  const float HemiI=0.90f,Exposure=1.12f,EmissiveI=1.8f;
  static readonly float[][] Lights={Light(2,3,4,0xff,0xff,0xff,2.9f),Light(-3,2,-3,0xa7,0x8b,0xfa,2.2f),Light(-3,0.5,3,0xff,0xe2,0xa8,1.04f)};
  static float[] Light(double x,double y,double z,int r,int g,int b,float i){double l=Math.Sqrt(x*x+y*y+z*z);return new[]{(float)(x/l),(float)(y/l),(float)(z/l),Lin(r)*i,Lin(g)*i,Lin(b)*i};}
  /* Umgebungslicht (RoomEnvironment, Stärke 0.255) als gleichmäßiger Anteil. */
  public float Ambient=0.18f,EnvSpec=1.25f;
  public FigureEffects Effects=new FigureEffects();

  /* Kamera: Blickwinkel 22°, Position (0, 0.1, 5.6) auf den Ursprung; Ausschnitt wie sheet.py (CROP 6,70,378,312 von 384). */
  const double Fov=22,CamY=0.1,CamZ=5.6,Shot=384,CropX=6,CropY=70,CropW=372,CropH=242,Lift=-0.635;
  /* yaw/pitch in Grad: Drehung wie pivot.rotation.set(pitch, yaw, 0) in index.html. */
  public Bitmap Render(double yawDeg,double pitchDeg){
    int effectKey;unchecked{effectKey=Effects.Finish;effectKey=effectKey*31+Effects.Roughness;effectKey=effectKey*31+Effects.Metal;effectKey=effectKey*31+Effects.Brightness;effectKey=effectKey*31+Effects.Contrast;effectKey=effectKey*31+Effects.Saturation;effectKey=effectKey*31+Effects.Glow;effectKey=effectKey*31+Effects.Rim;effectKey=effectKey*31+Ambient.GetHashCode();effectKey=effectKey*31+EnvSpec.GetHashCode();effectKey=effectKey*31+(Cull?1:0);}
    bool reuse=geometryReady&&strokes.Count==0&&cachedYaw==yawDeg&&cachedPitch==pitchDeg&&cachedEffects==effectKey;
    bool shadeAll=!reuse||cachedSurface!=surfaceVersion,shadePaint=reuse&&!shadeAll&&paintChanged;
    double yaw=yawDeg*Math.PI/180,pitch=pitchDeg*Math.PI/180,cy=Math.Cos(yaw),sy_=Math.Sin(yaw),cp=Math.Cos(pitch),sp=Math.Sin(pitch);
    double camLen=Math.Sqrt(CamY*CamY+CamZ*CamZ),zy=CamY/camLen,zz=CamZ/camLen;/* z-Achse der Kamera; x-Achse = (1,0,0); y-Achse = (0, zz, -zy) */
    double focal=1/Math.Tan(Fov*Math.PI/360),scaleX=W/CropW,scaleY=H/CropH;
    viewCy=cy;viewSy=sy_;viewCp=cp;viewSp=sp;Parts();foreach(var style in styles)if(style!=null&&HasAtlas(style.Atlas)&&atlases[style.Atlas]==null)using(var input=new MemoryStream(atlasFiles[style.Atlas]))atlases[style.Atlas]=Rgb(input);
    if(!reuse)for(int i=0;i<vertices;i++){
      double x=pos[i*3],y=pos[i*3+1]+Lift,z=pos[i*3+2];
      /* Erst um y (yaw), dann um x (pitch). */
      double x1=x*cy+z*sy_,z1=-x*sy_+z*cy,y2=y*cp-z1*sp,z2=y*sp+z1*cp;
      double nx=nrm[i*3],ny=nrm[i*3+1],nz=nrm[i*3+2];double nx1=nx*cy+nz*sy_,nz1=-nx*sy_+nz*cy,ny2=ny*cp-nz1*sp,nz2=ny*sp+nz1*cp;
      double dx=x1,dy=y2-CamY,dz=z2-CamZ;double xc=dx,yc=dy*zz-dz*zy,zc=dy*zy+dz*zz;
      double px=(xc/-zc*focal+1)/2*Shot,py=(1-yc/-zc*focal)/2*Shot;
      sx[i]=(float)((px-CropX)*scaleX);sy[i]=(float)((py-CropY)*scaleY);sz[i]=(float)-zc;
      /* Zur Kamera zeigende Seite beleuchten (beidseitiges Material). */
      double vx=-dx,vy=-dy,vz=-dz,vl=Math.Sqrt(vx*vx+vy*vy+vz*vz);vx/=vl;vy/=vl;vz/=vl;
      vvx[i]=(float)vx;vvy[i]=(float)vy;vvz[i]=(float)vz;
      if(nx1*vx+ny2*vy+nz2*vz<0){nx1=-nx1;ny2=-ny2;nz2=-nz2;}
      double w=0.5*ny2+0.5;float hr=(float)((Ground[0]+(Sky[0]-Ground[0])*w)*HemiI),hg=(float)((Ground[1]+(Sky[1]-Ground[1])*w)*HemiI),hb=(float)((Ground[2]+(Sky[2]-Ground[2])*w)*HemiI);
      double r=Math.Max(0.24,Math.Min(0.42,rough[i]*0.5));
      int material=Effects.Finish;int vertexPart=FinePart(uv[i*2],uv[i*2+1]);var vertexStyle=vertexPart>0?EffectiveStyle(vertexPart):null;
      if(material==0&&vertexStyle!=null)material=vertexStyle.Finish;
      if(material>0&&material<FinishRough.Length)r=FinishRough[material];
      if(Effects.Roughness>=0)r=0.1+Effects.Roughness*0.0085;
      vrough[i]=(float)r;float facingNow=(float)Math.Max(0,Math.Min(1,nx1*vx+ny2*vy+nz2*vz));facing[i]=facingNow;edgeLight[i]=(float)Math.Pow(1-facingNow,3);
      /*
       * Die drei Lichter beleuchten nur die Grundfarbe. Glanz kommt allein aus der Umgebung (wie bisher abgestimmt):
       * Spiegelungen der Punktlichter gaben auf dem goldenen Original rosa Flecken, die die Vorlage nicht hat.
       */
      foreach(var l in Lights){double nl=nx1*l[0]+ny2*l[1]+nz2*l[2];if(nl<=0)continue;hr+=(float)(l[3]*nl);hg+=(float)(l[4]*nl);hb+=(float)(l[5]*nl);}
      float m=Math.Max(0.82f,metal[i]);vm[i]=m;
      er[i]=(float)(hr/Math.PI)+Ambient;eg[i]=(float)(hg/Math.PI)+Ambient;eb[i]=(float)(hb/Math.PI)+Ambient;
      double nvEnv=Math.Max(0,nx1*vx+ny2*vy+nz2*vz),rx=2*nvEnv*nx1-vx,ry=2*nvEnv*ny2-vy,rz=2*nvEnv*nz2-vz;
      double strip=Math.Exp(-Math.Pow((rx-0.32)/0.22,2))*0.9+Math.Exp(-Math.Pow((rx+0.72)/0.13,2))*0.6;
      double top=Math.Max(0,ry)*0.28,fresnel=Math.Pow(1-nvEnv,5)*0.32;
      float env=(float)(EnvSpec*(0.13+strip+top+fresnel)*(1-r*0.45));
      qr[i]=env*0.91f;qg[i]=env*0.94f;qb[i]=env*(float)(1.02+Math.Max(0,-rz)*0.08);
    }
    /* Bild in waagerechte Streifen teilen; jeder Kern zeichnet seinen Streifen. */
    int bands=Math.Max(1,Math.Min(4,Environment.ProcessorCount-1));
    if(paintSample==null)paintSample=new int[W*H];
    System.Threading.Tasks.Parallel.For(0,bands,k=>{
      int top=H*k/bands,bottom=H*(k+1)/bands;
      if(!reuse){for(int i=top*W;i<bottom*W;i++){depth[i]=float.MaxValue;tri[i]=-1;}for(int t=0;t<index.Length;t+=3)Triangle(t,top,bottom-1);}
      /* Erst sichtbare Dreiecke bestimmen, dann jedes Pixel nur einmal schattieren. */
      if(shadeAll||shadePaint)for(int p=top*W;p<bottom*W;p++){int t=tri[p];covered[p]=t>=0;if(t<0)continue;int a=index[t],b=index[t+1],c=index[t+2];if(!reuse){float u=bw0[p]*uv[a*2]+bw1[p]*uv[b*2]+(1-bw0[p]-bw1[p])*uv[c*2],v=bw0[p]*uv[a*2+1]+bw1[p]*uv[b*2+1]+(1-bw0[p]-bw1[p])*uv[c*2+1];paintSample[p]=Math.Max(0,Math.Min(255,(int)(v*256)))*256+Math.Max(0,Math.Min(255,(int)(u*256)));}if(shadeAll||dirtyPaint[paintSample[p]])Shade(p,a,b,c,bw0[p],bw1[p]);}
    });
    DrawStrokes();
    /* 2×2 Abtastungen je Pixel: weiche Kanten, vormultipliertes Alpha. */
    if(shadeAll||shadePaint||strokes.Count>0)for(int y=0;y<OutH;y++)for(int x=0;x<OutW;x++){
      int n=0;float r=0,g=0,b=0;
      for(int j=0;j<SS;j++)for(int i=0;i<SS;i++){int p=(y*SS+j)*W+x*SS+i;if(!covered[p])continue;n++;r+=cr[p];g+=cg[p];b+=cb[p];}
      int o=y*OutW+x;if(n==0){output[o]=0;continue;}
      /* Tonemapping erst nach dem Mitteln: ein Viertel der Rechenarbeit, an Kanten kaum ein Unterschied. */
      float k=Effects.Brightness/(100f*n);r*=k;g*=k;b*=k;Grade(ref r,ref g,ref b);int al=n*255/(SS*SS);
      output[o]=(int)((uint)al<<24)|((Encode[Tone(r)]*al/255)<<16)|((Encode[Tone(g)]*al/255)<<8)|(Encode[Tone(b)]*al/255);
    }
    geometryReady=strokes.Count==0;cachedYaw=yawDeg;cachedPitch=pitchDeg;cachedSurface=surfaceVersion;cachedEffects=effectKey;paintChanged=false;Array.Clear(dirtyPaint,0,dirtyPaint.Length);
    var bitmap=new Bitmap(OutW,OutH,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
    var data=bitmap.LockBits(new Rectangle(0,0,OutW,OutH),System.Drawing.Imaging.ImageLockMode.WriteOnly,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
    System.Runtime.InteropServices.Marshal.Copy(output,0,data.Scan0,output.Length);bitmap.UnlockBits(data);
    return bitmap;
  }
  /* Tonemapping, Sättigung und Kontrast der Modell-Effekte: gleiche Rechnung für 3D und 2D. */
  void Grade(ref float r,ref float g,ref float b){
    Aces(ref r,ref g,ref b);
    float lum=r*0.2126f+g*0.7152f+b*0.0722f,sat=Effects.Saturation/100f,contrast=Effects.Contrast/100f;
    r=(lum+(r-lum)*sat-0.18f)*contrast+0.18f;g=(lum+(g-lum)*sat-0.18f)*contrast+0.18f;b=(lum+(b-lum)*sat-0.18f)*contrast+0.18f;
  }
  /* 2D-Ansichten: gleichmäßiges Licht von vorn, etwa so hell wie eine zur Kamera gedrehte matte Fläche im 3D-Bild. */
  const float FlatLight=1f;
  /* Farbwerte sind schon tonemapped und linear; hier nur in den LUT-Bereich. */
  static int Tone(float v){return v<=0?0:v>=1?4096:(int)(v*4096);}
  /* Rückseiten auslassen: die Hülle ist geschlossen, verdeckte Innenflächen sieht man nie. */
  public bool Cull=true;
  void Triangle(int t,int top,int bottom){
    int a=index[t],b=index[t+1],c=index[t+2];
    float ax=sx[a],ay=sy[a],bx=sx[b],by=sy[b],cx=sx[c],cy=sy[c];
    float area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.Abs(area)<1e-6f||(Cull&&area>0))return;
    int x0=Math.Max(0,(int)Math.Floor(Math.Min(ax,Math.Min(bx,cx)))),x1=Math.Min(W-1,(int)Math.Ceiling(Math.Max(ax,Math.Max(bx,cx))));
    int y0=Math.Max(top,(int)Math.Floor(Math.Min(ay,Math.Min(by,cy)))),y1=Math.Min(bottom,(int)Math.Ceiling(Math.Max(ay,Math.Max(by,cy))));
    if(x0>x1||y0>y1)return;
    float inv=1/area,za=sz[a],zb=sz[b],zc=sz[c];
    /* Kantenfunktionen schrittweise: je Pixel nach rechts nur eine Addition. */
    float s0x=-(cy-by)*inv,s1x=-(ay-cy)*inv;
    for(int y=y0;y<=y1;y++){float py=y+0.5f,px=x0+0.5f;
      float w0=((bx-px)*(cy-py)-(by-py)*(cx-px))*inv,w1=((cx-px)*(ay-py)-(cy-py)*(ax-px))*inv;int p=y*W+x0;
      for(int x=x0;x<=x1;x++,p++,w0+=s0x,w1+=s1x){
        float w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;
        float z=w0*za+w1*zb+w2*zc;if(z>=depth[p])continue;depth[p]=z;tri[p]=t;bw0[p]=w0;bw1[p]=w1;
      }
    }
  }
  /*
   * 3D-Striche (seit 0.56, Idee nach anderen Desktop-Begleitern): freie Linien im Modellraum, etwa Schnurrhaare.
   * Sie drehen sich mit der Figur und verdecken sich korrekt mit ihr (Tiefenpuffer). Nur Zahlen, gespeichert in figure-paint.json.
   */
  /*
   * Effekte je Strich: 0 keiner, 1 Leuchten, 2 Wackeln, 3 Regenbogen, 4 Funkeln (0.56), seit 0.57 auch 5 Pulsieren, 6 Lauflicht,
   * 7 Feuer, 8 Flackern, 9 Verlauf, 10 Schweben. Dazu je Strich Stärke und Tempo (1–10), Form (0 gleich, 1 spitz, 2 Tropfen)
   * und eine zweite Farbe für Verlauf/Feuer/Lauflicht. Nur Darstellung, Zeit aus Time; Nummern nur anhängen.
   */
  public static readonly string[] StrokeEffects={"Keiner","Leuchten","Wackeln","Regenbogen","Funkeln","Pulsieren","Lauflicht","Feuer","Flackern","Verlauf","Schweben"};
  public static readonly string[] StrokeShapes={"Gleich","Spitz","Tropfen"};
  public sealed class Stroke3D{public Color Color,Color2;public bool HasColor2;public int Width,Effect,Strength=5,Speed=5,Shape;public List<float> Points=new List<float>();
    public Stroke3D Clone(){var s=(Stroke3D)MemberwiseClone();s.Points=new List<float>(Points);return s;}}
  /* Sekunden für Strich-Effekte; die Figur setzt sie je Bild, im Sparmodus bleibt sie stehen. */
  public double Time;
  public bool Animated{get{return strokes.Any(x=>x.Effect>0&&x.Effect!=9);}}
  public const int MaxStrokes=64,MaxStrokePoints=256,MaxTotalPoints=4096;public const float StrokeRange=3f;
  List<Stroke3D> strokes=new List<Stroke3D>();
  public List<Stroke3D> Strokes{get{return strokes.Select(x=>x.Clone()).ToList();}}
  public void SetStrokes(List<Stroke3D> list){geometryReady=false;strokes=list==null?new List<Stroke3D>():list.Select(x=>x.Clone()).ToList();}
  double viewCy=1,viewSy,viewCp=1,viewSp;
  /* Modellpunkt → Bildpunkt (interne Abtastung) und Tiefe; wie Render(). */
  bool Project(float x,float y,float z,out float px,out float py,out float depthOut){
    double yy=y+Lift,x1=x*viewCy+z*viewSy,z1=-x*viewSy+z*viewCy,y2=yy*viewCp-z1*viewSp,z2=yy*viewSp+z1*viewCp;
    double camLen=Math.Sqrt(CamY*CamY+CamZ*CamZ),zy=CamY/camLen,zz=CamZ/camLen,focal=1/Math.Tan(Fov*Math.PI/360);
    double dx=x1,dy=y2-CamY,dz=z2-CamZ,xc=dx,yc=dy*zz-dz*zy,zc=dy*zy+dz*zz;
    px=0;py=0;depthOut=(float)-zc;if(-zc<0.1)return false;
    px=(float)(((xc/-zc*focal+1)/2*Shot-CropX)*(W/CropW));py=(float)(((1-yc/-zc*focal)/2*Shot-CropY)*(H/CropH));return true;
  }
  /* Bildpunkt (Ausgabepixel) → Modellpunkt in Tiefe depthIn; Umkehrung von Project. */
  public float[] Unproject(float outX,float outY,float depthIn){
    double camLen=Math.Sqrt(CamY*CamY+CamZ*CamZ),zy=CamY/camLen,zz=CamZ/camLen,focal=1/Math.Tan(Fov*Math.PI/360);
    double px=outX*SS/(W/CropW)+CropX,py=outY*SS/(H/CropH)+CropY,zc=-depthIn;
    double xc=(px/Shot*2-1)*depthIn/focal,yc=(1-py/Shot*2)*depthIn/focal;
    double dx=xc,dy=yc*zz+zc*zy,dz=-yc*zy+zc*zz,x1=dx,y2=dy+CamY,z2=dz+CamZ;
    double yy=y2*viewCp+z2*viewSp,z1=-y2*viewSp+z2*viewCp,x=x1*viewCy-z1*viewSy,z=x1*viewSy+z1*viewCy;
    return new[]{(float)x,(float)(yy-Lift),(float)z};
  }
  /* Tiefe der Modelloberfläche unter einem Ausgabepixel (für den Anfang eines 3D-Strichs); NaN = kein Modell. */
  public float SurfaceDepth(float outX,float outY){int px=(int)(outX*SS),py=(int)(outY*SS);if(px<0||py<0||px>=W||py>=H)return float.NaN;int p=py*W+px;return tri[p]>=0?depth[p]:float.NaN;}
  /* Nächster Strich zu einem Ausgabepixel (für den Radierer); -1 = keiner in Reichweite. */
  public int StrokeAt(float outX,float outY,float reach){
    int best=-1;float bestD=reach*SS;
    for(int k=0;k<strokes.Count;k++){var pts=strokes[k].Points;for(int i=0;i+2<pts.Count;i+=3){float px,py,d;if(!Project(pts[i],pts[i+1],pts[i+2],out px,out py,out d))continue;float dd=(float)Math.Sqrt((px-outX*SS)*(px-outX*SS)+(py-outY*SS)*(py-outY*SS));if(dd<bestD){bestD=dd;best=k;}}}
    return best;
  }
  public void RemoveStroke(int k){if(k>=0&&k<strokes.Count)strokes.RemoveAt(k);}
  public bool AddStroke(Stroke3D stroke){
    if(stroke==null||stroke.Points.Count<6||strokes.Count>=MaxStrokes)return false;
    int total=strokes.Sum(x=>x.Points.Count/3);if(total+stroke.Points.Count/3>MaxTotalPoints)return false;
    strokes.Add(stroke.Clone());return true;
  }
  static Color Mix(Color a,Color b,float t){t=Math.Max(0,Math.Min(1,t));return Color.FromArgb(255,(int)(a.R+(b.R-a.R)*t),(int)(a.G+(b.G-a.G)*t),(int)(a.B+(b.B-a.B)*t));}
  static float Thick(int shape,float f){if(shape==1)return Math.Max(0.15f,1-f*0.85f);if(shape==2)return 0.35f+1.1f*(float)Math.Sin(Math.PI*Math.Max(0,Math.Min(1,f)));return 1;}
  /* Striche als runde Röhren: Kreisstempel mit Tiefentest, einfache Wölbung als Licht, dazu der gewählte Effekt. */
  void DrawStrokes(){
    if(strokes.Count==0)return;var L=Linear;
    double focal=1/Math.Tan(Fov*Math.PI/360);
    foreach(var stroke in strokes){
      var pts=stroke.Points;int n=pts.Count/3;if(n<2)continue;
      float str=Math.Max(1,Math.Min(10,stroke.Strength))/5f,time=(float)Time*(0.3f+Math.Max(1,Math.Min(10,stroke.Speed))*0.14f);int fx=stroke.Effect;
      Color c2=stroke.HasColor2?stroke.Color2:fx==7?Color.FromArgb(255,230,80):Color.White;
      /* Wackeln: Punkte schwingen, zur Spitze hin stärker; Feuer züngelt nach oben; Schweben hebt den ganzen Strich. */
      var moved=new float[pts.Count];for(int i=0;i<pts.Count;i++)moved[i]=pts[i];
      if(fx==2)for(int i=1;i<n;i++){float f=i/(float)(n-1),amp=0.05f*f*f*str;moved[i*3+1]+=amp*(float)Math.Sin(time*4.2+i*0.35);moved[i*3]+=amp*0.4f*(float)Math.Sin(time*3.1+i*0.5+1.3);}
      if(fx==7)for(int i=1;i<n;i++){float f=i/(float)(n-1);moved[i*3+1]+=0.025f*str*f*(float)(0.6+0.4*Math.Sin(time*9+i*1.7));moved[i*3]+=0.012f*str*f*(float)Math.Sin(time*13+i*2.3);}
      if(fx==10){float lift=0.03f*str*(float)Math.Sin(time*2.2);for(int i=0;i<n;i++)moved[i*3+1]+=lift;}
      float flicker=1;if(fx==8){int seed=(int)(time*12)*7919+stroke.Width*31+n*17;seed=(seed^(seed>>13))*1274126177;flicker=((seed>>8)&7)<2?0.15f:1f;}
      for(int i=0;i<n-1;i++){
        float ax,ay,ad,bx,by,bd;if(!Project(moved[i*3],moved[i*3+1],moved[i*3+2],out ax,out ay,out ad)||!Project(moved[i*3+3],moved[i*3+4],moved[i*3+5],out bx,out by,out bd))continue;
        float along=i/(float)Math.Max(1,n-2);
        Color c=stroke.Color;
        if(fx==3){float h,sa,v;ColorField.ToHsv(c,out h,out sa,out v);c=ColorField.FromHsv((float)((h+time*90+i*12*str)%360+360)%360,Math.Max(0.65f,sa),Math.Max(0.85f,v));}
        if(fx==9||fx==7)c=Mix(c,c2,fx==7?Math.Min(1,along*1.2f+0.15f*(float)Math.Sin(time*11+i)):along);
        float cr0=L[c.R],cg0=L[c.G],cb0=L[c.B],glow=0;
        if(fx==1)glow=(0.9f+0.5f*(float)Math.Sin(time*3.0))*str;
        if(fx==4){int seed=(int)(time*7)*7919+i*104729+stroke.Width*31;seed=(seed^(seed>>13))*1274126177;if(((seed>>8)&15)==0)glow=3f*str;}
        if(fx==6){float phase=(float)((time*0.6)%1.0),d=Math.Abs(along-phase);d=Math.Min(d,1-d);if(d<0.12f){glow=(1-d/0.12f)*2.4f*str;float k=1-d/0.12f;cr0+=(L[c2.R]-cr0)*k;cg0+=(L[c2.G]-cg0)*k;cb0+=(L[c2.B]-cb0)*k;}}
        if(fx==7)glow=1.1f*str;
        if(fx==8)glow=flicker*1.3f*str;
        if(fx==8&&flicker<1){cr0*=0.35f;cg0*=0.35f;cb0*=0.35f;}
        float world=stroke.Width*0.0045f;
        /* Form: spitz läuft zum Ende aus, Tropfen ist in der Mitte am dicksten. */
        float sa0=Thick(stroke.Shape,i/(float)(n-1)),sb0=Thick(stroke.Shape,(i+1)/(float)(n-1));
        if(fx==5){float pulse=1+0.35f*str*(float)Math.Sin(time*4.5-i*0.3);sa0*=pulse;sb0*=pulse;}
        float ra=(float)(world*sa0*focal*Shot/2/ad*(W/CropW)),rb=(float)(world*sb0*focal*Shot/2/bd*(W/CropW));
        float len=(float)Math.Sqrt((bx-ax)*(bx-ax)+(by-ay)*(by-ay));int steps=Math.Max(1,(int)Math.Ceiling(len/Math.Max(0.5f,Math.Min(ra,rb)*0.5f)));
        for(int s=0;s<=steps;s++){
          float f=s/(float)steps,cx=ax+(bx-ax)*f,cy=ay+(by-ay)*f,cz=ad+(bd-ad)*f-0.01f,r=Math.Max(0.7f,ra+(rb-ra)*f);
          /* Leuchten/Funkeln: weicher Schein um die Röhre, nur auf der Figur selbst (Hintergrund bleibt durchsichtig), ohne Tiefe zu schreiben. */
          if(glow>0){float halo=r*(fx==4?3.2f:2.6f);
            for(int y=Math.Max(0,(int)(cy-halo));y<=Math.Min(H-1,(int)(cy+halo));y++)for(int x=Math.Max(0,(int)(cx-halo));x<=Math.Min(W-1,(int)(cx+halo));x++){
              float dx=(x+0.5f-cx)/halo,dy=(y+0.5f-cy)/halo,q=dx*dx+dy*dy;if(q>1)continue;int p=y*W+x;if(!covered[p]||cz>depth[p]+0.05f)continue;
              float k=(1-q)*(1-q)*0.06f*glow;cr[p]+=cr0*k;cg[p]+=cg0*k;cb[p]+=cb0*k;}}
          for(int y=Math.Max(0,(int)(cy-r));y<=Math.Min(H-1,(int)(cy+r));y++)for(int x=Math.Max(0,(int)(cx-r));x<=Math.Min(W-1,(int)(cx+r));x++){
            float dx=(x+0.5f-cx)/r,dy=(y+0.5f-cy)/r,q=dx*dx+dy*dy;if(q>1)continue;int p=y*W+x;
            float nz=(float)Math.Sqrt(1-q),z=cz-nz*r*0.002f;if(z>=depth[p])continue;
            float shade=0.35f+0.75f*nz+Math.Max(0,-dx*0.5f-dy*0.5f)*0.35f+glow*0.8f,spec=(float)Math.Pow(Math.Max(0,nz*0.8f-dx*0.3f-dy*0.4f),18)*0.6f;
            depth[p]=z;tri[p]=-1;covered[p]=true;cr[p]=cr0*shade+spec;cg[p]=cg0*shade+spec;cb[p]=cb0*shade+spec;
          }
        }
      }
    }
  }
  public const int PaintSize=256;
  byte[] paint=new byte[PaintSize*PaintSize*4];
  /* Teil je Bemalungs-Texel (0 = überall): Pinsel mit Teilwahl enden so genau an der Teilkante der 1024er-Textur (seit 0.57). */
  byte[] paintPart=new byte[PaintSize*PaintSize];bool[] touched=new bool[PaintSize*PaintSize];
  public byte[] PaintData{get{return (byte[])paint.Clone();}}
  public byte[] PaintParts{get{return (byte[])paintPart.Clone();}}
  public void SetPaint(byte[] data){SetPaint(data,null);}
  public void SetPaint(byte[] data,byte[] parts){
    if(data==null||data.Length!=PaintSize*PaintSize*4)throw new InvalidDataException("Ungültige Bemalung.");
    if(parts!=null&&parts.Length!=PaintSize*PaintSize)throw new InvalidDataException("Ungültige Teilmaske.");
    surfaceVersion++;paint=(byte[])data.Clone();paintPart=new byte[PaintSize*PaintSize];if(parts!=null)for(int i=0;i<parts.Length;i++)paintPart[i]=parts[i]<PartNames.Length?parts[i]:(byte)0;
  }
  /* Neuer Pinselzug: jeder Texel nimmt die Deckkraft je Zug nur einmal an (sonst wird halbe Deckkraft sofort voll). */
  public void BeginStroke(){Array.Clear(touched,0,touched.Length);}

  /*
   * Teile der Figur (seit 0.57), einmal aus Textur, Leuchten und Lage im Modell bestimmt. 0 = Visier-Gesicht, nie bemalbar.
   * Die Nummern stehen in figure-paint.json und Design-Dateien: nur anhängen, nie umnummerieren.
   */
  public static readonly string[] PartNames={"Alles","Gold","Platten","Ohren","Kamm","Seitenringe","Leuchten","Fugen","Visierglas","Stirnrahmen","Kinnschutz","Linkes Ohr","Rechtes Ohr","Rückenschale","Gesicht","Gehäuse","Gesichtslicht","Ohrlicht links","Ohrlicht rechts","Zierleisten hinten","Gehäuselicht"};
  public const int PartGlow=6;
  byte[] partMap;readonly float[] partLum=new float[PartNames.Length],partEm=new float[PartNames.Length];
  static byte Classify(int r,int g,int b,int glow,float x,float y,float z){
    float ax=Math.Abs(x),rad=(float)Math.Sqrt(x*x+(y-0.63f)*(y-0.63f)+z*z),lum=(r+g+b)/3f;bool gold=r>g+12&&g>b+4&&r>48;
    /* Seit 0.58.1: Ring hinten, Kamm vorn und Ohransatz nach Lage, dunkles oder abgenutztes Gold bleibt im Teil (wie fit_designs.classify). */
    bool warm=r>g+5&&g>=b&&r>b+8&&r>24;float disc=(float)Math.Sqrt(x*x+(y-0.61f)*(y-0.61f));
    bool ring=z<-0.3f&&disc>0.125f&&disc<(ax<0.22f?0.37f:0.5f);
    bool side=ax>0.5f&&rad<0.72f&&Math.Sqrt((y-0.61f)*(y-0.61f)+(z-0.15f)*(z-0.15f))<0.19f;
    if(glow>60)return (byte)(ax>0.45f&&rad>0.7f?(x<0?17:18):z>0.3f&&ax<0.45f?16:20);
    if(ax>0.45f&&rad>0.7f||!side&&ax>0.45f&&z<0.2f&&rad>0.655f)return (byte)(x<0?11:12);
    if(side)return 5;
    if(warm&&ring)return 19;
    if(gold&&ax<0.22f&&(y>1.05f||z<-0.45f&&!ring||z>0f&&y>0.955f))return 4;
    if(gold)return (byte)(z>0.25f&&ax<0.5f?(y>0.65f?9:10):19);
    if(lum<34&&z>0.3f&&ax<0.48f&&y>0.3f&&y<0.9f)return (byte)(ax<0.3f&&z>0.55f?0:8);
    if(lum<16)return 7;
    return (byte)(z<-0.15f?13:2);
  }
  /* Gespeicherte IDs 1–8 behalten ihre Bedeutung; neue Flächen erben alte Materialien. */
  static int ParentPart(int k){return k==9||k==10||k==19?1:k==11||k==12?3:k==13?2:k>=16&&k<=18||k==20?6:0;}
  public static bool PartMatches(int selection,int actual){
    if(actual<=0)return false;if(selection==0||selection==actual)return true;
    if(selection==14)return actual==9||actual==10||actual==8||actual==16;
    if(selection==15)return actual==19||actual==2||actual==13||actual==4||actual==5||actual==20||actual==7;
    if(selection==3&&(actual==17||actual==18))return true;
    return ParentPart(actual)==selection;
  }
  /* Mehrfachauswahl im Malstudio (ab 0.67): ein Teil gehört dazu, wenn eine der gewählten Kennungen passt. */
  public static bool PartMatches(int[] selection,int actual){if(selection==null||selection.Length==0)return PartMatches(0,actual);for(int i=0;i<selection.Length;i++)if(PartMatches(selection[i],actual))return true;return false;}
  public byte[] PartMap{get{return Parts();}}
  byte[] Parts(){
    if(partMap!=null)return partMap;var map=new byte[tex*tex];var shineMap=new bool[tex*tex];
    for(int t=0;t<index.Length;t+=3){
      int a=index[t],b=index[t+1],c=index[t+2];
      float ax=uv[a*2]*tex,ay=uv[a*2+1]*tex,bx=uv[b*2]*tex,by=uv[b*2+1]*tex,cx=uv[c*2]*tex,cy=uv[c*2+1]*tex;
      float area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.Abs(area)<1e-6f)continue;float inv=1/area;
      int x0=Math.Max(0,(int)Math.Floor(Math.Min(ax,Math.Min(bx,cx)))),x1=Math.Min(tex-1,(int)Math.Ceiling(Math.Max(ax,Math.Max(bx,cx))));
      int y0=Math.Max(0,(int)Math.Floor(Math.Min(ay,Math.Min(by,cy)))),y1=Math.Min(tex-1,(int)Math.Ceiling(Math.Max(ay,Math.Max(by,cy))));
      for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
        int q=y*tex+x;if(map[q]!=0)continue;bool inBox=box.Contains(x,y);
        float px=x+0.5f,py=y+0.5f,w0=((bx-px)*(cy-py)-(by-py)*(cx-px))*inv,w1=((cx-px)*(ay-py)-(cy-py)*(ax-px))*inv,w2=1-w0-w1;
        if(w0<-0.02f||w1<-0.02f||w2<-0.02f)continue;
        int o=q*6;
        /*
         * Im Gesichtsfeld der Textur liegen auch Stirnrahmen und Kinnschutz (seit 0.58.1): gesperrt ist nur der
         * Visier-Umriss aus dem Grundgesicht (LearnVisor), der Rahmen daneben wird wie überall eingeteilt.
         */
        if(inBox){
          if(visor==null){byte[] idle;if(patches.TryGetValue("idle",out idle)&&idle.Length==box.Width*2*box.Height*3)LearnVisor(idle,box.Width,box.Height);}
          if(visor==null){int r0=texels[o],g0=texels[o+1],b0=texels[o+2];map[q]=(byte)(r0>g0+15&&g0>b0+6&&r0>95?10:0);continue;}
          if(visor[(y-box.Top)*box.Width+x-box.Left]){map[q]=0;continue;}
        }
        /* Goldgelbe Stellen im Leuchtbild sind eingebackener Glanz auf Gold (etwa vorn auf der Finne), keine LED. */
        int er0=texels[o+3],eg0=texels[o+4],eb0=texels[o+5];bool shine=er0>eb0+25&&eg0>eb0+25;shineMap[q]=shine;
        map[q]=Classify(texels[o],texels[o+1],texels[o+2],shine?0:er0+eg0+eb0,w0*pos[a*3]+w1*pos[b*3]+w2*pos[c*3],w0*pos[a*3+1]+w1*pos[b*3+1]+w2*pos[c*3+1],w0*pos[a*3+2]+w1*pos[b*3+2]+w2*pos[c*3+2]);
      }
    }
    /* Dunkle Schattenflecken mitten im Gold (gebackenes Licht) zählen zum Gold, sonst entstehen Inseln beim Einfärben. */
    var fixedMap=(byte[])map.Clone();
    for(int y=3;y<tex-3;y++)for(int x=3;x<tex-3;x++){int q=y*tex+x;if(map[q]!=8&&map[q]!=7&&map[q]!=2)continue;int gold=0,all=0,g9=0,g10=0,g19=0;
      for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){int k=map[q+j*tex+i];if(k==0)continue;all++;if(PartMatches(1,k)){gold++;if(k==9)g9++;else if(k==10)g10++;else g19++;}}
      if(all>0&&gold*10>=all*6)fixedMap[q]=(byte)(g9>=g10&&g9>=g19?9:g10>=g19?10:19);}
    map=fixedMap;
    /* Ränder der Glanzstellen (schwächeres, rötliches Leuchten) gehören zur Fläche drumherum, nicht zu den Lichtern. */
    fixedMap=(byte[])map.Clone();
    for(int y=2;y<tex-2;y++)for(int x=2;x<tex-2;x++){int q=y*tex+x;if(!PartMatches(PartGlow,map[q]))continue;bool near=false;
      for(int j=-2;j<=2&&!near;j++)for(int i=-2;i<=2;i++)if(shineMap[q+j*tex+i]){near=true;break;}
      if(!near)continue;var votes=new int[PartNames.Length];int best=0;
      for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){int yy=y+j,xx=x+i;if(yy<0||xx<0||yy>=tex||xx>=tex)continue;int k=map[yy*tex+xx];if(k>0&&!PartMatches(PartGlow,k)){votes[k]++;if(votes[k]>votes[best])best=k;}}
      if(best>0)fixedMap[q]=(byte)best;}
    map=fixedMap;
    var lum=new double[PartNames.Length];var em=new double[PartNames.Length];var count=new int[PartNames.Length];var L=Linear;
    for(int q=0;q<map.Length;q++){int k=map[q];if(k==0)continue;int o=q*6;lum[k]+=L[texels[o]]*0.2126+L[texels[o+1]]*0.7152+L[texels[o+2]]*0.0722;em[k]+=L[texels[o+3]]*0.2126+L[texels[o+4]]*0.7152+L[texels[o+5]]*0.0722;count[k]++;}
    for(int k=1;k<PartNames.Length;k++){partLum[k]=count[k]>0?(float)(lum[k]/count[k]):0;partEm[k]=count[k]>0?(float)(em[k]/count[k]):0;}
    return partMap=map;
  }
  /* Teil unter einem Ausgabepixel der letzten Ansicht (0 = keins/Visier). */
  public int PartAt(float outX,float outY){
    int px=(int)(outX*SS),py=(int)(outY*SS);if(px<0||py<0||px>=W||py>=H)return 0;int q=py*W+px,t=tri[q];if(t<0)return 0;
    int a=index[t],b=index[t+1],c=index[t+2];float w0=bw0[q],w1=bw1[q],w2=1-w0-w1;
    return FinePart(w0*uv[a*2]+w1*uv[b*2]+w2*uv[c*2],w0*uv[a*2+1]+w1*uv[b*2+1]+w2*uv[c*2+1]);
  }
  int FinePart(float u,float v){var map=Parts();int x=Math.Max(0,Math.Min(tex-1,(int)(u*tex))),y=Math.Max(0,Math.Min(tex-1,(int)(v*tex)));return map[y*tex+x];}

  /*
   * Muster (seit 0.57): nahtlose 256er-Texturen aus dem Modellpaket (pattern-<id>.jpg, per Bildgenerator erzeugt).
   * Sie liegen dreiseitig im Modellraum auf der Figur, unabhängig vom Zuschnitt der Original-Textur. Ids nur anhängen.
   */
  public static readonly string[] PatternIds={"carbon","hex","cyber","kaiju","lava","dragon","shadow","anime","sakura","tone","camo","galaxy","holo","ice","tiger","brushed","carbon-weave"};
  public static readonly string[] PatternNames={"Carbon","Waben","Cyber","Kaiju","Lava","Drache","Schatten","Anime","Sakura","Manga","Tarnung","Galaxie","Holo","Eis","Tiger","Gebürstet","Carbon Gewebe"};
  static readonly bool[] PatternGlows={false,false,true,true,true,false,true,false,false,false,false,true,false,false,false,false,false};
  public static readonly string[] AtlasIds={"cyber","kaiju","shadow","anime","sakura","tone","lava","dragon","ice","galaxy","holo","tiger","carbon","camo","hex","cyber-v2","kaiju-v2","shadow-v2","anime-v2","sakura-v2","tone-v2","lava-v2","dragon-v2","ice-v2","galaxy-v2","holo-v2","tiger-v2","carbon-v2","camo-v2","hex-v2","abyss-v2","relic-v2","porcelain-v2","copper-v2","synth-v2","toxic-v2","scarab-v2","storm-v2","obsidian-v2","opal-v2","skull-v2","kaiju-v3","skull-v3","koi-v2","aurora-v2","candy-v2","reef-v2","prototype-v2","hoard-v2","prism-v2","damascus-v2","bloodmoon-v2","circuit-v2","wasteland-v2","marble-v2","sakura-night-v2","beast-v2"};
  const int AtlasSize=1024;readonly byte[][] atlases=new byte[AtlasIds.Length][],atlasFiles=new byte[AtlasIds.Length][];
  void LoadAtlas(string id,Stream stream){int k=Array.IndexOf(AtlasIds,id);if(k<0)return;using(var memory=new MemoryStream()){stream.CopyTo(memory);byte[] bytes=memory.ToArray();using(var input=new MemoryStream(bytes))using(var image=Image.FromStream(input))if(image.Width!=AtlasSize||image.Height!=AtlasSize)throw new InvalidDataException("Ungültiger Design-Atlas: "+id);atlasFiles[k]=bytes;}}
  public bool HasAtlas(int k){return k>=0&&k<atlases.Length&&atlasFiles[k]!=null;}
  public void SetPackAtlas(string id,byte[] bytes){surfaceVersion++;int k=Array.IndexOf(AtlasIds,id);if(k<15)throw new InvalidDataException("Unbekanntes Skin-Paket.");if(bytes==null){atlasFiles[k]=null;atlases[k]=null;return;}if(bytes.Length>1500000)throw new InvalidDataException("Skin-Paket zu groß.");using(var stream=new MemoryStream(bytes))LoadAtlas(id,stream);atlases[k]=null;}
  void SampleAtlas(int id,float u,float v,out float r,out float g,out float b){
    if(atlases[id]==null)using(var stream=new MemoryStream(atlasFiles[id]))atlases[id]=Rgb(stream);
    var data=atlases[id];float fx=Math.Max(0,Math.Min(AtlasSize-1,u*AtlasSize-0.5f)),fy=Math.Max(0,Math.Min(AtlasSize-1,v*AtlasSize-0.5f));int x=(int)fx,y=(int)fy,x1=Math.Min(AtlasSize-1,x+1),y1=Math.Min(AtlasSize-1,y+1);float ax=fx-x,ay=fy-y;
    r=g=b=0;for(int j=0;j<2;j++)for(int i=0;i<2;i++){int o=((j==0?y:y1)*AtlasSize+(i==0?x:x1))*3;float w=(i==0?1-ax:ax)*(j==0?1-ay:ay);r+=Linear[data[o]]*w;g+=Linear[data[o+1]]*w;b+=Linear[data[o+2]]*w;}
  }
  const int PatternSize=256;readonly float[][] patterns=new float[PatternIds.Length][];
  void LoadPattern(string id,Stream stream){
    int k=Array.IndexOf(PatternIds,id);if(k<0)return;var rgb=Rgb(stream);if(rgb.Length!=PatternSize*PatternSize*3)return;
    var lin=new float[rgb.Length];for(int i=0;i<rgb.Length;i++)lin[i]=Linear[rgb[i]];patterns[k]=lin;
  }
  /*
   * Carbon Gewebe (seit 0.97): eigenes Köpergewebe, im Code berechnet statt als Bild. Je Texel Helligkeit, Neigung u/v und
   * Rauheit. Die Neigung kippt die Fläche je Bildpunkt, dadurch wandert der Glanz wie auf echter Kohlefaser über die Fäden.
   */
  const int WeavePattern=16,WeaveThreads=8;static float[] weave;
  static float WeaveNoise(float x,float y,int w,int h,int seed){
    int ix=(int)x,iy=(int)y;float f=x-ix,g=y-iy;f=f*f*(3-2*f);g=g*g*(3-2*g);int x0=ix%w+seed,x1=(ix+1)%w+seed,y0=iy%h,y1=(iy+1)%h;
    float a=Hash(x0,y0),b=Hash(x1,y0),c=Hash(x0,y1),d=Hash(x1,y1);return (a+(b-a)*f)*(1-g)+(c+(d-c)*f)*g;
  }
  static double Bulge(double t){return Math.Sqrt(Math.Max(0,1-Math.Pow(Math.Abs(2*t-1),2.6)));}
  static float[] Weave(){
    if(weave!=null)return weave;
    const int S=PatternSize*2,mask=S-1;var height=new float[S*S];var tone=new float[S*S];var rough=new float[S*S];
    for(int y=0;y<S;y++)for(int x=0;x<S;x++){
      double u=(x+0.5)/S,v=(y+0.5)/S,px=u*WeaveThreads,py=v*WeaveThreads;int ix=(int)px,iy=(int)py;
      double bu=Bulge(px-ix),bv=Bulge(py-iy),warp=0.62*bu+0.42*Math.Cos(Math.PI/2*(py-ix-1)),weft=0.62*bv-0.42*Math.Cos(Math.PI/2*(iy-px));
      bool top=warp>weft;float across=(float)(top?u:v),along=(float)(top?v:u);
      double fiber=WeaveNoise(across*96,along*4,96,4,0)*0.6+WeaveNoise(across*160,along*8,160,8,500)*0.4;
      double gap=Math.Min(1,Math.Abs(warp-weft)/0.22);gap=gap*gap*(3-2*gap);
      double shade=((top?0.125:0.185)+0.02*Hash(top?ix:iy,top?900:901))*(0.72+0.56*fiber)*(0.35+0.65*gap)*(0.45+0.55*(top?bu:bv));
      int q=y*S+x;height[q]=(float)Math.Max(0,Math.Min(1,0.5+0.42*Math.Max(warp,weft)+0.02*(fiber-0.5)));tone[q]=Linear[(int)(shade*255+0.5)]*1.9f;rough[q]=(float)(0.30+0.12*fiber);
    }
    var data=new float[PatternSize*PatternSize*4];
    for(int y=0;y<S;y++)for(int x=0;x<S;x++){
      int l=(x-1)&mask,r=(x+1)&mask,o=((y-1)&mask)*S,m=y*S,n=((y+1)&mask)*S;
      float gu=(height[m+r]-height[m+l])*2+height[n+r]-height[n+l]+height[o+r]-height[o+l],gv=(height[n+x]-height[o+x])*2+height[n+r]-height[o+r]+height[n+l]-height[o+l];
      float su=-gu*2.2f,sv=gv*2.2f,length=(float)Math.Sqrt(su*su+sv*sv);if(length>2.7f){su*=2.7f/length;sv*=2.7f/length;}
      int p=((y/2)*PatternSize+x/2)*4;data[p]+=tone[m+x]/4;data[p+1]+=su/4;data[p+2]+=sv/4;data[p+3]+=rough[m+x]/4;
    }
    return weave=data;
  }
  void LoadWeave(){var q=Weave();var pat=new float[PatternSize*PatternSize*3];for(int i=0;i<pat.Length;i++)pat[i]=q[i/3*4];patterns[WeavePattern]=pat;}
  static readonly float[] StripLight=MakeStripLight();
  static float[] MakeStripLight(){var t=new float[2049];for(int i=0;i<=2048;i++){double rx=i/1024.0-1;t[i]=(float)(Math.Exp(-Math.Pow((rx-0.32)/0.22,2))*0.9+Math.Exp(-Math.Pow((rx+0.72)/0.13,2))*0.6);}return t;}
  static void SampleWeave(float u,float v,float w,ref float tone,ref float su,ref float sv,ref float rough){
    var d=weave;float fx=u*PatternSize,fy=v*PatternSize;int ix=(int)Math.Floor(fx),iy=(int)Math.Floor(fy);float ax=fx-ix,ay=fy-iy;const int mask=PatternSize-1;
    int x0=ix&mask,y0=iy&mask,x1=(x0+1)&mask,y1=(y0+1)&mask,a=(y0*PatternSize+x0)*4,b=(y0*PatternSize+x1)*4,c=(y1*PatternSize+x0)*4,e=(y1*PatternSize+x1)*4;
    float p=(1-ax)*(1-ay),q=ax*(1-ay),r=(1-ax)*ay,s=ax*ay;
    tone+=(d[a]*p+d[b]*q+d[c]*r+d[e]*s)*w;su=d[a+1]*p+d[b+1]*q+d[c+1]*r+d[e+1]*s;sv=d[a+2]*p+d[b+2]*q+d[c+2]*r+d[e+2]*s;rough+=(d[a+3]*p+d[b+3]*q+d[c+3]*r+d[e+3]*s)*w;
  }
  /* Gewebe dreiseitig abtasten: Helligkeit, Rauheit und die gekippte Normale im Modellraum. */
  void WeaveAt(int scale,int a,int b,int c,float w0,float w1,float w2,out float tone,out float rough,out float nx,out float ny,out float nz){
    float s=PatternStep(WeavePattern,scale);tone=0;rough=0;
    float x=(w0*pos[a*3]+w1*pos[b*3]+w2*pos[c*3])*s,y=(w0*pos[a*3+1]+w1*pos[b*3+1]+w2*pos[c*3+1])*s,z=(w0*pos[a*3+2]+w1*pos[b*3+2]+w2*pos[c*3+2])*s;
    nx=w0*nrm[a*3]+w1*nrm[b*3]+w2*nrm[c*3];ny=w0*nrm[a*3+1]+w1*nrm[b*3+1]+w2*nrm[c*3+1];nz=w0*nrm[a*3+2]+w1*nrm[b*3+2]+w2*nrm[c*3+2];
    float ax=nx*nx,ay=ny*ny,az=nz*nz;ax*=ax;ay*=ay;az*=az;float sum=ax+ay+az;if(sum<1e-6f){az=1;sum=1;}
    float dx=0,dy=0,dz=0,su=0,sv=0;
    if(ax>0.02f*sum){float w=ax/sum;SampleWeave(z,-y,w,ref tone,ref su,ref sv,ref rough);dz+=su*w;dy+=sv*w;}
    if(ay>0.02f*sum){float w=ay/sum;SampleWeave(x,z,w,ref tone,ref su,ref sv,ref rough);dx+=su*w;dz-=sv*w;}
    if(az>0.02f*sum){float w=az/sum;SampleWeave(x,-y,w,ref tone,ref su,ref sv,ref rough);dx+=su*w;dy+=sv*w;}
    float dot=dx*nx+dy*ny+dz*nz;nx+=dx-dot*nx;ny+=dy-dot*ny;nz+=dz-dot*nz;
  }
  /* Dieselben Lichtformeln wie je Eckpunkt in Render(), hier je Bildpunkt mit gekippter Normale. Beides gemeinsam ändern. */
  void Relight(float nx,float ny,float nz,float rough,int a,int b,int c,float w0,float w1,float w2,ref float Er,ref float Eg,ref float Eb,ref float Qr,ref float Qg,ref float Qb){
    float cy=(float)viewCy,sy=(float)viewSy,cp=(float)viewCp,sp=(float)viewSp;
    float x=nx*cy+nz*sy,z1=-nx*sy+nz*cy,y=ny*cp-z1*sp,z=ny*sp+z1*cp,l=1f/(float)Math.Sqrt(x*x+y*y+z*z);x*=l;y*=l;z*=l;
    float vx=w0*vvx[a]+w1*vvx[b]+w2*vvx[c],vy=w0*vvy[a]+w1*vvy[b]+w2*vvy[c],vz=w0*vvz[a]+w1*vvz[b]+w2*vvz[c],nv=Math.Max(0,x*vx+y*vy+z*vz);
    float w=0.5f*y+0.5f,r=(Ground[0]+(Sky[0]-Ground[0])*w)*HemiI,g=(Ground[1]+(Sky[1]-Ground[1])*w)*HemiI,e=(Ground[2]+(Sky[2]-Ground[2])*w)*HemiI;
    for(int i=0;i<Lights.Length;i++){var q=Lights[i];float nl=x*q[0]+y*q[1]+z*q[2];if(nl<=0)continue;r+=q[3]*nl;g+=q[4]*nl;e+=q[5]*nl;}
    const float ip=0.31830989f;Er=r*ip+Ambient;Eg=g*ip+Ambient;Eb=e*ip+Ambient;
    float rx=2*nv*x-vx,ry=2*nv*y-vy,rz=2*nv*z-vz,f=1-nv,f2=f*f;int s=Math.Max(0,Math.Min(2048,(int)((rx+1)*1024)));
    float env=EnvSpec*(0.13f+StripLight[s]+Math.Max(0,ry)*0.28f+f2*f2*f*0.32f)*(1-rough*0.45f);
    Qr=env*0.91f;Qg=env*0.94f;Qb=env*(1.02f+Math.Max(0,-rz)*0.08f);
  }
  /* Wiederholungen je Modelleinheit; das feine Gewebe läuft doppelt so dicht wie die gemalten Muster. */
  static float PatternStep(int k,int scale){return 0.35f*Math.Max(1,Math.Min(8,scale))*(k==WeavePattern?2:1);}
  public bool HasPattern(int k){return k>=0&&k<patterns.Length&&patterns[k]!=null;}
  /* Kleine Vorschau eines Musters (für die Auswahl im Studio). */
  public Bitmap PatternPreview(int k,int size){
    var bitmap=new Bitmap(size,size,System.Drawing.Imaging.PixelFormat.Format32bppArgb);if(!HasPattern(k))return bitmap;var pat=patterns[k];
    for(int y=0;y<size;y++)for(int x=0;x<size;x++){int o=((y*PatternSize/size)*PatternSize+x*PatternSize/size)*3;bitmap.SetPixel(x,y,Color.FromArgb(Encode[Tone(pat[o])],Encode[Tone(pat[o+1])],Encode[Tone(pat[o+2])]));}
    return bitmap;
  }
  void Sample(float[] pat,float u,float v,ref float r,ref float g,ref float b,float w){
    float fx=u*PatternSize,fy=v*PatternSize;int ix=(int)Math.Floor(fx),iy=(int)Math.Floor(fy);float ax=fx-ix,ay=fy-iy;
    int x0=((ix%PatternSize)+PatternSize)%PatternSize,y0=((iy%PatternSize)+PatternSize)%PatternSize,x1=(x0+1)%PatternSize,y1=(y0+1)%PatternSize;
    int p00=(y0*PatternSize+x0)*3,p10=(y0*PatternSize+x1)*3,p01=(y1*PatternSize+x0)*3,p11=(y1*PatternSize+x1)*3;
    float w00=(1-ax)*(1-ay)*w,w10=ax*(1-ay)*w,w01=(1-ax)*ay*w,w11=ax*ay*w;
    r+=pat[p00]*w00+pat[p10]*w10+pat[p01]*w01+pat[p11]*w11;g+=pat[p00+1]*w00+pat[p10+1]*w10+pat[p01+1]*w01+pat[p11+1]*w11;b+=pat[p00+2]*w00+pat[p10+2]*w10+pat[p01+2]*w01+pat[p11+2]*w11;
  }
  void Triplanar(int k,int scale,int a,int b,int c,float w0,float w1,float w2,out float r,out float g,out float bl){
    r=0;g=0;bl=0;var pat=patterns[k];if(pat==null)return;float s=PatternStep(k,scale);
    float x=(w0*pos[a*3]+w1*pos[b*3]+w2*pos[c*3])*s,y=(w0*pos[a*3+1]+w1*pos[b*3+1]+w2*pos[c*3+1])*s,z=(w0*pos[a*3+2]+w1*pos[b*3+2]+w2*pos[c*3+2])*s;
    float nx=Math.Abs(w0*nrm[a*3]+w1*nrm[b*3]+w2*nrm[c*3]),ny=Math.Abs(w0*nrm[a*3+1]+w1*nrm[b*3+1]+w2*nrm[c*3+1]),nz=Math.Abs(w0*nrm[a*3+2]+w1*nrm[b*3+2]+w2*nrm[c*3+2]);
    nx*=nx*nx*nx;ny*=ny*ny*ny;nz*=nz*nz*nz;float sum=nx+ny+nz;if(sum<1e-6f){nz=1;sum=1;}
    if(nx>0.02f*sum)Sample(pat,z,-y,ref r,ref g,ref bl,nx/sum);
    if(ny>0.02f*sum)Sample(pat,x,z,ref r,ref g,ref bl,ny/sum);
    if(nz>0.02f*sum)Sample(pat,x,-y,ref r,ref g,ref bl,nz/sum);
  }

  /* Aussehen je Teil (seit 0.57): Grundfarbe, Oberfläche, Muster, Mustergröße und Leuchtstärke. Nur Zahlen und Kennungen. */
  /* Materialien: Nummern stehen in gespeicherten Dateien (Teilfeld f, Modellfeld finish); nur anhängen. 8–13 seit 0.64. */
  public static readonly string[] Finishes={"Original","Metall","Matt","Glanz","Chrom","Comic","Kunststoff","Keramik","Holo","Neon","Gold","Satin","Lack","Perlmutt","Chamäleon","Glitzer","Glut","Frost","Samt","Eloxiert"};
  public static readonly string[] FinishHints={
    "Behält die Oberfläche der einzelnen Teile.","Gebürstetes Metall mit weichem Glanz.","Stumpf, kaum Spiegelung.","Glatter Glanz, kräftige Lichter.",
    "Spiegelnder Chrom, scharfe Reflexe.","Licht in harten Stufen wie im Comic.","Weicher Kunststoff wie ein Spielzeug.","Glasierte Keramik, sanfter Schimmer.",
    "Schillert je nach Blickwinkel in Regenbogenfarben.","Leuchtet selbst in der eigenen Farbe, Kanten glühen.","Poliertes Gold, warme Reflexe.","Seidenmatt, wie lackiertes Alu.",
    "Satte Farbe unter glänzendem Klarlack.","Perlmutt-Schimmer mit zarten Farben.",
    "Wechselt die Farbe mit dem Blickwinkel wie Flip-Flop-Lack.","Metallic-Lack mit funkelnden Flocken.","Dunkle Kruste, darunter glühende Risse in der eigenen Farbe.",
    "Eisig, blass und frostig glänzend, Kanten schimmern weiß.","Weicher Samt, dunkle Mitte und heller Flaum an den Kanten.","Farbiges, eloxiertes Metall wie bunte Alu-Teile."};
  static readonly float[] FinishRough={0.24f,0.24f,0.8f,0.24f,0.13f,0.24f,0.3f,0.38f,0.2f,0.45f,0.16f,0.5f,0.1f,0.26f,0.2f,0.3f,0.7f,0.15f,0.9f,0.22f};
  /* Metallanteil und Glanz je Material (wie bisher für 1–7, die Teil-Oberflächen 2–4 bleiben eigene Werte). */
  static void FinishBase(int finish,ref float m,ref float specK,ref bool toon){
    switch(finish){case 1:m=0.92f;specK=1;break;case 2:m=0.02f;specK=0.15f;break;case 3:m=0.35f;specK=1.35f;break;case 4:m=1;specK=1.6f;break;case 5:m=0.15f;specK=1;toon=true;break;case 6:m=0.02f;specK=1.05f;break;case 7:m=0.02f;specK=0.65f;break;
      case 8:m=0.6f;specK=1.3f;break;case 9:m=0.04f;specK=0.45f;break;case 10:m=1;specK=1.5f;break;case 11:m=0.55f;specK=0.6f;break;case 12:m=0.06f;specK=2.2f;break;case 13:m=0.15f;specK=1.1f;break;
      case 14:m=0.55f;specK=1.25f;break;case 15:m=0.5f;specK=1.45f;break;case 16:m=0.05f;specK=0.4f;break;case 17:m=0.1f;specK=1.6f;break;case 18:m=0.02f;specK=0.2f;break;case 19:m=1;specK=1.3f;break;}
  }
  static void Rainbow(float t,out float r,out float g,out float b){double a=t*Math.PI*2;r=(float)(0.5+0.5*Math.Cos(a));g=(float)(0.5+0.5*Math.Cos(a-2.0944));b=(float)(0.5+0.5*Math.Cos(a-4.18879));}
  /* Farbe der Materialien ab 8 je Bildpunkt (linear). facing = Blick auf die Fläche (1 frontal, 0 Kante).
     plain = ungestaltete Fläche: Gold färbt sie ganz, gestaltete Flächen behalten Muster und Farbe. Reine Darstellung. */
  /* Fester Zufall je Texel (für Glitzer und Glut), ohne Zustand und ohne Bilder. */
  static float Hash(int x,int y){unchecked{uint h=(uint)(x*374761393+y*668265263);h=(h^(h>>13))*1274126177u;return (h^(h>>16))/4294967295f;}}
  static float Noise(float u,float v,float scale){float x=u*scale,y=v*scale;int ix=(int)Math.Floor(x),iy=(int)Math.Floor(y);float fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
    float a=Hash(ix,iy),b=Hash(ix+1,iy),c=Hash(ix,iy+1),d=Hash(ix+1,iy+1);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy;}
  /* Farbton um die Grauachse drehen (Chamäleon). */
  static void HueTurn(float angle,ref float r,ref float g,ref float b){float c=(float)Math.Cos(angle),s=(float)Math.Sin(angle),k=(1-c)/3,q=0.57735f*s;
    float nr=r*(c+k)+g*(k-q)+b*(k+q),ng=r*(k+q)+g*(c+k)+b*(k-q),nb=r*(k-q)+g*(k+q)+b*(c+k);r=Math.Max(0,nr);g=Math.Max(0,ng);b=Math.Max(0,nb);}
  static void Special(int finish,float facing,float u,float v,bool plain,ref float dr,ref float dg,ref float db,ref float mr,ref float mg,ref float mb){
    float lum=dr*0.2126f+dg*0.7152f+db*0.0722f,edge=1-facing;
    switch(finish){
      case 8:{float hr,hg,hb;Rainbow(edge*1.8f+(u+v)*1.5f,out hr,out hg,out hb);float k=0.3f+Math.Min(1.2f,lum)*0.9f;dr=dr*0.25f+hr*k*0.75f;dg=dg*0.25f+hg*k*0.75f;db=db*0.25f+hb*k*0.75f;break;}
      case 9:{float mx=Math.Max(dr,Math.Max(dg,db)),hr=0.38f,hg=0.18f,hb=0.95f;if(mx>0.04f&&mx-Math.Min(dr,Math.Min(dg,db))>0.02f){hr=dr/mx;hg=dg/mx;hb=db/mx;}float e=0.12f+edge*edge*1.5f;mr+=hr*e*0.4f+dr*0.35f;mg+=hg*e*0.4f+dg*0.35f;mb+=hb*e*0.4f+db*0.35f;dr*=0.6f;dg*=0.6f;db*=0.6f;break;}
      case 10:if(plain){float g=0.28f+Math.Min(1f,lum)*0.8f;dr=g;dg=g*0.6f;db=g*0.16f;}else{dg*=0.82f;db*=0.5f;}break;
      case 11:{float sheen=1+edge*0.7f;dr*=sheen;dg*=sheen;db*=sheen;break;}
      case 12:dr=Math.Max(0,lum+(dr-lum)*1.4f);dg=Math.Max(0,lum+(dg-lum)*1.4f);db=Math.Max(0,lum+(db-lum)*1.4f);break;
      case 13:{float hr,hg,hb;Rainbow(edge*1.2f+u*0.8f,out hr,out hg,out hb);float w=Math.Max(0.6f,lum);dr=dr*0.4f+w*(0.5f+0.16f*hr);dg=dg*0.4f+w*(0.48f+0.16f*hg);db=db*0.4f+w*(0.52f+0.16f*hb);break;}
      /* Ab 0.67: nur angehängt. Ungefärbte Flächen bekommen eine eigene Grundfarbe, gefärbte behalten ihren Farbton. */
      case 14:{if(plain){dr=0.42f;dg=0.12f;db=0.9f;}float sat=Math.Max(dr,Math.Max(dg,db))-Math.Min(dr,Math.Min(dg,db));if(sat<0.05f){dr=dr*0.5f+0.2f;dg*=0.5f;db=db*0.5f+0.35f;}HueTurn(edge*edge*3.4f+0.4f*edge,ref dr,ref dg,ref db);float k=1.15f;dr*=k;dg*=k;db*=k;mr+=dr*edge*0.18f;mg+=dg*edge*0.18f;mb+=db*edge*0.18f;break;}
      case 15:{if(plain){dr=dr*0.5f+0.25f;dg=dg*0.5f+0.22f;db=db*0.5f+0.3f;}float flake=Hash((int)(u*900),(int)(v*900));if(flake>0.9f){float f=(flake-0.9f)*10f*(0.6f+facing*0.6f);float w=Math.Max(0.35f,lum);mr+=(dr*0.6f+w*0.6f)*f;mg+=(dg*0.6f+w*0.6f)*f;mb+=(db*0.6f+w*0.6f)*f;}else{dr*=0.92f;dg*=0.92f;db*=0.92f;}break;}
      case 16:{float hr=1f,hg=0.32f,hb=0.04f;float mx=Math.Max(dr,Math.Max(dg,db));if(!plain&&mx>0.04f&&mx-Math.Min(dr,Math.Min(dg,db))>0.03f){hr=dr/mx;hg=dg/mx;hb=db/mx;}
        float n=Noise(u,v,26f)*0.65f+Noise(u,v,61f)*0.35f,crack=Math.Max(0,1-Math.Abs(n-0.5f)*16f);crack=crack*crack;float hot=crack*1.6f+Math.Max(0,0.3f-facing)*0.25f;
        dr=dr*0.12f+0.03f;dg=dg*0.12f+0.025f;db=db*0.12f+0.025f;mr+=hr*hot;mg+=hg*hot;mb+=hb*hot;dr+=hr*crack*0.4f;dg+=hg*crack*0.4f;db+=hb*crack*0.4f;break;}
      case 17:{float w=Math.Max(0.45f,lum)*1.15f;if(plain){dr=0.42f;dg=0.66f;db=0.95f;}else{dr=w*0.4f+dr*0.45f;dg=w*0.58f+dg*0.38f;db=w*0.8f+db*0.28f+0.08f;}float rim=edge*edge*0.55f;dr+=rim*0.8f;dg+=rim*0.9f;db+=rim;
        float ice=Hash((int)(u*700),(int)(v*700));if(ice>0.95f){float f=(ice-0.95f)*20f*0.5f;mr+=f*0.7f;mg+=f*0.85f;mb+=f;}break;}
      case 18:{float sheen=edge*edge*1.4f;dr=dr*0.5f+dr*sheen+sheen*0.05f;dg=dg*0.5f+dg*sheen+sheen*0.05f;db=db*0.5f+db*sheen+sheen*0.05f;break;}
      case 19:{if(plain){dr=0.18f;dg=0.42f;db=0.95f;}dr=Math.Max(0,lum+(dr-lum)*1.6f);dg=Math.Max(0,lum+(dg-lum)*1.6f);db=Math.Max(0,lum+(db-lum)*1.6f);float k=1.2f;dr*=k;dg*=k;db*=k;break;}
    }
  }
  /* Kleine Kugel als Materialvorschau für die Kacheln im Studio: gleiche Materialwerte, vereinfachtes Licht, nichts geladen. */
  public static Bitmap MaterialSwatch(int finish,int size){
    var bmp=new Bitmap(size,size,System.Drawing.Imaging.PixelFormat.Format32bppArgb);float R=size*0.42f,cx=size/2f,cy=size*0.47f;
    double lx=0.45,ly=-0.55,lz=0.7,ll=Math.Sqrt(lx*lx+ly*ly+lz*lz);lx/=ll;ly/=ll;lz/=ll;
    float br=0.33f,bg=0.2f,bb=0.72f;if(finish==4){br=0.6f;bg=0.62f;bb=0.68f;}
    for(int y=0;y<size;y++)for(int x=0;x<size;x++){
      double nx=(x+0.5-cx)/R,ny=(y+0.5-cy)/R,d=nx*nx+ny*ny;if(d>1){bmp.SetPixel(x,y,Color.FromArgb(0,0,0,0));continue;}double nz=Math.Sqrt(1-d);
      float dr=br,dg=bg,db=bb,mr=0,mg=0,mb=0,m=0.82f,specK=1;bool toon=false;FinishBase(finish,ref m,ref specK,ref toon);
      if(finish>=8)Special(finish,(float)nz,(float)(x/(double)size),(float)(y/(double)size),true,ref dr,ref dg,ref db,ref mr,ref mg,ref mb);
      double nl=Math.Max(0,nx*lx+ny*ly+nz*lz),hx=lx,hy=ly,hz=lz+1,hl=Math.Sqrt(hx*hx+hy*hy+hz*hz),nh=Math.Max(0,(nx*hx+ny*hy+nz*hz)/hl);
      double rough=finish>0?FinishRough[finish]:0.3,power=Math.Max(4,2/Math.Pow(rough,4)*0.08),spec=Math.Pow(nh,power)*specK*(0.6+power/400);
      double diff=0.18+0.9*nl,env=0.12+0.25*Math.Pow(1-nz,2);
      if(toon){diff=diff<0.45?0.3:diff<0.85?0.75:1.1;spec=spec>0.45?1.4:0;}
      double r=dr*(1-m)*diff+(0.04*(1-m)+dr*m)*(spec+env)+mr*1.8,g=dg*(1-m)*diff+(0.04*(1-m)+dg*m)*(spec+env)+mg*1.8,b=db*(1-m)*diff+(0.04*(1-m)+db*m)*(spec+env)+mb*1.8;
      Func<double,int> to=c=>(int)Math.Max(0,Math.Min(255,Math.Pow(c*1.3/(1+c*1.3),1/2.2)*255));
      int alpha=(int)Math.Max(0,Math.Min(255,(1-Math.Sqrt(d))*R*255));bmp.SetPixel(x,y,Color.FromArgb(alpha,to(r),to(g),to(b)));
    }
    return bmp;
  }
  public sealed class PartStyle{
    public int Part,Finish,Pattern=-1,Atlas=-1,Scale=4,Glow=5;public bool Tinted;public Color Color;
    public PartStyle Clone(){return (PartStyle)MemberwiseClone();}
    public bool Plain{get{return !Tinted&&Finish==0&&Pattern<0&&Atlas<0&&Glow==5;}}
  }
  readonly PartStyle[] styles=new PartStyle[PartNames.Length];
  public List<PartStyle> Styles{get{return styles.Where(x=>x!=null).Select(x=>x.Clone()).ToList();}}
  public void SetStyles(IEnumerable<PartStyle> list){
    surfaceVersion++;geometryReady=false;
    Array.Clear(styles,0,styles.Length);if(list==null)return;
    var source=list.Where(x=>x!=null&&x.Part>0&&x.Part<PartNames.Length&&!x.Plain).ToList();
    // Alte Sammelteile einmal auf ihre Flächen übertragen. Danach hat jede Fläche ihren eigenen Stil:
    // sonst würde das Zurücksetzen eines Ohres wieder den alten Gruppenstil erben.
    for(int k=1;k<styles.Length;k++){if(!IsSurface(k))continue;var st=source.LastOrDefault(x=>x.Part==k)??source.LastOrDefault(x=>PartMatches(x.Part,k));if(st!=null){styles[k]=st.Clone();styles[k].Part=k;}}
  }
  public static bool IsSurface(int part){return part>0&&part<PartNames.Length&&part!=1&&part!=3&&part!=6&&part!=14&&part!=15;}
  PartStyle EffectiveStyle(int part){return styles[part];}
  public PartStyle Style(int part){var st=part>0&&part<styles.Length?EffectiveStyle(part):null;var result=st==null?new PartStyle():st.Clone();result.Part=part;return result;}
  /* Teil 0 = „Alles“: gilt dann für jedes Teil. */
  public void SetStyle(PartStyle style){
    surfaceVersion++;geometryReady=false;
    if(style.Part>0&&style.Part<styles.Length){styles[style.Part]=style.Plain?null:style.Clone();return;}
    for(int k=1;k<styles.Length;k++){if(!IsSurface(k))continue;var x=style.Clone();x.Part=k;styles[k]=x.Plain?null:x;}
  }
  public bool HasStyles{get{return !Effects.Plain||styles.Any(x=>x!=null);}}

  /* Bemalung bilinear mit vormultipliertem Alpha; Texel mit fremder Teilmaske färben nicht über die Teilkante. Liefert die Deckung. */
  float PaintBlend(float u,float v,int part,ref float dr,ref float dg,ref float db){
    float fx=u*PaintSize-0.5f,fy=v*PaintSize-0.5f;int ix=(int)Math.Floor(fx),iy=(int)Math.Floor(fy);float ax=fx-ix,ay=fy-iy;
    float alpha=0,pr=0,pg=0,pb=0,weight=0;var L=Linear;
    for(int j=0;j<2;j++)for(int i=0;i<2;i++){
      int tx=Math.Max(0,Math.Min(PaintSize-1,ix+i)),ty=Math.Max(0,Math.Min(PaintSize-1,iy+j)),q=ty*PaintSize+tx,o=q*4;float wb=(i==0?1-ax:ax)*(j==0?1-ay:ay);
      int pp=paintPart[q];if(!PartMatches(pp,part))continue;weight+=wb;if(paint[o+3]==0)continue;
      float w=wb*paint[o+3]/255f;alpha+=w;pr+=L[paint[o]]*w;pg+=L[paint[o+1]]*w;pb+=L[paint[o+2]]*w;
    }
    if(alpha<=0||weight<=0)return 0;
    /* Fehlen Nachbarn einer anderen Teilmaske, die übrigen hochrechnen: so bleibt die Kante hart statt halb durchsichtig. */
    float k=1/weight;alpha*=k;pr*=k;pg*=k;pb*=k;if(alpha>1)alpha=1;
    dr=dr*(1-alpha)+pr;dg=dg*(1-alpha)+pg;db=db*(1-alpha)+pb;return alpha;
  }
  /* Einen Bemalungs-Texel mit Deckkraft setzen oder radieren; Teilwahl wird mitgemerkt. */
  internal bool Dab(int q,Color color,bool erase,int part,float opacity){
    if(touched[q])return false;touched[q]=true;int o=q*4;
    paintChanged=true;int px=q%256,py=q/256;for(int yy=Math.Max(0,py-1);yy<=Math.Min(255,py+1);yy++)for(int xx=Math.Max(0,px-1);xx<=Math.Min(255,px+1);xx++)dirtyPaint[yy*256+xx]=true;
    if(erase){int a=(int)Math.Round(paint[o+3]*(1-opacity));paint[o+3]=(byte)a;if(a==0){paint[o]=0;paint[o+1]=0;paint[o+2]=0;paintPart[q]=0;}return true;}
    float old=paint[o+3]/255f;
    if(old<=0){paint[o]=color.R;paint[o+1]=color.G;paint[o+2]=color.B;paint[o+3]=(byte)Math.Round(opacity*255);}
    else{paint[o]=(byte)Math.Round(paint[o]+(color.R-paint[o])*opacity);paint[o+1]=(byte)Math.Round(paint[o+1]+(color.G-paint[o+1])*opacity);paint[o+2]=(byte)Math.Round(paint[o+2]+(color.B-paint[o+2])*opacity);paint[o+3]=(byte)Math.Round(255*(old+(1-old)*opacity));}
    paintPart[q]=(byte)part;return true;
  }
  /* Striche treffen nur sichtbare Modellpixel; UV-Koordinaten halten sie bei jeder Drehung fest. part 0 = alle Teile außer dem Visier-Gesicht. */
  public int PaintAt(float x,float y,float radius,Color color,bool erase){return PaintAt(x,y,radius,color,erase,0,1);}
  public int PaintAt(float x,float y,float radius,Color color,bool erase,int part,float opacity){
    int count=0;Parts();
    for(int py=Math.Max(0,(int)((y-radius)*SS));py<Math.Min(H,(y+radius)*SS+1);py++)for(int px=Math.Max(0,(int)((x-radius)*SS));px<Math.Min(W,(x+radius)*SS+1);px++){
      double dx=(px+0.5)/SS-x,dy=(py+0.5)/SS-y;if(dx*dx+dy*dy>radius*radius)continue;
      int q=py*W+px,t=tri[q];if(t<0)continue;int a=index[t],b=index[t+1],c=index[t+2];float w0=bw0[q],w1=bw1[q],w2=1-w0-w1;
      float u=w0*uv[a*2]+w1*uv[b*2]+w2*uv[c*2],v=w0*uv[a*2+1]+w1*uv[b*2+1]+w2*uv[c*2+1];
      int fine=FinePart(u,v);if(!PartMatches(part,fine))continue;
      int tx=Math.Max(0,Math.Min(PaintSize-1,(int)(u*PaintSize))),ty=Math.Max(0,Math.Min(PaintSize-1,(int)(v*PaintSize)));
      if(Dab(ty*PaintSize+tx,color,erase,part,opacity))count++;else if(touched[ty*PaintSize+tx])count++;
    }return count;
  }
  /* Bemalbare Texel je Teil im 256er-Raster: ein Texel zählt, wenn eines seiner 4×4 Feintexel zum Teil gehört. */
  readonly bool[][] paintable=new bool[PartNames.Length][];
  bool[] Paintable(int part){
    part=Math.Max(0,Math.Min(PartNames.Length-1,part));if(paintable[part]!=null)return paintable[part];var map=Parts();var mask=new bool[PaintSize*PaintSize];int f=tex/PaintSize;
    for(int y=0;y<tex;y++)for(int x=0;x<tex;x++){int k=map[y*tex+x];if(PartMatches(part,k))mask[(y/f)*PaintSize+x/f]=true;}
    return paintable[part]=mask;
  }
  /* Ganzes Teil mit dem Pinsel übermalen (Teil 0 = alles außer Visier-Gesicht). */
  public int FillAll(Color color,bool erase){return FillAll(color,erase,0);}
  public int FillAll(Color color,bool erase,int part){BeginStroke();var mask=Paintable(part);int count=0;for(int i=0;i<mask.Length;i++)if(mask[i]&&Dab(i,color,erase,part,1))count++;return count;}
  /* Flaches Malen direkt in der Vorlage (Texel-Koordinaten 0..256), gleiche Grenzen wie auf dem Modell. */
  public int PaintFlat(float cx,float cy,float radius,Color color,bool erase){return PaintFlat(cx,cy,radius,color,erase,0,1);}
  public int PaintFlat(float cx,float cy,float radius,Color color,bool erase,int part,float opacity){
    var mask=Paintable(part);int count=0;
    for(int y=Math.Max(0,(int)(cy-radius));y<=Math.Min(PaintSize-1,(int)(cy+radius));y++)for(int x=Math.Max(0,(int)(cx-radius));x<=Math.Min(PaintSize-1,(int)(cx+radius));x++){
      float dx=x+0.5f-cx,dy=y+0.5f-cy;if(dx*dx+dy*dy>radius*radius||!mask[y*PaintSize+x])continue;
      Dab(y*PaintSize+x,color,erase,part,opacity);count++;}
    return count;
  }
  /* Vorlage zum flachen Malen: Originaltextur, gewähltes Teil hell, Rest abgedunkelt, Bemalung darüber. */
  // Orthographic screen-to-UV maps are built once. Brush movement never rasterizes the mesh.
  internal sealed class PaintView {
    public int Version=-1;public int[] Fine,Pixels,Triangle;public float[] U,V,W0,W1,Surface,Depth,World,Normal;public float Scale,CenterX,CenterY;
    public PaintView(int size){Fine=Enumerable.Repeat(-1,size*size).ToArray();Triangle=Enumerable.Repeat(-1,size*size).ToArray();Surface=new float[size*size*6];Pixels=new int[size*size];U=new float[size*size];V=new float[size*size];W0=new float[size*size];W1=new float[size*size];}
  }
  readonly Dictionary<int,PaintView> paintViews=new Dictionary<int,PaintView>();
  internal PaintView GetPaintView(int side,int size){
    int key=(side+2)*2048+size;PaintView view;
    if(paintViews.TryGetValue(key,out view))return view;
    view=new PaintView(size);paintViews.Add(key,view);Parts();
    if(side<0){view.World=new float[size*size*3];view.Normal=new float[size*size*3];for(int y=0;y<size;y++)for(int x=0;x<size;x++){int q=y*size+x;view.U[q]=(x+0.5f)/size;view.V[q]=(y+0.5f)/size;view.Fine[q]=FinePart(view.U[q],view.V[q]);}}
    // Same axes as paint_sheet.py: front, left, back, right, top, bottom.
    int[,] right={{1,0,0},{0,0,1},{-1,0,0},{0,0,-1},{1,0,0},{1,0,0}};
    int[,] up={{0,1,0},{0,1,0},{0,1,0},{0,1,0},{0,0,-1},{0,0,1}};
    int[,] forward={{0,0,-1},{1,0,0},{0,0,1},{-1,0,0},{0,-1,0},{0,1,0}};
    var xPos=new float[vertices];var yPos=new float[vertices];var zPos=new float[vertices];
    float minX=float.MaxValue,maxX=float.MinValue,minY=float.MaxValue,maxY=float.MinValue;
    for(int i=0;i<vertices;i++){if(side<0){xPos[i]=uv[i*2]*size;yPos[i]=uv[i*2+1]*size;continue;}for(int k=0;k<3;k++){xPos[i]+=pos[i*3+k]*right[side,k];yPos[i]+=pos[i*3+k]*up[side,k];zPos[i]+=pos[i*3+k]*forward[side,k];}minX=Math.Min(minX,xPos[i]);maxX=Math.Max(maxX,xPos[i]);minY=Math.Min(minY,yPos[i]);maxY=Math.Max(maxY,yPos[i]);}
    float scale=0.94f*size/Math.Max(maxX-minX,maxY-minY),cx=(maxX+minX)/2,cy=(maxY+minY)/2;
    if(side>=0)for(int i=0;i<vertices;i++){xPos[i]=size/2f+(xPos[i]-cx)*scale;yPos[i]=size/2f-(yPos[i]-cy)*scale;}
    view.Scale=scale;view.CenterX=cx;view.CenterY=cy;var zbuf=Enumerable.Repeat(float.PositiveInfinity,size*size).ToArray();view.Depth=zbuf;
    for(int t=0;t<index.Length;t+=3){int a=index[t],b=index[t+1],c=index[t+2];float ax=xPos[a],ay=yPos[a],bx=xPos[b],by=yPos[b],cx1=xPos[c],cy1=yPos[c];
      float area=(bx-ax)*(cy1-ay)-(by-ay)*(cx1-ax);if(Math.Abs(area)<0.00001f)continue;
      float nx=0,ny=0,nz=0;if(side<0){float ex=pos[b*3]-pos[a*3],ey=pos[b*3+1]-pos[a*3+1],ez=pos[b*3+2]-pos[a*3+2],fx=pos[c*3]-pos[a*3],fy=pos[c*3+1]-pos[a*3+1],fz=pos[c*3+2]-pos[a*3+2];nx=ey*fz-ez*fy;ny=ez*fx-ex*fz;nz=ex*fy-ey*fx;float length=(float)Math.Sqrt(nx*nx+ny*ny+nz*nz);if(length>1e-10f){nx/=length;ny/=length;nz/=length;}}
      int x0=Math.Max(0,(int)Math.Floor(Math.Min(ax,Math.Min(bx,cx1)))),x1=Math.Min(size-1,(int)Math.Ceiling(Math.Max(ax,Math.Max(bx,cx1))));
      int y0=Math.Max(0,(int)Math.Floor(Math.Min(ay,Math.Min(by,cy1)))),y1=Math.Min(size-1,(int)Math.Ceiling(Math.Max(ay,Math.Max(by,cy1))));
      for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+0.5f,py=y+0.5f,w0=((bx-px)*(cy1-py)-(by-py)*(cx1-px))/area,w1=((cx1-px)*(ay-py)-(cy1-py)*(ax-px))/area,w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;
        int q=y*size+x;float z=w0*zPos[a]+w1*zPos[b]+w2*zPos[c];if(z>=zbuf[q])continue;zbuf[q]=z;
        float u=w0*uv[a*2]+w1*uv[b*2]+w2*uv[c*2],v=w0*uv[a*2+1]+w1*uv[b*2+1]+w2*uv[c*2+1];view.U[q]=u;view.V[q]=v;view.Fine[q]=FinePart(u,v);
        view.Triangle[q]=t;view.W0[q]=w0;view.W1[q]=w1;
        if(side<0){int o=q*3;for(int k=0;k<3;k++)view.World[o+k]=w0*pos[a*3+k]+w1*pos[b*3+k]+w2*pos[c*3+k];view.Normal[o]=nx;view.Normal[o+1]=ny;view.Normal[o+2]=nz;}
      }
    }return view;
  }
  public int PaintSide(int side,int size,float cx,float cy,float radius,Color color,bool erase,int part,float opacity){
    var view=GetPaintView(side,size);int count=0;
    for(int y=Math.Max(0,(int)(cy-radius));y<=Math.Min(size-1,(int)(cy+radius));y++)for(int x=Math.Max(0,(int)(cx-radius));x<=Math.Min(size-1,(int)(cx+radius));x++){
      float dx=x+0.5f-cx,dy=y+0.5f-cy;int q=y*size+x,k=view.Fine[q];if(dx*dx+dy*dy>radius*radius||k<0||!PartMatches(part,k))continue;
      int tx=Math.Max(0,Math.Min(255,(int)(view.U[q]*256))),ty=Math.Max(0,Math.Min(255,(int)(view.V[q]*256)));Dab(ty*256+tx,color,erase,part,opacity);count++;
    }return count;
  }
  public Bitmap Flat(int size){return Flat(size,0);}
  public Bitmap Flat(int size,int part){return SideImage(-1,size,new[]{part});}
  public Bitmap Flat(int size,int[] parts){return SideImage(-1,size,parts);}
  public Bitmap SideImage(int side,int size,int part){return SideImage(side,size,new[]{part});}
  public Bitmap SideImage(int side,int size,int[] parts){
    var view=GetPaintView(side,size);
    // Lineare Grundfarbe und Leuchten je Pixel; Pinsel, Licht und Effekte wirken erst beim Zeichnen.
    if(view.Version!=surfaceVersion){
      for(int q=0;q<view.Pixels.Length;q++){int k=view.Fine[q];if(k<0)continue;float u=view.U[q],v=view.V[q];int t=(Math.Max(0,Math.Min(tex-1,(int)(v*tex)))*tex+Math.Max(0,Math.Min(tex-1,(int)(u*tex))))*6;
        float dr=Linear[texels[t]],dg=Linear[texels[t+1]],db=Linear[texels[t+2]],mr=Linear[texels[t+3]],mg=Linear[texels[t+4]],mb=Linear[texels[t+5]];var st=k>0?EffectiveStyle(k):null;
        if(st!=null){int triangle=view.Triangle[q];StyleSurface(st,k,u,v,triangle<0?-1:index[triangle],triangle<0?-1:index[triangle+1],triangle<0?-1:index[triangle+2],view.W0[q],view.W1[q],1-view.W0[q]-view.W1[q],ref dr,ref dg,ref db,ref mr,ref mg,ref mb);}
        int o=q*6;view.Surface[o]=dr;view.Surface[o+1]=dg;view.Surface[o+2]=db;view.Surface[o+3]=mr;view.Surface[o+4]=mg;view.Surface[o+5]=mb;
      }view.Version=surfaceVersion;
    }
    /* Gleiche Farbkette wie das 3D-Bild (Helligkeit, Tonemapping, Sättigung, Kontrast, Leuchtstärke), nur mit gleichmäßigem Frontlicht. */
    float bright=Effects.Brightness/100f,glow=Effects.Glow/100f*EmissiveI;
    for(int q=0;q<view.Pixels.Length;q++){int k=view.Fine[q];if(k<0){view.Pixels[q]=0;continue;}int s=q*6;float dr=view.Surface[s],dg=view.Surface[s+1],db=view.Surface[s+2],mr=view.Surface[s+3],mg=view.Surface[s+4],mb=view.Surface[s+5];bool on=PartMatches(parts,k);
      int tx=Math.Max(0,Math.Min(255,(int)(view.U[q]*256))),ty=Math.Max(0,Math.Min(255,(int)(view.V[q]*256))),p=ty*256+tx,o=p*4;
      if(on&&k>0&&paint[o+3]>0&&PartMatches(paintPart[p],k)){float al=paint[o+3]/255f,before=mr*0.2126f+mg*0.7152f+mb*0.0722f;
        dr=dr*(1-al)+Linear[paint[o]]*al;dg=dg*(1-al)+Linear[paint[o+1]]*al;db=db*(1-al)+Linear[paint[o+2]]*al;
        if(!PartMatches(PartGlow,k)){mr*=1-al;mg*=1-al;mb*=1-al;}
        else if(before>0.01f){float pl=dr*0.2126f+dg*0.7152f+db*0.0722f,gk=pl>1e-4f?before/pl:0;mr=mr*(1-al)+dr*gk*al;mg=mg*(1-al)+dg*gk*al;mb=mb*(1-al)+db*gk*al;}}
      float r=(dr*FlatLight+mr*glow)*bright,g=(dg*FlatLight+mg*glow)*bright,b=(db*FlatLight+mb*glow)*bright;Grade(ref r,ref g,ref b);
      int R=Encode[Tone(r)],G=Encode[Tone(g)],B=Encode[Tone(b)];
      if(!on){R=(int)(R*0.22f+8);G=(int)(G*0.22f+6);B=(int)(B*0.22f+14);}view.Pixels[q]=unchecked((int)0xFF000000)|(R<<16)|(G<<8)|B;
    }
    var bitmap=new Bitmap(size,size,System.Drawing.Imaging.PixelFormat.Format32bppArgb);var data=bitmap.LockBits(new Rectangle(0,0,size,size),System.Drawing.Imaging.ImageLockMode.WriteOnly,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
    System.Runtime.InteropServices.Marshal.Copy(view.Pixels,0,data.Scan0,view.Pixels.Length);bitmap.UnlockBits(data);return bitmap;
  }
  // Shared surface colors: orthographic/UV views and 3D use the same atlas, tint and triplanar patterns.
  void SurfaceColor(PartStyle st,int part,float u,float v,int a,int b,int c,float w0,float w1,float w2,ref float dr,ref float dg,ref float db,ref float mr,ref float mg,ref float mb,float tone=-1){
    var L=Linear;float baseLum=dr*0.2126f+dg*0.7152f+db*0.0722f,k=partLum[part]>1e-4f?Math.Min(2.2f,baseLum/partLum[part]):1f;
            if(HasAtlas(st.Atlas)){
              SampleAtlas(st.Atlas,u,v,out dr,out dg,out db);
              if(st.Tinted){float luminance=dr*0.2126f+dg*0.7152f+db*0.0722f,tk=0.4f+luminance*1.7f;dr=L[st.Color.R]*tk;dg=L[st.Color.G]*tk;db=L[st.Color.B]*tk;}
            }
            else if(st.Pattern>=0&&patterns[st.Pattern]!=null&&a>=0){
              float pr=tone,pg=tone,pb=tone;if(tone<0)Triplanar(st.Pattern,st.Scale,a,b,c,w0,w1,w2,out pr,out pg,out pb);
              /* Plattenkanten und Fugen der Original-Textur bleiben als Schattierung sichtbar. */
              float shadeK=0.6f+0.4f*Math.Min(1.6f,k);
              if(st.Tinted){float pl=pr*0.2126f+pg*0.7152f+pb*0.0722f,tk=st.Pattern==WeavePattern?0.15f+pl*6f:0.45f+pl*2.2f;dr=L[st.Color.R]*tk*shadeK;dg=L[st.Color.G]*tk*shadeK;db=L[st.Color.B]*tk*shadeK;}
              else{dr=pr*shadeK;dg=pg*shadeK;db=pb*shadeK;}
              if(PatternGlows[st.Pattern]){float mx=Math.Max(pr,Math.Max(pg,pb)),mn=Math.Min(pr,Math.Min(pg,pb)),gl=Math.Max(0,mx-0.18f)*(mx-mn)*6f*st.Glow/5f;mr+=pr*gl;mg+=pg*gl;mb+=pb*gl;}
            }
            else if(st.Tinted){dr=L[st.Color.R]*k;dg=L[st.Color.G]*k;db=L[st.Color.B]*k;}
  }
  // Gestaltung einer Fläche (Atlas, Muster, Farbe, Leuchten): gemeinsam für 3D und die 2D-Ansichten.
  void StyleSurface(PartStyle st,int part,float u,float v,int a,int b,int c,float w0,float w1,float w2,ref float dr,ref float dg,ref float db,ref float mr,ref float mg,ref float mb,float tone=-1){
    var L=Linear;
    /* Eingebackener Glanz im Leuchtbild gehört zur alten Oberfläche: mit neuer Gestaltung verschwindet er. */
    if(!PartMatches(PartGlow,part)&&(HasAtlas(st.Atlas)||st.Pattern>=0||st.Tinted)){mr=0;mg=0;mb=0;}
    SurfaceColor(st,part,u,v,a,b,c,w0,w1,w2,ref dr,ref dg,ref db,ref mr,ref mg,ref mb,tone);
    if(PartMatches(PartGlow,part)){
      float gs=st.Glow/5f;
      if(st.Tinted){float el=mr*0.2126f+mg*0.7152f+mb*0.0722f,ek=partEm[part]>1e-4f?Math.Min(2.5f,el/partEm[part]):1f;mr=L[st.Color.R]*ek*gs*1.4f;mg=L[st.Color.G]*ek*gs*1.4f;mb=L[st.Color.B]*ek*gs*1.4f;}
      else{mr*=gs;mg*=gs;mb*=gs;}
    }
  }
  void Shade(int p,int a,int b,int c,float w0,float w1){
        float w2=1-w0-w1;
        float u=w0*uv[a*2]+w1*uv[b*2]+w2*uv[c*2],v=w0*uv[a*2+1]+w1*uv[b*2+1]+w2*uv[c*2+1];
        /* Bilinear, Ursprung oben links (flipY=false wie in index.html); Farbe und Leuchten liegen nebeneinander. */
        float fx=u*tex-0.5f,fy=v*tex-0.5f;int ix=(int)fx,iy=(int)fy;if(fx<0)ix--;if(fy<0)iy--;float ax=fx-ix,ay=fy-iy;
        int x0=ix<0?0:ix>=tex?tex-1:ix,x1=ix+1<0?0:ix+1>=tex?tex-1:ix+1,y0=iy<0?0:iy>=tex?tex-1:iy,y1=iy+1<0?0:iy+1>=tex?tex-1:iy+1;
        int p00=(y0*tex+x0)*6,p10=(y0*tex+x1)*6,p01=(y1*tex+x0)*6,p11=(y1*tex+x1)*6;
        float w00=(1-ax)*(1-ay),w10=ax*(1-ay),w01=(1-ax)*ay,w11=ax*ay;var t=texels;var L=Linear;
        float dr=L[t[p00]]*w00+L[t[p10]]*w10+L[t[p01]]*w01+L[t[p11]]*w11,dg=L[t[p00+1]]*w00+L[t[p10+1]]*w10+L[t[p01+1]]*w01+L[t[p11+1]]*w11,db=L[t[p00+2]]*w00+L[t[p10+2]]*w10+L[t[p01+2]]*w01+L[t[p11+2]]*w11;
        float mr=L[t[p00+3]]*w00+L[t[p10+3]]*w10+L[t[p01+3]]*w01+L[t[p11+3]]*w11,mg=L[t[p00+4]]*w00+L[t[p10+4]]*w10+L[t[p01+4]]*w01+L[t[p11+4]]*w11,mb=L[t[p00+5]]*w00+L[t[p10+5]]*w10+L[t[p01+5]]*w01+L[t[p11+5]]*w11;
        float m=w0*vm[a]+w1*vm[b]+w2*vm[c],specK=1;bool toon=false;
        float Er=w0*er[a]+w1*er[b]+w2*er[c],Eg=w0*eg[a]+w1*eg[b]+w2*eg[c],Eb=w0*eb[a]+w1*eb[b]+w2*eb[c];
        float Qr=w0*qr[a]+w1*qr[b]+w2*qr[c],Qg=w0*qg[a]+w1*qg[b]+w2*qg[c],Qb=w0*qb[a]+w1*qb[b]+w2*qb[c];
        int part=partMap==null?(box.Contains((int)(u*tex),(int)(v*tex))?0:1):partMap[Math.Max(0,Math.Min(tex-1,(int)(v*tex)))*tex+Math.Max(0,Math.Min(tex-1,(int)(u*tex)))];
        if(part>0){
          var st=EffectiveStyle(part);
          if(st!=null){
            float baseLum=dr*0.2126f+dg*0.7152f+db*0.0722f,k=partLum[part]>1e-4f?Math.Min(2.2f,baseLum/partLum[part]):1f;
            bool woven=st.Pattern==WeavePattern&&!HasAtlas(st.Atlas);float tone=-1,rough=0,tx=0,ty=0,tz=0;
            if(woven)WeaveAt(st.Scale,a,b,c,w0,w1,w2,out tone,out rough,out tx,out ty,out tz);
            StyleSurface(st,part,u,v,a,b,c,w0,w1,w2,ref dr,ref dg,ref db,ref mr,ref mg,ref mb,tone);
            if(woven)Relight(tx,ty,tz,Math.Max(0.05f,Math.Min(1f,w0*vrough[a]+w1*vrough[b]+w2*vrough[c]+(rough-0.34f)*0.8f)),a,b,c,w0,w1,w2,ref Er,ref Eg,ref Eb,ref Qr,ref Qg,ref Qb);
            switch(st.Finish){
              case 1:m=0.92f;break;
              case 2:m=0.12f;specK=0.28f;break;
              case 3:m=0.45f;specK=1.35f;break;
              case 4:m=1f;specK=1.6f;if(!st.Tinted&&st.Pattern<0&&st.Atlas<0){dr=0.62f*k;dg=0.64f*k;db=0.7f*k;}break;
              case 5:m=0.25f;toon=true;break;
              case 6:m=0.02f;specK=1.05f;break;
              case 7:m=0.02f;specK=0.65f;break;
              default:if(st.Finish>=8){FinishBase(st.Finish,ref m,ref specK,ref toon);Special(st.Finish,w0*facing[a]+w1*facing[b]+w2*facing[c],u,v,!st.Tinted&&st.Pattern<0&&st.Atlas<0,ref dr,ref dg,ref db,ref mr,ref mg,ref mb);}break;
            }
          }
          bool lamp=PartMatches(PartGlow,part);
          float before=mr*0.2126f+mg*0.7152f+mb*0.0722f;
          float paintCover=PaintBlend(u,v,part,ref dr,ref dg,ref db);
          if(!lamp&&paintCover>0){mr*=1-paintCover;mg*=1-paintCover;mb*=1-paintCover;}
          /* Bemalte Leuchtteile leuchten in der Malfarbe. */
          if(paintCover>0&&PartMatches(PartGlow,part)&&before>0.01f){float pl=dr*0.2126f+dg*0.7152f+db*0.0722f,gk=pl>1e-4f?before/pl:0;mr=mr*(1-paintCover)+dr*gk*paintCover;mg=mg*(1-paintCover)+dg*gk*paintCover;mb=mb*(1-paintCover)+db*gk*paintCover;}
        }
        if(Effects.Finish>0){toon=false;FinishBase(Effects.Finish,ref m,ref specK,ref toon);if(Effects.Finish>=8&&part!=0&&part!=8)Special(Effects.Finish,w0*facing[a]+w1*facing[b]+w2*facing[c],u,v,true,ref dr,ref dg,ref db,ref mr,ref mg,ref mb);}
        if(Effects.Metal>=0)m=Effects.Metal/100f;
        if(toon){
          /* Comic: Licht in drei Stufen, Glanz als harter Fleck. */
          float e=(Er+Eg+Eb)/3,qe=e<0.5f?0.32f:e<1.05f?0.78f:1.2f;if(e>1e-4f){qe/=e;Er*=qe;Eg*=qe;Eb*=qe;}
          float q=(Qr+Qg+Qb)/3,qq=q>1.3f?1.8f:0.1f;if(q>1e-4f){qq/=q;Qr*=qq;Qg*=qq;Qb*=qq;}
        }
        float glowK=Effects.Glow/100f;mr*=glowK;mg*=glowK;mb*=glowK;
        float dm=1-m;
        float r=dr*dm*Er+(0.04f*dm+dr*m)*Qr*specK+mr*EmissiveI,g=dg*dm*Eg+(0.04f*dm+dg*m)*Qg*specK+mg*EmissiveI,bl=db*dm*Eb+(0.04f*dm+db*m)*Qb*specK+mb*EmissiveI;
        float rim=(w0*edgeLight[a]+w1*edgeLight[b]+w2*edgeLight[c])*Effects.Rim/100f;r+=rim*0.38f;g+=rim*0.2f;bl+=rim*0.85f;
        cr[p]=r;cg[p]=g;cb[p]=bl;
  }
  /* ACES Filmic wie three.js (ACESFilmicToneMapping). */
  static void Aces(ref float r,ref float g,ref float b){
    float k=Exposure/0.6f;r*=k;g*=k;b*=k;
    float ir=0.59719f*r+0.35458f*g+0.04823f*b,ig=0.07600f*r+0.90834f*g+0.01566f*b,ib=0.02840f*r+0.13383f*g+0.83777f*b;
    ir=Fit(ir);ig=Fit(ig);ib=Fit(ib);
    r=1.60475f*ir-0.53108f*ig-0.07367f*ib;g=-0.10208f*ir+1.10813f*ig-0.00605f*ib;b=-0.00327f*ir-0.07276f*ig+1.07602f*ib;
  }
  static float Fit(float v){float a=v*(v+0.0245786f)-0.000090537f,d=v*(0.983729f*v+0.4329510f)+0.238081f;return a/d;}
  public void Dispose(){foreach(var b in extras.Values)b.Dispose();extras.Clear();}
}

/*
 * Fadenkreuz-Overlay: eigenes, durchklickbares Fenster (WS_EX_TRANSPARENT) außerhalb
 * von CS2, nie aktiviert, nimmt keinen Fokus. Kein Hook, keine Injektion, keine Eingaben.
 * Unabhaengig von Spiel-Paketen: aktives Client-Fenster oder Bildschirm, optional App-Filter.
 * Gezeichnet per Pixel-Alpha (Layered.Push), keine exklusive Vollbild-Unterstuetzung.
 */
/*
 * Chat-Overlay: uebersetzte CS2-Chatzeilen als eigenes, durchklickbares Fenster ueber der Stelle des
 * CS2-Chats (links unten). Wie das Fadenkreuz-Overlay nur im Vollbild-Fenstermodus mit CS2 vorn,
 * nie aktiviert, kein Eingriff ins Spiel. Die Zeilen kommen aus /api/state (chat.lines).
 */
/* Overlays über Spielen, die selbst „immer im Vordergrund“ sind (PC-Test 13.12.2026: ab dem zweiten Spielstart lag das
   Chat-Overlay hinter dem Spiel). Beim Einblenden und bei jedem Wechsel des Vordergrundfensters wieder ganz nach oben,
   ohne Aktivierung und ohne Fokuswechsel. */
/* Prozessname je Prozess-ID, höchstens 1 s alt (PC-Messung 14.12.2026: Process.GetProcessById(id).ProcessName
   kostet bei ~500 Prozessen 9 ms; je Mausmeldung aufgerufen hielt das den UI-Thread fest). Vordergrundfenster und
   Prozess-ID werden weiter jedes Mal frisch gelesen, nur der Name zur ID kommt aus dem Speicher. Kein Spielzugriff. */
static class ProcName {
  static int pid=-1,at;static string name="";
  static readonly Dictionary<int,KeyValuePair<int,string>> recent=new Dictionary<int,KeyValuePair<int,string>>();
  public static string Of(int id){
    if(id<=0)return "";
    int now=Environment.TickCount;
    if(id==pid&&unchecked(now-at)<1000)return name;
    KeyValuePair<int,string> hit;
    lock(recent){if(recent.TryGetValue(id,out hit)&&unchecked(now-hit.Key)<1000){pid=id;at=hit.Key;name=hit.Value;return name;}}
    string n="";try{using(var p=System.Diagnostics.Process.GetProcessById(id))n=p.ProcessName;}catch(Exception){n="";}
    lock(recent){if(recent.Count>64)recent.Clear();recent[id]=new KeyValuePair<int,string>(now,n);}
    pid=id;at=now;name=n;return n;
  }
}
static class OverlayZ {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hWnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  const uint NoSize=0x1,NoMove=0x2,NoActivate=0x10,NoOwnerZ=0x200;
  public static void Raise(Form f){if(f!=null&&f.IsHandleCreated)SetWindowPos(f.Handle,new IntPtr(-1),0,0,0,0,NoSize|NoMove|NoActivate|NoOwnerZ);}
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd,int cmd);
  /* Overlays nie aktivieren: Form.Show() machte das Fadenkreuz trotz ShowWithoutActivation zum Vordergrund, wenn es über
     dem eigenen Menüfenster lag; danach blendete es sich aus und das Menü verlor alle 250 ms den Fokus (PC-Test 13.12.2026).
     SW_SHOWNA (8) zeigt ohne Aktivieren; WinForms übernimmt den Zustand aus WM_SHOWWINDOW. */
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
  /* Im eigenen Prozess holt Windows das Overlay trotz SW_SHOWNA nach vorn (PC-Test 13.12.2026: Chat-Overlay über dem
     Menü, 247 von 247 Proben). Lag vorher ein eigenes Fenster vorn, bekommt es den Vordergrund sofort zurück; das ist
     innerhalb des eigenen Prozesses erlaubt. Fremde Fenster werden nie angefasst. */
  /* Den Vordergrund vor f.Handle lesen: das Anlegen des Fensters setzte mit Form.TopMost=true schon den Vordergrund
     (SetWindowPos ohne NOACTIVATE, PC-Test 13.12.2026). Overlays setzen deshalb kein TopMost mehr, oben hält sie
     WS_EX_TOPMOST in CreateParams und Raise(). */
  public static void ShowQuiet(Form f){
    if(f==null)return;IntPtr before=GetForegroundWindow();uint pid;GetWindowThreadProcessId(before,out pid);var h=f.Handle;
    CaptureGuard.Apply(f);ShowWindow(h,8);Raise(f);
    if(before!=IntPtr.Zero&&before!=h&&pid==Own&&GetForegroundWindow()!=before)SetForegroundWindow(before);
  }
  /* true, wenn neu eingeordnet wurde. */
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hWnd,uint cmd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd,out Rect r);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd,out uint pid);
  struct Rect{public int Left,Top,Right,Bottom;}
  static readonly uint Own=(uint)System.Diagnostics.Process.GetCurrentProcess().Id;
  static readonly Dictionary<IntPtr,int> Shown=new Dictionary<IntPtr,int>(),LastCheck=new Dictionary<IntPtr,int>();
  /* Liegt ein sichtbares fremdes Fenster über dem Overlay und überdeckt es? Spiele heben sich teils mehrmals kurz
     hintereinander ohne Vordergrundwechsel (PC-Test 13.12.2026: 1 von 5 Starts verdeckt). Höchstens 64 Fenster. */
  static bool Covered(Form f){
    Rect me;if(!GetWindowRect(f.Handle,out me))return false;
    uint own=Own;
    IntPtr w=GetWindow(f.Handle,3);
    for(int n=0;w!=IntPtr.Zero&&n<64;n++,w=GetWindow(w,3)){
      if(!IsWindowVisible(w))continue;
      uint pid;GetWindowThreadProcessId(w,out pid);if(pid==own)continue;
      Rect r;if(!GetWindowRect(w,out r))continue;
      if(r.Left<me.Right&&r.Right>me.Left&&r.Top<me.Bottom&&r.Bottom>me.Top)return true;
    }
    return false;
  }
  public static bool Keep(Form f,ref IntPtr front,bool force){
    var now=GetForegroundWindow();
    if(!force&&now==front){
      /* Sparsam, auch für den Low-Resource-Modus: nur Fensterliste lesen, kein Bild; in den ersten 5 s nach dem Einblenden
         bei jedem Takt (Spiele heben sich beim Start), danach höchstens einmal pro Sekunde. */
      if(f==null||!f.IsHandleCreated)return false;
      int tick=Environment.TickCount,shown,last;
      if(!Shown.TryGetValue(f.Handle,out shown))shown=tick;
      LastCheck.TryGetValue(f.Handle,out last);
      if(tick-shown>5000&&tick-last<1000)return false;
      LastCheck[f.Handle]=tick;
      if(!Covered(f))return false;
    } else if(f!=null&&f.IsHandleCreated)Shown[f.Handle]=Environment.TickCount;
    front=now;Raise(f);return true;
  }
}
class ChatOverlay : Form {
  int appearanceSize=100;
  public void SetSize(int value){value=Math.Max(75,Math.Min(175,value));if(appearanceSize!=value){appearanceSize=value;drawn="";}}
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window,int index);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int SetWindowLong(IntPtr window,int index,int value);
  readonly System.Windows.Forms.Timer check=new System.Windows.Forms.Timer{Interval=250};
  System.Collections.IList lines;string drawn="",header="";bool wanted,warn,moving,dragging;Point grab;Size shown;
  /* Linke untere Ecke des Overlays in Bildschirmkoordinaten (auch auf einem zweiten Bildschirm); null = Standard unten mittig. */
  public Point? Anchor;
  /* Meldet die neue Position nach dem Verschieben, damit die Figur sie in desktop.json speichert. */
  public Action<Point?> Moved;
  /* Chat-Fenster (Nutzerwunsch 22.11.2026): fängt in seiner Fläche die Maus (nie den Fokus), lässt sich jederzeit ziehen,
     steht auf jedem Bildschirm, aber nur solange CS2 läuft. Sonst das durchklickbare Overlay über dem Spiel. */
  public bool Free;bool cs2Running;DateTime cs2Checked=DateTime.MinValue;
  /* Chat-Übersetzer für alle Spiele (Nutzerentscheid 12.12.2026): Overlay auch über den Programmen, deren markierten
     Chatbereich TecMon liest. Nur Prozessnamen, kein Zugriff auf den Prozess. */
  bool cs2Target=true;readonly List<string> appTargets=new List<string>();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window,out int process);
  /* Chat verdecken (Nutzerwunsch 13.12.2026, Vorbild Game Chat Translator): liegt ein Programm mit markiertem Bereich vorn, steht
     das Overlay deckend genau über diesem Bereich und zeigt nur die übersetzten Zeilen. Nur wenn Windows das Fenster aus
     Bildschirmfotos ausnimmt (WDA_EXCLUDEFROMCAPTURE, ab Windows 10 2004): dann liest die Texterkennung weiter den echten
     Chat darunter. Sonst bleibt es das normale Overlay. Bereich nur als Anteile (Zehntausendstel) vom Dienst. */
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr window,uint affinity);
  readonly Dictionary<string,Rectangle> coverRegions=new Dictionary<string,Rectangle>();readonly Dictionary<string,int> coverOpacities=new Dictionary<string,int>();
  System.Collections.IList coverLines,coverAll;bool excluded,coverFailed;public bool Excluded{get{return excluded;}}public int coverOpacity=100,coverLimit=6;
  public void SetCovers(System.Collections.IList covers,System.Collections.IList history,int limit){
    coverLimit=Math.Max(1,Math.Min(50,limit));
    coverRegions.Clear();coverOpacities.Clear();coverAll=history;coverLines=history;
    if(covers!=null)foreach(object raw in covers){var d=raw as Dictionary<string,object>;if(d==null)continue;string app=Str(d,"app").ToLowerInvariant();if(app.Length==0||app.Length>64)continue;
      int x=Num(d,"x",-1,0,10000),y=Num(d,"y",-1,0,10000),w=Num(d,"w",0,0,10000),h=Num(d,"h",0,0,10000);if(x<0||y<0||w<50||h<50)continue;coverRegions[app]=new Rectangle(x,y,Math.Min(w,10000-x),Math.Min(h,10000-y));
      coverOpacities[app]=Num(d,"o",100,40,100);}
  }
  /* Bereich in Bildschirmpunkten, wenn ein Programm mit „Chat verdecken“ vorn liegt; gleiche Rechnung wie der Lese-Helfer. */
  bool CoverInFront(out Rectangle area){
    area=Rectangle.Empty;if(coverRegions.Count==0)return false;
    try{IntPtr window=GetForegroundWindow();int id;GetWindowThreadProcessId(window,out id);if(id==0)return false;Rectangle r;string app;
      app=ProcName.Of(id).ToLowerInvariant();if(!coverRegions.TryGetValue(app,out r))return false;
      int o;coverOpacity=coverOpacities.TryGetValue(app,out o)?o:100;
      /* Nur Zeilen dieses Spiels (Chat aller Spiele trägt das Programm, der CS2-Chat aus console.log keins). */
      var rows=new System.Collections.ArrayList();
      if(coverAll!=null)foreach(object raw in coverAll){var d=raw as Dictionary<string,object>;if(d==null)continue;string from=Str(d,"app").ToLowerInvariant();
        if(from==app||(from.Length==0&&app=="cs2"))rows.Add(d);}
      /* Erst nach dem Spiel filtern, dann die Zeilenzahl begrenzen (neueste zuerst behalten). */
      if(rows.Count>coverLimit)rows.RemoveRange(0,rows.Count-coverLimit);
      coverLines=rows;
      var m=Screen.FromHandle(window).Bounds;if(m.Width<=0||m.Height<=0)return false;
      area=CoverArea(m,r);return area.Width>=48&&area.Height>=24;}catch(Exception){return false;}
  }
  public static Rectangle CoverArea(Rectangle monitor,Rectangle region){
    int x=monitor.Left+(int)((long)monitor.Width*region.X/10000),y=monitor.Top+(int)((long)monitor.Height*region.Y/10000);
    return new Rectangle(x,y,Math.Max(8,(int)((long)monitor.Width*region.Width/10000)),Math.Max(8,(int)((long)monitor.Height*region.Height/10000)));
  }
  /* Aus Fotos ausnehmen bzw. wieder normal; schlägt es einmal fehl (älteres Windows), nicht mehr verdecken. */
  bool Exclude(bool on,bool latch=true){
    if(on==excluded)return true;if(on&&latch&&coverFailed)return false;
    /* Stream-sicher hält das Fenster ohnehin aus Aufnahmen heraus; „wieder normal“ ändert dann nichts. */
    uint want=on||CaptureGuard.On?0x11u:0u;
    try{if(SetWindowDisplayAffinity(Handle,want)){excluded=on;CaptureGuard.Mark(Handle,want);return true;}}catch(Exception){}
    /* Nur ein Fehlschlag beim Verdecken sperrt weitere Versuche; das Chat-Fenster versucht es jedes Mal neu. */
    if(on&&latch)coverFailed=true;else if(!on)excluded=false;return false;
  }
  public void SetTargets(bool cs2,System.Collections.IList apps){cs2Target=cs2;appTargets.Clear();if(apps!=null)foreach(object a in apps){string name=Convert.ToString(a).ToLowerInvariant();if(name.Length>0&&name.Length<=64)appTargets.Add(name);}}
  bool AppInFront(out Rectangle bounds){
    bounds=Rectangle.Empty;if(appTargets.Count==0)return false;
    try{IntPtr window=GetForegroundWindow();int id;GetWindowThreadProcessId(window,out id);if(id==0)return false;
      if(!appTargets.Contains(ProcName.Of(id).ToLowerInvariant()))return false;
      /* Schliesst sich das Fenster gerade, meldet Windows 0x0: dann nichts zeichnen (Absturz beim Spielende, PC-Test 13.12.2026). */
      bounds=Screen.FromHandle(window).Bounds;return bounds.Width>0&&bounds.Height>0;}catch(Exception){return false;}
  }
  /* Chat-Fenster: sichtbar, solange CS2 (falls Ziel) oder eines der markierten Spiele läuft; nur Prozessnamen, alle 2 s. */
  bool appRunning;DateTime appChecked=DateTime.MinValue;
  bool TargetRunning(){
    if(cs2Target&&Cs2Running())return true;
    if(appTargets.Count==0)return false;
    if((DateTime.Now-appChecked).TotalSeconds>=2){appChecked=DateTime.Now;appRunning=false;
      foreach(string name in appTargets){try{var found=System.Diagnostics.Process.GetProcessesByName(name);if(found.Length>0)appRunning=true;foreach(var p in found)p.Dispose();}catch{}if(appRunning)break;}}
    return appRunning;
  }
  bool Cs2Running(){if((DateTime.Now-cs2Checked).TotalSeconds>=2){cs2Checked=DateTime.Now;try{var found=System.Diagnostics.Process.GetProcessesByName("cs2");cs2Running=found.Length>0;foreach(var p in found)p.Dispose();}catch{cs2Running=false;}}return cs2Running;}
  protected override bool ShowWithoutActivation {get{return true;}}
  /* WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TRANSPARENT (durchklickbar, außer beim Verschieben) */
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x8|0x80000|0x20;return p;}}
  /* Titel „TecMon Chat“ nicht ändern: der Texterkennungs-Helfer (screen-chat.mjs, OwnOverlays) schwärzt Fenster mit diesem Titel. */
  public ChatOverlay(){Text="TecMon Chat";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Size=new Size(10,10);check.Tick+=(s,e)=>{try{Update2();}catch(Exception){drawn="";if(Visible)Hide();}};}
  public bool Moving {get{return moving;}}
  /* Während der Nutzer das Chat-Fenster zieht, darf das Polling die gespeicherte Position nicht zurückschreiben. */
  public bool Dragging {get{return dragging;}}
  public void Apply(bool on,System.Collections.IList next,string head,bool warning){Apply(on,next,head,warning,false);}
  /* Aussehen aus den Einstellungen (Nutzerwunsch 22.11.2026, getrennt für Overlay und Chat-Fenster und frei gestaltbar seit 04.12.2026):
     Breite in %, Schrift in px bei 1080p, Farben nur als geprüfte Hexwerte, Hintergrund in %, Form aus Shapes, Rahmen und Schatten. */
  public static readonly string[] Shapes={"cut","plain","round","hud","pixel"};
  int lookWidth=30,lookFont=15,lookBackground=30;Color lookColor=Color.FromArgb(255,243,241,247),lookFill=Color.FromArgb(255,15,12,22),lookAccent=Color.FromArgb(255,167,139,250),lookName=Color.FromArgb(255,232,197,115);
  string lookShape="cut";bool lookFrame=true,lookShadow=true;
  /* Hintergrund-Muster und lokale Schriftart (Nutzerwunsch 13.12.2026). Muster nur aus Textures, selbst gezeichnet, keine Bilder.
     Schrift nur, wenn sie installiert ist; Zeilen mit Kyrillisch, Griechisch, Japanisch usw. nehmen immer die Standardschrift. */
  public static readonly string[] Textures={"none","carbon","grid","scan","dots","stars","glow"};
  string lookTexture="none",lookFace="";
  public string Shape {get{return lookShape;}}
  static HashSet<string> installedFonts;
  public static HashSet<string> InstalledFonts(){
    if(installedFonts!=null)return installedFonts;var set=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    try{using(var fonts=new System.Drawing.Text.InstalledFontCollection())foreach(var f in fonts.Families)if(f.Name.Length>0&&f.Name.Length<=48)set.Add(f.Name);}catch{}
    installedFonts=set;return set;
  }
  /* Schrift ohne passende Zeichen: alles ab Griechisch (außer Satzzeichen/Symbole von U+2000 bis U+206F) bekommt die Standardschrift. */
  public static bool NeedsDefaultFont(string text){if(text==null)return false;foreach(char c in text)if(c>=0x0370&&!(c>=0x2000&&c<=0x206F))return true;return false;}
  /* Muster als Kachel, aus Akzent- und Schriftfarbe; bei „glow“ ein Verlauf statt Kachel. */
  public static Brush TextureBrush(string texture,Color accent,Color text,int alpha,RectangleF area){
    if(texture=="glow")return new System.Drawing.Drawing2D.LinearGradientBrush(new RectangleF(area.X,area.Y,Math.Max(1,area.Width),Math.Max(1,area.Height)),Color.FromArgb(Math.Min(255,alpha),accent),Color.FromArgb(0,accent),0f);
    int size=texture=="stars"?64:texture=="grid"?14:texture=="scan"?4:8;var tile=new Bitmap(size,size,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
    using(var g=Graphics.FromImage(tile)){
      g.Clear(Color.Transparent);
      /* Dezent (Nutzer-PC 13.12.2026): die gewählte Füllfarbe bleibt sichtbar, Carbon dunkelt nur ab und hat einen Hauch Akzent. */
      if(texture=="carbon"){using(var a=new SolidBrush(Color.FromArgb(alpha*70/100,0,0,0)))using(var b=new SolidBrush(Color.FromArgb(alpha*22/100,accent))){g.FillRectangle(a,0,0,4,4);g.FillRectangle(a,4,4,4,4);g.FillRectangle(b,4,0,4,1);g.FillRectangle(b,0,4,4,1);}}
      else if(texture=="grid"){using(var pen=new Pen(Color.FromArgb(alpha*55/100,accent),1f)){g.DrawLine(pen,0,0,size,0);g.DrawLine(pen,0,0,0,size);}}
      else if(texture=="scan"){using(var b=new SolidBrush(Color.FromArgb(alpha*60/100,0,0,0)))g.FillRectangle(b,0,0,size,1);using(var b=new SolidBrush(Color.FromArgb(alpha*18/100,accent)))g.FillRectangle(b,0,2,size,1);}
      else if(texture=="dots"){using(var b=new SolidBrush(Color.FromArgb(alpha*60/100,accent)))g.FillRectangle(b,3,3,2,2);}
      else if(texture=="stars"){var random=new Random(7);for(int i=0;i<14;i++){int x=random.Next(size),y=random.Next(size),a=alpha*(30+random.Next(70))/100;using(var b=new SolidBrush(Color.FromArgb(a,i%4==0?accent:text)))g.FillRectangle(b,x,y,i%5==0?2:1,i%5==0?2:1);}}
    }
    var brush=new System.Drawing.TextureBrush(tile,System.Drawing.Drawing2D.WrapMode.Tile);tile.Dispose();return brush;
  }
  public static Color Hex(string hex,Color fallback){if(hex==null||hex.Length!=6)return fallback;try{return Color.FromArgb(255,Convert.ToInt32(hex.Substring(0,2),16),Convert.ToInt32(hex.Substring(2,2),16),Convert.ToInt32(hex.Substring(4,2),16));}catch{return fallback;}}
  public void SetLook(Dictionary<string,object> look){
    if(look==null)return;
    int w=Num(look,"width",30,15,70),f=Num(look,"font",15,10,32),b=Num(look,"background",30,0,100);
    Color c=Hex(Str(look,"color"),lookColor),fill=Hex(Str(look,"fill"),Color.FromArgb(255,15,12,22)),accent=Hex(Str(look,"accent"),Color.FromArgb(255,167,139,250)),name=Hex(Str(look,"name"),Color.FromArgb(255,232,197,115));
    string shape=Str(look,"shape");if(Array.IndexOf(Shapes,shape)<0)shape="cut";
    bool frame=!look.ContainsKey("frame")||Str(look,"frame")=="True",shadow=!look.ContainsKey("shadow")||Str(look,"shadow")=="True";
    string texture=Str(look,"texture");if(Array.IndexOf(Textures,texture)<0)texture="none";
    string face=Str(look,"face");if(face.Length>48||!InstalledFonts().Contains(face))face="";
    if(w!=lookWidth||f!=lookFont||b!=lookBackground||c!=lookColor||fill!=lookFill||accent!=lookAccent||name!=lookName||shape!=lookShape||frame!=lookFrame||shadow!=lookShadow||texture!=lookTexture||face!=lookFace){
      lookWidth=w;lookFont=f;lookBackground=b;lookColor=c;lookFill=fill;lookAccent=accent;lookName=name;lookShape=shape;lookFrame=frame;lookShadow=shadow;lookTexture=texture;lookFace=face;drawn="";
    }
  }
  /* Umriss einer Chatzeile bzw. der Kopfzeile in der gewählten Form. */
  public static System.Drawing.Drawing2D.GraphicsPath RowPath(string shape,int x,int y,int w,int h,int cut){
    var path=new System.Drawing.Drawing2D.GraphicsPath();int r=x+w-1,bottom=y+h-1;cut=Math.Max(2,Math.Min(cut,Math.Min(w,h)/2-1));
    if(shape=="plain")path.AddRectangle(new Rectangle(x,y,w-1,h-1));
    else if(shape=="round"){int d=Math.Max(4,Math.Min(cut*3,Math.Min(w,h)-2));path.AddArc(x,y,d,d,180,90);path.AddArc(r-d,y,d,d,270,90);path.AddArc(r-d,bottom-d,d,d,0,90);path.AddArc(x,bottom-d,d,d,90,90);path.CloseFigure();}
    else if(shape=="hud"){int c=Math.Min((int)(cut*1.6f),h/2-1);path.AddPolygon(new[]{new Point(x+c,y),new Point(r,y),new Point(r,bottom-c),new Point(r-c,bottom),new Point(x,bottom),new Point(x,y+c)});}
    else if(shape=="pixel"){int s=Math.Max(2,cut/2);path.AddPolygon(new[]{new Point(x+2*s,y),new Point(r-2*s,y),new Point(r-2*s,y+s),new Point(r-s,y+s),new Point(r-s,y+2*s),new Point(r,y+2*s),new Point(r,bottom-2*s),new Point(r-s,bottom-2*s),new Point(r-s,bottom-s),new Point(r-2*s,bottom-s),new Point(r-2*s,bottom),new Point(x+2*s,bottom),new Point(x+2*s,bottom-s),new Point(x+s,bottom-s),new Point(x+s,bottom-2*s),new Point(x,bottom-2*s),new Point(x,y+2*s),new Point(x+s,y+2*s),new Point(x+s,y+s),new Point(x+2*s,y+s)});}
    else path.AddPolygon(new[]{new Point(x+cut,y),new Point(r-cut,y),new Point(r,y+cut),new Point(r,bottom-cut),new Point(r-cut,bottom),new Point(x+cut,bottom),new Point(x,bottom-cut),new Point(x,y+cut)});
    return path;
  }
  static int Num(Dictionary<string,object> d,string k,int fallback,int min,int max){object v;if(d==null||!d.TryGetValue(k,out v)||v==null)return fallback;try{return Math.Min(max,Math.Max(min,Convert.ToInt32(v)));}catch{return fallback;}}
  public void Apply(bool on,System.Collections.IList next,string head,bool warning,bool free){if(free!=Free){Free=free;drawn="";if(!moving)ClickThrough(!free);}wanted=on;lines=next;header=head??"";warn=warning;if(wanted||moving)check.Start();else{check.Stop();if(Visible)Hide();}Update2();}
  /* Verschieben: Fenster fängt kurz die Maus (nie den Fokus), zeigt Beispielzeilen und steht auch ohne CS2 vorn. Rechtsklick oder Doppelklick beendet. */
  public void StartMove(){if(moving)return;moving=true;ClickThrough(false);check.Start();drawn="";Update2();}
  public void StopMove(bool save){if(!moving)return;moving=false;dragging=false;Anchor=Snap(Anchor);ClickThrough(!Free);drawn="";if(save&&Moved!=null)Moved(Anchor);if(!wanted){check.Stop();if(Visible)Hide();}else Update2();}
  public void ResetPosition(){SetAnchor(null);}
  public void SetAnchor(Point? p){Anchor=p;drawn="";Update2();}
  void ClickThrough(bool on){if(!IsHandleCreated)return;int style=GetWindowLong(Handle,-20);SetWindowLong(Handle,-20,on?style|0x20:style&~0x20);}
  static string Str(Dictionary<string,object> d,string k){object v;return d!=null&&d.TryGetValue(k,out v)&&v!=null?Convert.ToString(v):"";}
  /* Eine gespeicherte Position gilt nur, solange sie auf einem angeschlossenen Bildschirm liegt. */
  static bool OnScreen(Point p){foreach(var screen in Screen.AllScreens)if(screen.Bounds.Contains(new Point(p.X+4,p.Y-4)))return true;return false;}
  /* Etwas über den Rand gezogen (bis EdgeSlack Pixel) zählt noch als dieser Bildschirm und wird hineingeschoben; sonst sprang
     das Fenster in die Mitte zurück (Nutzer-PC 13.12.2026: Unterkante 16 px unter dem Rand). Weit weg = Bildschirm fehlt. */
  const int EdgeSlack=200;
  static Point? Snap(Point? anchor){
    if(!anchor.HasValue||OnScreen(anchor.Value))return anchor;
    var p=anchor.Value;Rectangle best=Rectangle.Empty;long bestDist=long.MaxValue;
    foreach(var screen in Screen.AllScreens){var b=screen.Bounds;long dx=p.X<b.Left?b.Left-p.X:p.X>b.Right-8?p.X-(b.Right-8):0,dy=p.Y>b.Bottom?p.Y-b.Bottom:p.Y<b.Top+8?b.Top+8-p.Y:0;long d=dx*dx+dy*dy;if(d<bestDist){bestDist=d;best=b;}}
    if(bestDist>(long)EdgeSlack*EdgeSlack)return anchor;
    return new Point(Math.Max(best.Left,Math.Min(best.Right-8,p.X)),Math.Max(best.Top+8,Math.Min(best.Bottom,p.Y)));
  }
  IntPtr zFront=IntPtr.Zero;
  void Update2(){
    Rectangle bounds;
    Anchor=Snap(Anchor);
    if(moving){
      /* Beim Verschieben die Größe vom Bildschirm mit der Position nehmen, sonst vom Hauptbildschirm. */
      bounds=Anchor.HasValue&&OnScreen(Anchor.Value)?Screen.FromPoint(Anchor.Value).Bounds:Screen.PrimaryScreen.Bounds;
      Rectangle game;if(CrosshairOverlay.Cs2Borderless(out game))bounds=game;
    } else {
      /* Die Kopfzeile steht immer, solange das Overlay an ist: so sieht man, dass TecMon mitliest, auch ohne Nachrichten. */
      if(!wanted||(header.Length==0&&(lines==null||lines.Count==0))){if(Visible)Hide();return;}
      /* Verdecken hat Vorrang, auch vor dem Chat-Fenster: liegt ein markiertes Spiel vorn, steht die Übersetzung über dessen Chat
         (durchklickbar); sonst das Fenster an seiner Stelle. */
      Rectangle area;int need=0,screenH=0;
      if(CoverInFront(out area)&&Exclude(true)){
        /* Nur so hoch wie die frischen Zeilen, unten am Bereich (Nutzerwunsch 13.12.2026: ganze Fläche verdeckte zu viel
           von CS2). Ohne frische Zeilen nichts verdecken; der Originalchat ist dann sichtbar. Ist das Chat-Fenster an, steht
           es in dieser Zeit wieder an seiner Stelle (Nutzermeldung 17.12.2026: Übersetzung verschwand nach 30 s ganz). */
        screenH=Screen.FromRectangle(area).Bounds.Height;need=CoverHeight(area.Width,area.Height,screenH);
        if(need<=0&&!Free){if(Visible)Hide();drawn="";return;}
      }
      if(need>0){
        if(Free)ClickThrough(true);
        bounds=new Rectangle(area.Left,area.Bottom-need,area.Width,need);
        string ckey="cover"+TecMon.Json.Serialize(coverLines)+header+warn+bounds+coverOpacity;
        if(Visible)OverlayZ.Keep(this,ref zFront,false);
        if(ckey==drawn&&Visible)return;
        drawn=ckey;
        using(var bitmap=PaintCover(bounds.Size,screenH)){shown=bitmap.Size;Location=bounds.Location;Size=bitmap.Size;Layered.Push(this,bitmap,bounds.Location);}
        if(!Visible){OverlayZ.ShowQuiet(this);OverlayZ.Keep(this,ref zFront,true);}
        return;
      }
      if(Free){if(!TargetRunning()){if(Visible)Hide();return;}bounds=Anchor.HasValue&&OnScreen(Anchor.Value)?Screen.FromPoint(Anchor.Value).Bounds:Screen.PrimaryScreen.Bounds;}
      else if(!(cs2Target&&CrosshairOverlay.Cs2Borderless(out bounds))&&!AppInFront(out bounds)){if(Visible)Hide();return;}
    }
    /* Chat-Fenster nie im Foto des Lese-Helfers: liegt es auf dem markierten Chat, würde es sonst geschwärzt und die neueste
       Zeile ginge verloren (PC-Test 13.12.2026, CS2). Das Overlay über dem Spiel bleibt normal sichtbar (Aufnahmen). */
    if(Free&&!moving)Exclude(true,false);else if(excluded)Exclude(false);
    string key=TecMon.Json.Serialize(lines)+header+warn+bounds+moving+Anchor;
    if(Visible)OverlayZ.Keep(this,ref zFront,false);
    if(key==drawn&&Visible)return;
    drawn=key;Push(bounds);
    if(!Visible){OverlayZ.ShowQuiet(this);OverlayZ.Keep(this,ref zFront,true);}
    if(moving||Free)ClickThrough(false);
  }
  protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);if(!moving&&!Free)return;if(!moving&&e.Button!=MouseButtons.Left)return;if(e.Button==MouseButtons.Right){StopMove(true);return;}if(e.Button==MouseButtons.Left){dragging=true;grab=new Point(Cursor.Position.X-Left,Cursor.Position.Y-Top);}}
  protected override void OnMouseMove(MouseEventArgs e){base.OnMouseMove(e);if((!moving&&!Free)||!dragging)return;var at=new Point(Cursor.Position.X-grab.X,Cursor.Position.Y-grab.Y);Anchor=new Point(at.X,at.Y+shown.Height);Update2();}
  protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);bool was=dragging;dragging=false;if(was){Anchor=Snap(Anchor);drawn="";Update2();}if(was&&Free&&!moving&&Moved!=null)Moved(Anchor);}
  protected override void OnMouseDoubleClick(MouseEventArgs e){base.OnMouseDoubleClick(e);if(moving)StopMove(true);}
  void Push(Rectangle bounds){
    if(!IsHandleCreated)return;
    float scale;
    using(var bitmap=Paint(bounds,out scale)){
      if(bitmap==null){if(Visible)Hide();return;}
      /* Standard: ganz unten mittig am CS2-Bildschirm, zwischen Lebens- und Munitionsanzeige. Sonst die gespeicherte Position. */
      Point at;int height=bitmap.Height,width=bitmap.Width;
      if(Anchor.HasValue&&OnScreen(Anchor.Value)){
        var p=Anchor.Value;
        /* Overlay (nicht das freie Chat-Fenster): die gespeicherte Stelle gilt relativ zum Bildschirm. Läuft das Spiel auf einem
           anderen Bildschirm, an die gleiche Stelle dort (PC-Test 13.12.2026: Overlay blieb sonst auf dem Hauptmonitor). */
        if(!Free&&!moving){
          var from=Screen.FromPoint(new Point(p.X,Math.Max(p.Y-1,0))).Bounds;var to=Screen.FromRectangle(bounds).Bounds;
          if(from!=to)p=new Point(to.Left+(int)((long)(p.X-from.Left)*to.Width/Math.Max(1,from.Width)),to.Top+(int)((long)(p.Y-from.Top)*to.Height/Math.Max(1,from.Height)));
        }
        at=new Point(p.X,p.Y-height);
      }
      else at=new Point(bounds.Left+(bounds.Width-width)/2,bounds.Bottom-height-(int)(2*scale));
      shown=bitmap.Size;Location=at;Size=bitmap.Size;Layered.Push(this,bitmap,at);
    }
  }
  /* Zeichnet Kopfzeile und Chatzeilen für einen Bildschirm; null, wenn nichts zu zeigen ist. Selbsttests rufen es direkt auf. */
  public Bitmap Paint(Rectangle bounds,out float scale){
    scale=Math.Max(0.6f,bounds.Height/1080f)*appearanceSize/100f;
    if(bounds.Width<=48||bounds.Height<=48)return null;
    int width=Math.Min(bounds.Width-24,(int)(bounds.Width*lookWidth/100f*appearanceSize/100f)),pad=(int)(8*scale),cut=(int)(8*scale);
    var source=lines;string title=header;bool gold=warn;
    if(moving){
      source=new List<object>{new Dictionary<string,object>{{"channel","all"},{"name",UiText.T("Beispiel")},{"lang","en"},{"translated","True"},{"text",UiText.T("So sieht eine übersetzte Nachricht aus.")}}};
      title=UiText.T("VERSCHIEBEN: mit der Maus ziehen · Rechtsklick oder Doppelklick = fertig");gold=true;
    }
    using(var nameFont=new Font("Segoe UI Semibold",12f*scale,FontStyle.Regular,GraphicsUnit.Pixel))
    using(var textFont=new Font("Segoe UI Semibold",lookFont*scale,FontStyle.Regular,GraphicsUnit.Pixel))
    using(var faceFont=lookFace.Length>0?new Font(lookFace,lookFont*scale,FontStyle.Regular,GraphicsUnit.Pixel):null)
    using(var measure=new Bitmap(1,1))using(var mg=Graphics.FromImage(measure)){
      var rows=new List<string[]>();var heights=new List<int>();var fonts=new List<Font>();int total=0;int gap=(int)Math.Max(1,pad*0.25f);
      if(source!=null)foreach(object raw in source){
        var d=raw as Dictionary<string,object>;if(d==null)continue;
        string channel=Str(d,"channel"),team=Str(d,"team");
        /* Wie im CS2-Chat (Nutzerwunsch 09.12.2026): „[ALLE] Name: Nachricht“, Kennung vorn, Name in der Teamfarbe. */
        /* Andere Spiele (Texterkennung): ohne bekannten Kanal keine Kennung, ohne Namen nur der Text. */
        /* Chatregeln (Nutzerwunsch 13.12.2026): andere Spiele bringen den Namen der Regel („Gruppe“) und ihre Farbe mit. */
        string rule=Str(d,"tag");
        string tag=channel=="screen"?(rule.Length>0?"["+rule+"]":""):"["+ChatTag(channel)+"]",who=Str(d,"name");
        string head=who.Length>0?(tag.Length>0?tag+" ":"")+who+(Str(d,"dead")=="True"?" †":"")+":":tag;
        string text=(head.Length>0?head+" ":"")+Str(d,"text");
        var rowFont=faceFont!=null&&!NeedsDefaultFont(text)?faceFont:textFont;
        var size=mg.MeasureString(text,rowFont,width-2*pad);
        int h=(int)Math.Ceiling(size.Height);
        rows.Add(new[]{head,text,channel,team,tag,Str(d,"ink"),Str(d,"lineColor"),Str(d,"textInk")});heights.Add(h);fonts.Add(rowFont);total+=h;
      }
      int block=rows.Count>0?total+2*gap:0;
      int headH=title.Length>0?(int)(nameFont.GetHeight()+2*pad*0.6f):0;
      if(rows.Count==0&&headH==0)return null;
      int height=Math.Max(1,block+(rows.Count>0&&headH>0?(int)(4*scale):0)+headH);
      var bitmap=new Bitmap(width,height,System.Drawing.Imaging.PixelFormat.Format32bppArgb);{
        using(var g=Graphics.FromImage(bitmap)){
          g.Clear(Color.Transparent);g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
          int y=0;
          /* Alle Nachrichten in einem Block direkt untereinander, ohne Leerraum dazwischen (Nutzerwunsch 09.12.2026). */
          if(rows.Count>0){
            using(var shape=RowPath(lookShape,0,0,width,block,cut)){
              using(var fill=new SolidBrush(Color.FromArgb(Math.Min(235,lookBackground*235/100),lookFill)))g.FillPath(fill,shape);
              if(lookTexture!="none")using(var tex=TextureBrush(lookTexture,lookAccent,lookColor,Math.Min(110,25+lookBackground*85/100),new RectangleF(0,0,width,block)))g.FillPath(tex,shape);
              if(lookFrame)using(var edge=new Pen(Color.FromArgb(150,lookAccent),Math.Max(1f,scale)))g.DrawPath(edge,shape);
            }
            y=gap;
            for(int i=0;i<rows.Count;i++){
              int h=heights[i];
              Color nameInk=HexInk(rows[i][5],TeamInk(rows[i][3],NameInk(lookName,lookColor)));
              /* Eigene Zeile oder Erwähnung des eigenen Namens: ganze Zeile in dieser Farbe, vor der Farbe der Regel. */
              Color rowInk=HexInk(rows[i][6],HexInk(rows[i][7],lookColor));if(rows[i][6].Length>0)nameInk=rowInk;
              if(lookShape=="hud")using(var bar=new SolidBrush(nameInk))g.FillRectangle(bar,0,y,Math.Max(2,(int)(2*scale)),h);
              var line=new RectangleF(pad,y,width-2*pad,h+gap);
              var rowFont=fonts[i];
              Shadowed(g,rows[i][1],rowFont,rowInk,line,scale,lookShadow);
              /* „[Kennung] Name:“ in Team- bzw. Namensfarbe, die Kennung in der Schriftfarbe (Chatregel mit Farbe: deren Farbe).
                 Immer dieselbe ganze Zeile nachzeichnen, nur auf die Fläche von Kopf bzw. Kennung beschnitten: mit Ersatzschrift
                 (Japanisch usw.) liefe der Kopf allein anders als in der Zeile und stünde doppelt versetzt (PC-Test 13.12.2026). */
              InkPart(g,rows[i][1],rows[i][0].Length,rowFont,nameInk,line);
              InkPart(g,rows[i][1],rows[i][4].Length,rowFont,rows[i][5].Length>0||rows[i][6].Length>0?nameInk:rowInk,line);
              y+=h;
            }
            y=block+(headH>0?(int)(4*scale):0);
          }
          if(headH>0){
            using(var bar=RowPath(lookShape,0,y,width,headH,cut)){
              using(var fill=new SolidBrush(Color.FromArgb(moving?170:Free?170:60,lookFill)))g.FillPath(fill,bar);
              /* Warnungen bleiben gold, damit sie in jeder Farbwahl als Hinweis erkennbar sind. */
              if(lookFrame||gold)using(var edge=new Pen(gold?Color.FromArgb(220,232,197,115):Color.FromArgb(150,lookAccent),Math.Max(1f,scale)))g.DrawPath(edge,bar);
            }
            Shadowed(g,title,nameFont,gold?Color.FromArgb(255,232,197,115):Color.FromArgb(235,Mix(lookAccent,lookColor)),new RectangleF(pad,y+pad*0.6f,width-2*pad,headH),scale,lookShadow);
          }
        }
        return bitmap;
      }
    }
  }
  /* „Chat verdecken“: deckende Fläche in Größe des markierten Bereichs, Kopfzeile oben, die neuesten Zeilen unten wie im
     Spielchat; ältere Zeilen, die nicht mehr passen, fallen oben weg. Selbsttests rufen es direkt auf. */
  /* Text einer Zeile in der Abdeckung, Kennung und Name vorn. */
  string CoverRow(Dictionary<string,object> d,out string tag,out string head){
    string channel=Str(d,"channel"),rule=Str(d,"tag"),who=Str(d,"name");
    tag=channel=="screen"?(rule.Length>0?"["+rule+"]":""):"["+ChatTag(channel)+"]";
    head=who.Length>0?(tag.Length>0?tag+" ":"")+who+(Str(d,"dead")=="True"?" †":"")+":":tag;
    return (head.Length>0?head+" ":"")+Str(d,"text");
  }
  /* Benötigte Höhe der Abdeckung: Zeilen von unten, bis der markierte Bereich voll ist; 0 = keine Zeilen. Die Kopfzeile
     steht nur bei einer Warnung (sonst verdeckt sie unnötig Spiel). */
  public int CoverHeight(int width,int maxHeight,int screenHeight){
    bool warning=warn&&header.Length>0;
    if(!warning&&(coverLines==null||coverLines.Count==0))return 0;
    float scale=Math.Max(0.6f,screenHeight/1080f)*appearanceSize/100f;int pad=(int)Math.Max(3,6*scale);width=Math.Max(48,width);
    using(var probe=new Bitmap(1,1))using(var g=Graphics.FromImage(probe))
    using(var nameFont=new Font("Segoe UI Semibold",11f*scale,FontStyle.Regular,GraphicsUnit.Pixel))
    using(var textFont=new Font("Segoe UI Semibold",lookFont*scale,FontStyle.Regular,GraphicsUnit.Pixel))
    using(var faceFont=lookFace.Length>0?new Font(lookFace,lookFont*scale,FontStyle.Regular,GraphicsUnit.Pixel):null){
      int used=2*pad,rows=0;
      if(warning)used+=(int)(nameFont.GetHeight()+pad);
      if(coverLines!=null)for(int i=coverLines.Count-1;i>=0;i--){
        var d=coverLines[i] as Dictionary<string,object>;if(d==null)continue;string tag,head;string text=CoverRow(d,out tag,out head);
        var rowFont=faceFont!=null&&!NeedsDefaultFont(text)?faceFont:textFont;
        int h=(int)Math.Ceiling(g.MeasureString(text,rowFont,width-2*pad).Height);
        if(used+h>maxHeight)break;used+=h;rows++;
      }
      /* Eine Warnung (etwa fehlende Texterkennungssprache) bleibt sichtbar, auch ohne Zeilen. */
      return rows==0&&!warning?0:Math.Min(maxHeight,used);
    }
  }
  public Bitmap PaintCover(Size size,int screenHeight){
    int width=Math.Max(48,size.Width),height=Math.Max(24,size.Height);float scale=Math.Max(0.6f,screenHeight/1080f)*appearanceSize/100f;
    int pad=(int)Math.Max(3,6*scale),cut=(int)(6*scale);int alpha=255*Math.Max(40,Math.Min(100,coverOpacity))/100;
    var bitmap=new Bitmap(width,height,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
    using(var g=Graphics.FromImage(bitmap))
    using(var nameFont=new Font("Segoe UI Semibold",11f*scale,FontStyle.Regular,GraphicsUnit.Pixel))
    using(var textFont=new Font("Segoe UI Semibold",lookFont*scale,FontStyle.Regular,GraphicsUnit.Pixel))
    using(var faceFont=lookFace.Length>0?new Font(lookFace,lookFont*scale,FontStyle.Regular,GraphicsUnit.Pixel):null){
      g.Clear(Color.Transparent);g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
      /* Deckkraft wie eingestellt (Standard ganz deckend, sonst schimmert der Originalchat durch). Form und Muster wie gewählt. */
      using(var shape=RowPath(lookShape,0,0,width,height,cut)){
        using(var fill=new SolidBrush(Color.FromArgb(alpha,lookFill)))g.FillRectangle(fill,0,0,width,height);
        if(lookTexture!="none")using(var tex=TextureBrush(lookTexture,lookAccent,lookColor,Math.Min(110,25+lookBackground*85/100),new RectangleF(0,0,width,height)))g.FillRectangle(tex,0,0,width,height);
        if(lookFrame)using(var edge=new Pen(Color.FromArgb(150,lookAccent),Math.Max(1f,scale)))g.DrawPath(edge,shape);
      }
      int top=0;
      if(warn&&header.Length>0){
        int headH=(int)(nameFont.GetHeight()+pad);
        Shadowed(g,header,nameFont,warn?Color.FromArgb(255,232,197,115):Color.FromArgb(235,Mix(lookAccent,lookColor)),new RectangleF(pad,pad*0.5f,width-2*pad,headH),scale,lookShadow);
        using(var line=new Pen(Color.FromArgb(90,lookAccent),1f))g.DrawLine(line,pad,headH+pad*0.5f,width-pad,headH+pad*0.5f);
        top=headH+pad;
      }
      if(coverLines==null||coverLines.Count==0)return bitmap;
      int y=height-pad;
      for(int i=coverLines.Count-1;i>=0;i--){
        var d=coverLines[i] as Dictionary<string,object>;if(d==null)continue;
        string tag,head;string text=CoverRow(d,out tag,out head);
        var rowFont=faceFont!=null&&!NeedsDefaultFont(text)?faceFont:textFont;
        int h=(int)Math.Ceiling(g.MeasureString(text,rowFont,width-2*pad).Height);
        if(y-h<top)break;
        y-=h;
        var area=new RectangleF(pad,y,width-2*pad,h+2);
        Color nameInk=HexInk(Str(d,"ink"),TeamInk(Str(d,"team"),NameInk(lookName,lookColor)));
        Color rowInk=HexInk(Str(d,"lineColor"),HexInk(Str(d,"textInk"),lookColor));if(Str(d,"lineColor").Length>0)nameInk=rowInk;
        Shadowed(g,text,rowFont,rowInk,area,scale,lookShadow);
        InkPart(g,text,head.Length,rowFont,nameInk,area);
        InkPart(g,text,tag.Length,rowFont,Str(d,"ink").Length>0||Str(d,"lineColor").Length>0?nameInk:rowInk,area);
      }
    }
    return bitmap;
  }
  /* Kanal-Kennung wie im deutschen CS2-Chat. */
  public static string ChatTag(string channel){return channel=="team"?"TEAM":channel=="spec"?"ZUSCHAUER":"ALLE";}
  /* Teamfarben wie im CS2-HUD: CT blau, T gelb-orange; ohne bekanntes Team die gewählte Namensfarbe. */
  public static readonly Color CtInk=Color.FromArgb(255,110,170,235),TInk=Color.FromArgb(255,234,190,84);
  public static Color TeamInk(string team,Color fallback){return team=="ct"?CtInk:team=="t"?TInk:fallback;}
  /* Farbe aus „#rrggbb“ (vom Dienst geprüft); sonst der Rückfall. */
  public static Color HexInk(string hex,Color fallback){
    if(hex==null||hex.Length!=7||hex[0]!='#')return fallback;
    int v;if(!int.TryParse(hex.Substring(1),System.Globalization.NumberStyles.HexNumber,null,out v))return fallback;
    return Color.FromArgb(255,(v>>16)&255,(v>>8)&255,v&255);
  }
  static Color Mix(Color a,Color b){return Color.FromArgb(255,(a.R+b.R)/2,(a.G+b.G)/2,(a.B+b.B)/2);}
  static int Distance(Color a,Color b){return Math.Abs(a.R-b.R)+Math.Abs(a.G-b.G)+Math.Abs(a.B-b.B);}
  public static Color NameInk(Color name,Color text){if(Distance(name,text)>=90)return name;var white=Color.FromArgb(255,243,241,247);var gold=Color.FromArgb(255,232,197,115);return Distance(text,white)>=Distance(text,gold)?white:gold;}
  /* Die ersten count Zeichen von text in color nachzeichnen, mit genau dem Umbruch und der Schrift der ganzen Zeile. */
  static void InkPart(Graphics g,string text,int count,Font font,Color color,RectangleF area){
    if(count<=0||text.Length==0)return;count=Math.Min(count,text.Length);
    using(var format=new StringFormat()){
      format.SetMeasurableCharacterRanges(new[]{new CharacterRange(0,count)});
      var regions=g.MeasureCharacterRanges(text,font,area,format);
      if(regions.Length==0)return;
      var old=g.Clip;
      /* Mit demselben schlichten Format zeichnen wie Shadowed (ohne Format setzt GDI+ anders, PC-Test 13.12.2026: Russisch
         doppelt versetzt); die Fläche um 1 px nach links und rechts erweitern, damit Überhänge wie der Doppelpunkt bleiben. */
      try{using(var part=regions[0])using(var wide=part.Clone())using(var plain=new StringFormat()){
        part.Translate(1,0);wide.Union(part);part.Translate(-2,0);wide.Union(part);
        g.SetClip(wide,System.Drawing.Drawing2D.CombineMode.Intersect);using(var ink=new SolidBrush(color))g.DrawString(text,font,ink,area,plain);}}
      finally{g.Clip=old;old.Dispose();for(int i=1;i<regions.Length;i++)regions[i].Dispose();}
    }
  }
  static void Shadowed(Graphics g,string text,Font font,Color color,RectangleF area,float scale,bool withShadow){
    float o=Math.Max(1f,1.2f*scale);
    /* Immer mit einem schlichten StringFormat wie InkPart, damit nachgezeichnete Köpfe genau auf der Zeile liegen. */
    using(var plain=new StringFormat()){
      if(withShadow)using(var shadow=new SolidBrush(Color.FromArgb(230,0,0,0))){g.DrawString(text,font,shadow,new RectangleF(area.X+o,area.Y+o,area.Width,area.Height),plain);g.DrawString(text,font,shadow,new RectangleF(area.X-o*0.6f,area.Y-o*0.6f,area.Width,area.Height),plain);}
      using(var ink=new SolidBrush(color))g.DrawString(text,font,ink,area,plain);
    }
  }
}

/*
 * Bewegtes Overlay-Fadenkreuz (Experiment ab 0.69.0): Schätzung aus eigenen Eingaben, gleiche Rechnung wie
 * public/crosshair-motion.js (beide Dateien gleich halten). Kein Spielzugriff, keine Spieldaten.
 */
/* Bereichswähler für den Chat-Übersetzer aller Spiele: dunkler, durchsichtiger Schleier über dem Spielbildschirm,
   der aufgezogene Bereich wird klar mit goldenem Rahmen. Esc oder Rechtsklick bricht ab. Kein Bild wird aufgenommen. */
class ChatRegionPicker : Form {
  /* Rahmen aufziehen, danach verschieben oder an Ecken/Kanten ziehen; Enter, Doppelklick oder „Speichern“ uebernimmt.
     Ein vorhandener Bereich wird gleich angezeigt. Kein Bild, nur ein durchsichtiges Fenster ueber dem Spiel. */
  public Rectangle Chosen=Rectangle.Empty;Point start;Rectangle box,origin;int mode;readonly Rectangle area;
  static readonly Color Clear=Color.FromArgb(255,255,0,255);
  const int Grip=12;
  public ChatRegionPicker(Rectangle bounds):this(bounds,Rectangle.Empty){}
  public ChatRegionPicker(Rectangle bounds,Rectangle current){
    /* Titel nicht ändern: der Texterkennungs-Helfer (screen-chat.mjs, PickerOpen) liest nicht, solange er sichtbar ist. */
    area=bounds;Text="TecMon Chatbereich";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;
    Bounds=bounds;TopMost=true;BackColor=Color.FromArgb(255,12,8,20);TransparencyKey=Clear;Opacity=0.62;Cursor=Cursors.Cross;DoubleBuffered=true;KeyPreview=true;
    if(current.Width>0&&current.Height>0){box=new Rectangle(current.X-bounds.X,current.Y-bounds.Y,current.Width,current.Height);box.Intersect(new Rectangle(0,0,bounds.Width,bounds.Height));}
  }
  Rectangle SaveButton{get{return new Rectangle(Width-24-150,Height-24-44,150,44);}}
  Rectangle CancelButton{get{return new Rectangle(Width-24-150-12-150,Height-24-44,150,44);}}
  bool Ready{get{return box.Width>=40&&box.Height>=30;}}
  /* Die klare Mitte ist per TransparencyKey durchklickbar (Windows leitet Klicks dort ans Spiel). Darum bleiben
     ein Rand innen (Grip) und eine Verschiebe-Leiste ueber dem Rahmen undurchsichtig und greifbar. */
  Rectangle ClearInside{get{var r=box;r.Inflate(-Grip,-Grip);return r.Width>0&&r.Height>0?r:Rectangle.Empty;}}
  Rectangle MoveBar{get{int w=Math.Min(220,Math.Max(80,box.Width));int y=box.Top-34>=0?box.Top-34:Math.Min(Height-28,box.Bottom+6);return new Rectangle(box.Left,y,w,28);}}
  void Save(){if(!Ready)return;Chosen=new Rectangle(box.X+area.X,box.Y+area.Y,box.Width,box.Height);Close();}
  /* 0 neu, 1 verschieben, sonst Bits: 2 links, 4 oben, 8 rechts, 16 unten. */
  int HitMode(Point p){
    if(!Ready)return 0;if(MoveBar.Contains(p))return 1;var grow=box;grow.Inflate(Grip,Grip);if(!grow.Contains(p))return 0;
    int m=0;if(Math.Abs(p.X-box.Left)<=Grip)m|=2;if(Math.Abs(p.Y-box.Top)<=Grip)m|=4;if(Math.Abs(p.X-box.Right)<=Grip)m|=8;if(Math.Abs(p.Y-box.Bottom)<=Grip)m|=16;
    return m!=0?m:box.Contains(p)?1:0;
  }
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window,out int process);
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern int GetCurrentThreadId();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool AttachThreadInput(int from,int to,bool attach);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr window);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ClipCursor(IntPtr rect);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr window,int msg,IntPtr w,IntPtr l,int flags,int timeout,out IntPtr result);
  /* Laufende Spiele halten Fokus und Mauszeiger (versteckt, in der Bildmitte gefangen). Der Waehler holt sich darum
     den Vordergrund ueber die Eingabe-Warteschlange des Spiels und gibt den Zeiger frei; keine Eingaben ans Spiel. */
  public void TakeFocus(){
    try{
      IntPtr front=GetForegroundWindow();int pid;int other=GetWindowThreadProcessId(front,out pid),self=GetCurrentThreadId();
      /* Nur an ein Spiel koppeln, das gerade antwortet (WM_NULL, 100 ms, SMTO_ABORTIFHUNG|SMTO_BLOCK): an einer haengenden
         Warteschlange wuerde die Aktivierung sonst mitwarten. Sonst nur ohne Kopplung versuchen. */
      IntPtr ignored;bool alive=other!=0&&other!=self&&SendMessageTimeout(front,0,IntPtr.Zero,IntPtr.Zero,3,100,out ignored)!=IntPtr.Zero;
      bool joined=alive&&AttachThreadInput(self,other,true);
      try{BringWindowToTop(Handle);SetForegroundWindow(Handle);Activate();Focus();}
      finally{if(joined)AttachThreadInput(self,other,false);}
      ClipCursor(IntPtr.Zero);
    }catch(Exception){}
  }
  int focusTries;readonly System.Windows.Forms.Timer focusTimer=new System.Windows.Forms.Timer{Interval=150};
  protected override void OnShown(EventArgs e){
    base.OnShown(e);TakeFocus();
    /* Manche Spiele holen sich den Fokus kurz zurueck: eine Sekunde lang nachfassen, solange der Waehler nicht vorn ist. */
    focusTimer.Tick+=(s,a)=>{if(++focusTries>7||IsDisposed){focusTimer.Stop();return;}if(GetForegroundWindow()!=Handle)TakeFocus();else ClipCursor(IntPtr.Zero);};
    focusTimer.Start();
  }
  protected override void OnFormClosed(FormClosedEventArgs e){focusTimer.Stop();focusTimer.Dispose();base.OnFormClosed(e);}
  protected override void OnKeyDown(KeyEventArgs e){base.OnKeyDown(e);if(e.KeyCode==Keys.Escape)Close();else if(e.KeyCode==Keys.Enter)Save();}
  protected override void OnMouseDoubleClick(MouseEventArgs e){base.OnMouseDoubleClick(e);if(e.Button==MouseButtons.Left&&box.Contains(e.Location))Save();}
  protected override void OnMouseDown(MouseEventArgs e){
    base.OnMouseDown(e);if(e.Button==MouseButtons.Right){Close();return;}if(e.Button!=MouseButtons.Left)return;
    if(SaveButton.Contains(e.Location)){Save();return;}if(CancelButton.Contains(e.Location)){Close();return;}
    start=e.Location;origin=box;mode=HitMode(e.Location);if(mode==0){box=Rectangle.Empty;mode=-1;}
  }
  protected override void OnMouseMove(MouseEventArgs e){
    base.OnMouseMove(e);
    if(e.Button!=MouseButtons.Left||mode==0){int h=HitMode(e.Location);Cursor=SaveButton.Contains(e.Location)||CancelButton.Contains(e.Location)?Cursors.Hand:h==1?Cursors.SizeAll:(h==6||h==24)?Cursors.SizeNWSE:(h==12||h==18)?Cursors.SizeNESW:(h==2||h==8)?Cursors.SizeWE:(h==4||h==16)?Cursors.SizeNS:Cursors.Cross;return;}
    int dx=e.X-start.X,dy=e.Y-start.Y;
    if(mode==-1)box=Rectangle.FromLTRB(Math.Min(start.X,e.X),Math.Min(start.Y,e.Y),Math.Max(start.X,e.X),Math.Max(start.Y,e.Y));
    else if(mode==1){box=origin;box.Offset(Math.Max(-origin.X,Math.Min(Width-origin.Right,dx)),Math.Max(-origin.Y,Math.Min(Height-origin.Bottom,dy)));}
    else{int l=origin.Left,t=origin.Top,r=origin.Right,b=origin.Bottom;
      if((mode&2)!=0)l=Math.Min(r-40,Math.Max(0,l+dx));if((mode&8)!=0)r=Math.Max(l+40,Math.Min(Width,r+dx));
      if((mode&4)!=0)t=Math.Min(b-30,Math.Max(0,t+dy));if((mode&16)!=0)b=Math.Max(t+30,Math.Min(Height,b+dy));
      box=Rectangle.FromLTRB(l,t,r,b);}
    Invalidate();
  }
  protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);if(mode==-1&&!Ready)box=Rectangle.Empty;mode=0;Invalidate();}
  protected override void OnPaint(PaintEventArgs e){
    base.OnPaint(e);var g=e.Graphics;var gold=Color.FromArgb(255,232,197,115);
    using(var font=new Font("Segoe UI Semibold",18f,FontStyle.Regular,GraphicsUnit.Pixel))using(var ink=new SolidBrush(gold))
      g.DrawString(UiText.T(Ready?"TECMON CHAT · An der Leiste verschieben, an Rand und Ecken ziehen · Enter oder „Speichern“ übernimmt · Esc bricht ab":"TECMON CHAT · Chatbereich mit der Maus aufziehen (ganzer Chatverlauf) · Esc bricht ab"),font,ink,new RectangleF(24,24,Math.Max(200,ClientSize.Width-48),120));
    if(box.Width>0&&box.Height>0){
      var inside=ClearInside;if(inside.Width>0)using(var fill=new SolidBrush(Clear))g.FillRectangle(fill,inside);
      using(var edge=new Pen(gold,3f))g.DrawRectangle(edge,box.X-2,box.Y-2,box.Width+3,box.Height+3);
      if(Ready){var bar=MoveBar;using(var b=new SolidBrush(gold))g.FillRectangle(b,bar);
        using(var small=new Font("Segoe UI Semibold",13f,FontStyle.Regular,GraphicsUnit.Pixel))TextRenderer.DrawText(g,UiText.T("Verschieben"),small,bar,Color.FromArgb(255,18,10,30),TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);}
      if(Ready)using(var knob=new SolidBrush(gold))foreach(var p in new[]{new Point(box.Left,box.Top),new Point(box.Right,box.Top),new Point(box.Left,box.Bottom),new Point(box.Right,box.Bottom)})g.FillRectangle(knob,p.X-5,p.Y-5,10,10);
    }
    if(Ready){
      using(var font=new Font("Segoe UI Semibold",16f,FontStyle.Regular,GraphicsUnit.Pixel)){
        var save=SaveButton;using(var b=new SolidBrush(gold))g.FillRectangle(b,save);
        TextRenderer.DrawText(g,UiText.T("Speichern"),font,save,Color.FromArgb(255,18,10,30),TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);
        var cancel=CancelButton;using(var b=new SolidBrush(Color.FromArgb(255,40,24,64)))g.FillRectangle(b,cancel);using(var edge=new Pen(Color.FromArgb(255,155,109,255),2f))g.DrawRectangle(edge,cancel);
        TextRenderer.DrawText(g,UiText.T("Abbrechen"),font,cancel,gold,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);
      }
    }
  }
}
class CrosshairMotion {
  static double PtY(System.Collections.IList points,int n){var q=points[n] as System.Collections.IList;if(q==null||q.Count<2)return 0;try{return Convert.ToDouble(q[1],System.Globalization.CultureInfo.InvariantCulture);}catch(Exception){return 0;}}
  public static double ResumeShot(System.Collections.IList points,double kickY,double k){
    double up=-kickY/(k>0?k:1);if(!(up>1))return 0;int r=0;
    while(r<points.Count-1&&-PtY(points,r+1)<=up+1)r+=1;
    return r;
  }
  public struct Input {public double Dx,Dy;public bool W,A,S,D,Shift,Crouch,Ads,Fire,Cursor;}
  public double T,Phase,WalkAmp,LeanX,DragX,DragY,KickX,KickY,Spread,Shots,SprayShot,Cooldown,X,Y,ThX,ThY,AimX,AimY,Ax,Ay;public bool Hidden,Firing,Anchor,Empty;
  const double Limit=150,DragLimit=80,KickLimit=120,SprayLimit=220;
  /* CS2-genau wie crosshair-motion.js: Muster = Grad × 18,5, Kamera folgt zu 45 %, fov 90 → tan 0,75, Maus 0,022 °/Zählschritt. */
  const double UnitsPerDegree=18.5,ViewTracking=0.45,MYaw=0.022,TanHalfVfov=0.75,AimLimit=240,AimMaxDeg=45,ExactRecover=8;
  /* m_yaw/m_pitch als Grad × 100000 (Standard 2200), Nutzerentscheid 13.12.2026. */
  static double MouseDeg(double v){return Clamp(v==0||double.IsNaN(v)?2200:v,100,10000)/100000;}
  public static double ToPx(double deg,double wide){return Math.Tan(Clamp(deg,-80,80)*Math.PI/180)*540/TanHalfVfov*wide;}
  static bool B(Dictionary<string,object> d,string key){object v;return d!=null&&d.TryGetValue(key,out v)&&v is bool&&(bool)v;}
  static double Clamp(double v,double a,double b){return Math.Min(b,Math.Max(a,v));}
  static double Follow(double dt,double rate){return 1-Math.Exp(-dt*rate);}
  public static double ShotNoise(double n){double v=Math.Sin(n*12.9898)*43758.5453;return v-Math.Floor(v);}
  static double P(Dictionary<string,object> d,string key,double fallback){object v;if(d!=null&&d.TryGetValue(key,out v)&&v!=null){try{return Convert.ToDouble(v,System.Globalization.CultureInfo.InvariantCulture);}catch(Exception){}}return fallback;}
  public void Step(Input i,double dtRaw,Dictionary<string,object> p){Step(i,dtRaw,p,16.0/9);}
  public void Step(Input i,double dtRaw,Dictionary<string,object> p,double aspect){
    double sway=P(p,"sway",30),drag=P(p,"drag",50),walk=P(p,"walk",50),sprint=P(p,"sprint",60),crouchP=P(p,"crouch",50),adsP=P(p,"ads",70);
    double recoil=P(p,"recoil",40),recoverP=P(p,"recover",50),bloom=P(p,"bloom",40),smooth=P(p,"smooth",50),mouse=P(p,"mouse",50),rpm=P(p,"rpm",600);
    object hide;bool hideOnAds=p==null||!p.TryGetValue("hideOnAds",out hide)||!(hide is bool)||(bool)hide;
    double dt=Clamp(double.IsNaN(dtRaw)?0:dtRaw,0,0.1);
    /* Sichtbarer Mauszeiger (Kaufmenü, Scoreboard): linke Maustaste ist dann kein Schuss. */
    if(i.Cursor)i.Fire=false;
    bool moving=i.W||i.A||i.S||i.D,sprinting=moving&&i.Shift&&!i.Crouch&&!i.Ads;
    double calm=(i.Crouch?1-crouchP/100*0.6:1)*(i.Ads?1-adsP/100*0.8:1);
    double m=mouse/50*drag/100*0.08;
    DragX=Clamp(DragX-i.Dx*m,-DragLimit,DragLimit)*Math.Exp(-dt*6);
    DragY=Clamp(DragY-i.Dy*m,-DragLimit,DragLimit)*Math.Exp(-dt*6);
    Phase=(Phase+dt*(sprinting?13:moving?8:0))%(Math.PI*2000);
    double amp=moving?walk/100*(sprinting?1+sprint/100*1.5:1)*calm:0;
    WalkAmp+=(amp-WalkAmp)*Follow(dt,8);
    int strafe=(i.D?1:0)-(i.A?1:0);
    LeanX+=(-strafe*8*walk/100*calm-LeanX)*Follow(dt,5);
    double bobX=Math.Sin(Phase)*10*WalkAmp,bobY=Math.Sin(2*Phase)*5*WalkAmp;
    double sw=sway/100*calm;
    double swayX=(Math.Sin(T*1.1)+0.5*Math.Sin(T*2.3+1))*6*sw,swayY=(Math.Sin(T*0.8+2)+0.4*Math.Sin(T*1.9))*4*sw;
    /* Spraymuster wie in crosshair-motion.js: p["spray"] = { points, rpm } vom Dienst, nur Zahlen. */
    object sprayRaw;System.Collections.IList points=null;double sprayRpm=0;
    if(p!=null&&p.TryGetValue("spray",out sprayRaw)){var sd=sprayRaw as Dictionary<string,object>;if(sd!=null){object pts;if(sd.TryGetValue("points",out pts))points=pts as System.Collections.IList;sprayRpm=P(sd,"rpm",0);}}
    bool spray=points!=null&&points.Count>0;
    double interval=60/Clamp(spray&&sprayRpm>0?sprayRpm:rpm,60,1200);int due=0;
    if(!i.Fire){Cooldown=0;Empty=false;}
    else if(!Firing){
      due=1;Cooldown=interval;
      /* Wie crosshair-motion.js resumeShot(): neuer Feuerstoß setzt dort im Muster an, wo der abgeklungene Ausschlag steht. */
      SprayShot=spray?ResumeShot(points,KickY,B(p,"exact")?1:recoil/50*(i.Crouch?0.8:1)):0;
    }
    else{Cooldown-=dt;while(Cooldown<=0){due+=1;Cooldown+=interval;}}
    Firing=i.Fire;
    double response=30-smooth/100*26;
    if(B(p,"exact")){
      /* CS2-genau: nur Rückstoß, keine geschätzte Lauf- oder Mausbewegung; ohne Muster bleibt es in der Mitte. */
      for(int n=0;n<due;n++){
        if(spray&&(Empty||SprayShot>=points.Count-1)){if(!Empty)Shots+=1;Empty=true;break;}
        Shots+=1;if(!spray)continue;
        SprayShot+=1;double qx=0,qy=0;var q=points[(int)Math.Min(SprayShot,points.Count-1)] as System.Collections.IList;
        if(q!=null&&q.Count>=2){try{qx=Convert.ToDouble(q[0],System.Globalization.CultureInfo.InvariantCulture);qy=Convert.ToDouble(q[1],System.Globalization.CultureInfo.InvariantCulture);}catch(Exception){qx=qy=0;}}
        KickX=Clamp(qx,-600,600);KickY=Clamp(qy,-600,600);
      }
      bool holding=spray&&i.Fire&&!Empty;
      if(!holding){KickX*=Math.Exp(-dt*ExactRecover);KickY*=Math.Exp(-dt*ExactRecover);}
      ThX+=(KickX-ThX)*Follow(dt,40);ThY+=(KickY-ThY)*Follow(dt,40);
      double sens=Clamp(P(p,"sens",100),1,2000)/100;
      if(holding){AimX=Clamp(AimX+i.Dx*MouseDeg(P(p,"yaw",2200))*sens,-AimMaxDeg,AimMaxDeg);AimY=Clamp(AimY+i.Dy*MouseDeg(P(p,"pitch",2200))*sens,-AimMaxDeg,AimMaxDeg);}
      else{AimX=0;AimY=0;}
      double wide=B(p,"stretch")?Clamp(double.IsNaN(aspect)||aspect<=0?16.0/9:aspect,1,4)*TanHalfVfov:1;
      double degX=ThX/UnitsPerDegree,degY=ThY/UnitsPerDegree;
      X=Clamp(ToPx(degX*(1-ViewTracking),wide),-SprayLimit,SprayLimit);
      Y=Clamp(ToPx(degY*(1-ViewTracking),1),-SprayLimit,SprayLimit);
      Ax=Clamp(ToPx(-AimX-degX*ViewTracking,wide),-AimLimit,AimLimit);
      Ay=Clamp(ToPx(-AimY-degY*ViewTracking,1),-AimLimit,AimLimit);
      Spread=0;T=(T+dt)%10000;Hidden=hideOnAds&&i.Ads;Anchor=holding;return;
    }
    Anchor=false;Ax=Ay=0;
    for(int n=0;n<due;n++){
      if(spray&&(Empty||SprayShot>=points.Count-1)){if(!Empty)Shots+=1;Empty=true;break;}
      Shots+=1;
      if(spray){
        SprayShot+=1;double px=0,py=0;var pt=points[(int)Math.Min(SprayShot,points.Count-1)] as System.Collections.IList;
        if(pt!=null&&pt.Count>=2){try{px=Convert.ToDouble(pt[0],System.Globalization.CultureInfo.InvariantCulture);py=Convert.ToDouble(pt[1],System.Globalization.CultureInfo.InvariantCulture);}catch(Exception){px=py=0;}}
        double k=recoil/50*(i.Crouch?0.8:1);
        KickX=Clamp(px*k,-SprayLimit,SprayLimit);KickY=Clamp(py*k,-SprayLimit,SprayLimit);
      }else{
        double kick=recoil/100*(i.Crouch?0.8:1);
        KickY=Clamp(KickY-kick*14,-KickLimit,KickLimit);
        KickX=Clamp(KickX+(ShotNoise(Shots)-0.5)*kick*8,-KickLimit,KickLimit);
      }
      Spread+=bloom/100*6;
    }
    if(!(spray&&i.Fire&&!Empty)){double rec=2+recoverP/100*12;KickX*=Math.Exp(-dt*rec);KickY*=Math.Exp(-dt*rec);}
    double spreadBase=bloom/100*((moving?4:0)+(sprinting?6:0))*calm;
    Spread=Clamp(Spread+(spreadBase-Spread)*Follow(dt,6),0,40);
    double tx=DragX+bobX+LeanX+swayX+KickX,ty=DragY+bobY+swayY+KickY;
    double limit=spray?SprayLimit:Limit;
    X=Clamp(X+(tx-X)*Follow(dt,response),-limit,limit);
    Y=Clamp(Y+(ty-Y)*Follow(dt,response),-limit,limit);
    T=(T+dt)%10000;Hidden=hideOnAds&&i.Ads;
  }
}

/* Kleiner Zielpunkt fürs CS2-genaue Recoil: lila Raute mit dunklem Rand, durchklickbar, nie aktiviert. */
class AimMark : Form {
  public const int Size2=26;
  protected override bool ShowWithoutActivation {get{return true;}}
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x8|0x80000|0x20;return p;}}
  public AimMark(){Text="TecMon Zielpunkt";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Size=new Size(Size2,Size2);}
  public void MoveTo(Point at){
    if(!Visible){Location=at;OverlayZ.ShowQuiet(this);Push();return;}
    if(Location!=at)Location=at;
  }
  void Push(){
    using(var bitmap=new Bitmap(Size2,Size2,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
      using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);Draw(g);}
      Layered.Push(this,bitmap,Location);
    }
  }
  public static void Draw(Graphics g){
    g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;int m=Size2/2;
    var diamond=new[]{new Point(m,3),new Point(Size2-3,m),new Point(m,Size2-3),new Point(3,m)};
    using(var dark=new Pen(Color.FromArgb(200,0,0,0),5))g.DrawPolygon(dark,diamond);
    using(var lila=new Pen(Color.FromArgb(240,167,139,250),2.5f))g.DrawPolygon(lila,diamond);
    using(var dot=new SolidBrush(Color.FromArgb(240,232,197,115)))g.FillRectangle(dot,m-1,m-1,3,3);
  }
}

class CrosshairOverlay : Form {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window,out int process);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window,int index);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window,out Rect rect);
  [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)] struct Rect {public int Left,Top,Right,Bottom;}
  const int Box=512;
  Dictionary<string,object> settings,options;string drawn="",registeredKey="";bool paused,hotkeyRegistered;
  public Action<bool,bool> Runtime;
  const int ToggleHotkey=0x7C3;
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr window,int id,uint modifiers,uint key);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr window,int id);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool GetClientRect(IntPtr window,out Rect rect);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr window,ref Point point);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetShellWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
  readonly System.Windows.Forms.Timer check=new System.Windows.Forms.Timer{Interval=250};
  public bool Wanted;
  DateTime lastApply=DateTime.MinValue;readonly Stopwatch applyClock=new Stopwatch();
  /* Bewegtes Fadenkreuz: nur bei aktivem Experiment und gewählter App vorn. Raw Input (kein Hook) für relative
   * Mausbewegung, GetAsyncKeyState nur für die festen Tasten unten. Nichts wird gespeichert oder gesendet. */
  [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)] struct RawDevice {public ushort Page,Usage;public uint Flags;public IntPtr Target;}
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool RegisterRawInputDevices(RawDevice[] devices,uint count,uint size);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern uint GetRawInputData(IntPtr raw,uint command,IntPtr data,ref uint size,uint header);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
  internal static readonly int[] MotionKeys={0x57,0x41,0x53,0x44,0x10,0x11,0x43,0x01,0x02};
  readonly System.Windows.Forms.Timer motionTimer=new System.Windows.Forms.Timer{Interval=15};
  internal const double MotionCatchUp=1.0;
  readonly Stopwatch motionClock=new Stopwatch();
  CrosshairMotion motion=new CrosshairMotion();
  AimMark mark;
  IntPtr rawBuffer=IntPtr.Zero;bool rawOn,motionLive;double motionLast;int rawDx,rawDy,spreadPx;
  string optionsKey="";Point baseAt;Rectangle lastBounds;float screenScale=1;
  public bool MotionLive{get{return motionLive;}}
  public float SpreadForTest{set{spreadPx=(int)value;}}
  protected override bool ShowWithoutActivation {get{return true;}}
  /* WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TRANSPARENT */
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x8|0x80000|0x20;return p;}}
  public CrosshairOverlay(){
    Text="TecMon Fadenkreuz";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Size=new Size(Box,Box);
    check.Tick+=(s,e)=>{try{Update2();}catch(Exception){if(Visible)Hide();}};
    motionTimer.Tick+=(s,e)=>MotionTick();
  }
  Dictionary<string,object> MotionOptions(){
    object raw;var m=options!=null&&options.TryGetValue("motion",out raw)?raw as Dictionary<string,object>:null;
    /* „Automatisch“: der Dienst schickt alle Muster der festen Tabelle mit (sprays); die aktive Waffe holt GunQuery
     * alle 200 ms, damit ein Waffenwechsel nicht auf die 1,5-s-Abfrage wartet. Nur Namen aus der Tabelle. */
    object table;var sprays=m!=null&&m.TryGetValue("sprays",out table)?table as Dictionary<string,object>:null;
    if(sprays==null||gun==null)return m;
    if(m==motionBase&&gun==motionGun&&motionCopy!=null)return motionCopy;
    var copy=new Dictionary<string,object>(m);object pick;
    if(gun.Length>0&&sprays.TryGetValue(gun,out pick))copy["spray"]=pick;else copy.Remove("spray");
    motionBase=m;motionGun=gun;motionCopy=copy;return copy;
  }
  public Func<Task<string>> GunQuery;string gun,motionGun;bool gunPending;double gunAt=-1;Dictionary<string,object> motionBase,motionCopy;
  async void AskGun(double now){
    var m=options!=null&&options.ContainsKey("motion")?options["motion"] as Dictionary<string,object>:null;
    if(GunQuery==null||gunPending||m==null||!m.ContainsKey("sprays")||now-gunAt<0.2)return;
    gunPending=true;gunAt=now;
    try{var g=await GunQuery();gun=g!=null&&System.Text.RegularExpressions.Regex.IsMatch(g,"^(weapon_[a-z0-9_]{1,40})?$")?g:gun;}catch(Exception){}
    finally{gunPending=false;}
  }
  [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)] struct CursorInfo {public int Size,Flags;public IntPtr Handle;public int X,Y;}
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool GetCursorInfo(ref CursorInfo info);
  /* Nur ob Windows gerade einen Mauszeiger zeigt (CURSOR_SHOWING), kein Spielzugriff. */
  static bool CursorShown(){var c=new CursorInfo{Size=System.Runtime.InteropServices.Marshal.SizeOf(typeof(CursorInfo))};return GetCursorInfo(ref c)&&(c.Flags&1)!=0;}
  /* Nur bei eingeschaltetem Experiment und wenn die gewählte App (Präfix des Prozessnamens) vorn liegt. */
  bool MotionWanted(){
    var m=MotionOptions();if(m==null)return false;object app;
    string name=m.TryGetValue("app",out app)&&app!=null?Convert.ToString(app):"";if(name.Length==0)return false;
    try{int id;GetWindowThreadProcessId(GetForegroundWindow(),out id);if(id==0)return false;return ProcName.Of(id).StartsWith(name,StringComparison.OrdinalIgnoreCase);}
    catch(Exception){return false;}
  }
  /* Monotone Uhr: Zeitumstellungen verlängern die Erlaubnis nie. */
  bool MotionAllowed(){return applyClock.IsRunning&&applyClock.Elapsed.TotalSeconds<6&&MotionWanted();}
  void SetMotion(bool live){
    if(live==motionLive)return;motionLive=live;
    RawMouse(live);rawDx=rawDy=0;spreadPx=0;
    if(live){motion=new CrosshairMotion();motionClock.Restart();motionLast=0;gun=null;gunAt=-1;motionCopy=null;motionTimer.Start();}
    else{motionTimer.Stop();motionClock.Stop();HideMark();}
  }
  void RawMouse(bool on){
    if(on==rawOn||!IsHandleCreated)return;
    var device=new[]{new RawDevice{Page=1,Usage=2,Flags=on?0x100u:0x1u,Target=on?Handle:IntPtr.Zero}};
    bool ok=RegisterRawInputDevices(device,1,(uint)System.Runtime.InteropServices.Marshal.SizeOf(typeof(RawDevice)));
    if(ok||!on)rawOn=on&&ok;
  }
  static bool Down(int key){return (GetAsyncKeyState(key)&0x8000)!=0;}
  void MotionTick(){
    if(!motionLive)return;
    /* Eingaben nur lesen, solange die gewählte App jetzt vorn liegt und der Dienst die Erlaubnis frisch bestätigt hat. */
    if(!MotionAllowed()){SetMotion(false);Update2();return;}
    double now=motionClock.Elapsed.TotalSeconds,dt=now-motionLast;motionLast=now;AskGun(now);
    var input=new CrosshairMotion.Input{Dx=rawDx,Dy=rawDy,W=Down(0x57),A=Down(0x41),S=Down(0x53),D=Down(0x44),Shift=Down(0x10),Crouch=Down(0x11)||Down(0x43),Ads=Down(0x02),Fire=Down(0x01),Cursor=CursorShown()};
    rawDx=rawDy=0;
    /* Mausbewegung vor dem ersten Schuss zählt nicht zum Zielpunkt des neuen Feuerstoßes. */
    if(input.Fire&&!motion.Firing){input.Dx=0;input.Dy=0;}
    /* Hing der Takt (Step kürzt dt auf 0,1 s), die verstrichene Zeit in Teilschritten nachholen, höchstens 1 s,
       damit das Muster zur echten Schusszeit passt. Mausweg nur im ersten Teilschritt. */
    var opts=MotionOptions();double aspect=lastBounds.Height>0?lastBounds.Width/(double)lastBounds.Height:16.0/9;
    double rest=Math.Min(Math.Max(dt,0),MotionCatchUp);
    do{double part=Math.Min(rest,0.05);motion.Step(input,part,opts,aspect);input.Dx=0;input.Dy=0;rest-=part;}while(rest>1e-6);
    spreadPx=(int)Math.Round(motion.Spread);
    Place();
  }
  public void Apply(bool wanted,Dictionary<string,object> crosshair,Dictionary<string,object> overlayOptions){
    lastApply=DateTime.UtcNow;applyClock.Restart();
    if(Wanted!=wanted)paused=false;
    Wanted=wanted;if(crosshair!=null)settings=crosshair;if(overlayOptions!=null)options=overlayOptions;
    optionsKey=TecMon.Json.Serialize(settings)+TecMon.Json.Serialize(options);
    string key=Wanted?TextOption("hotkey","F9"):"none";
    string modifier=TextOption("hotkeyModifier","ControlAlt");string signature=key+"/"+modifier;
    if(signature!=registeredKey){
      if(hotkeyRegistered)UnregisterHotKey(Handle,ToggleHotkey);
      hotkeyRegistered=false;registeredKey=signature;
      uint code,flags;
      if(DesktopPet.MenuShortcut(key,modifier=="ControlAlt"?"none":modifier,out code,out flags)&&code!=0)
        hotkeyRegistered=RegisterHotKey(Handle,ToggleHotkey,modifier=="ControlAlt"?flags|3:flags,code);
    }
    if(Runtime!=null)Runtime(paused,hotkeyRegistered);
    if(Wanted)check.Start();else{check.Stop();SetMotion(false);if(Visible)Hide();}Update2();
  }
  string TextOption(string key,string fallback){object value;return options!=null&&options.TryGetValue(key,out value)&&value!=null?Convert.ToString(value):fallback;}
  protected override void WndProc(ref Message message){
    if(message.Msg==0x0312&&message.WParam.ToInt32()==ToggleHotkey){paused=!paused;if(Runtime!=null)Runtime(paused,hotkeyRegistered);Update2();return;}
    if(message.Msg==0x00FF&&motionLive){if(MotionAllowed())ReadRawMouse(message.LParam);else rawDx=rawDy=0;}
    base.WndProc(ref message);
  }
  /* Nur relative Mausbewegung (lLastX/lLastY) aus WM_INPUT; Tasten und Text werden hier nie gelesen. */
  void ReadRawMouse(IntPtr handle){
    uint header=(uint)(8+2*IntPtr.Size),size=64;
    if(rawBuffer==IntPtr.Zero)rawBuffer=System.Runtime.InteropServices.Marshal.AllocHGlobal(64);
    if(GetRawInputData(handle,0x10000003,rawBuffer,ref size,header)==uint.MaxValue||size<header+20)return;
    if(System.Runtime.InteropServices.Marshal.ReadInt32(rawBuffer,0)!=0)return;
    int o=(int)header;if((System.Runtime.InteropServices.Marshal.ReadInt16(rawBuffer,o)&1)!=0)return;
    rawDx+=System.Runtime.InteropServices.Marshal.ReadInt32(rawBuffer,o+12);rawDy+=System.Runtime.InteropServices.Marshal.ReadInt32(rawBuffer,o+16);
    rawDx=Math.Max(-100000,Math.Min(100000,rawDx));rawDy=Math.Max(-100000,Math.Min(100000,rawDy));
  }
  static readonly int OwnProcess=Process.GetCurrentProcess().Id;
  bool TargetBounds(out Rectangle bounds){
    bounds=Rectangle.Empty;
    try{
      var window=GetForegroundWindow();
      string app=Flag(options,"autoSniper")?"cs2":TextOption("app","");
      if(app.Length>0){int id;GetWindowThreadProcessId(window,out id);if(!ProcName.Of(id).Equals(app,StringComparison.OrdinalIgnoreCase))return false;}
      string target=TextOption("target","foreground");
      /* Über TecMons eigenen Fenstern (Menü, Malstudio) nie mittig einblenden. */
      if(target=="foreground"){int own;GetWindowThreadProcessId(window,out own);if(own==OwnProcess)return false;}
      if(target=="primary"){bounds=Screen.PrimaryScreen.Bounds;return true;}
      if(target=="monitor"){int index=(int)Num(options,"monitor",1)-1;if(index<0||index>=Screen.AllScreens.Length)return false;bounds=Screen.AllScreens[index].Bounds;return true;}
      if(window==IntPtr.Zero||IsIconic(window)||window==GetShellWindow()||window==GetDesktopWindow()||window==Handle)return false;
      Rect r;if(!GetClientRect(window,out r)||r.Right-r.Left<100||r.Bottom-r.Top<100)return false;
      var origin=new Point(0,0);if(!ClientToScreen(window,ref origin))return false;
      bounds=new Rectangle(origin.X,origin.Y,r.Right-r.Left,r.Bottom-r.Top);return true;
    }catch(Exception){return false;}
  }
  /* CS2 vorn, ohne Fensterrahmen und so groß wie sein Bildschirm: Vollbild-Fenstermodus. */
  internal static bool Cs2Borderless(out Rectangle bounds){
    bounds=Rectangle.Empty;
    try{
      IntPtr window=GetForegroundWindow();int id;GetWindowThreadProcessId(window,out id);if(id==0)return false;
      if(!ProcName.Of(id).Equals("cs2",StringComparison.OrdinalIgnoreCase))return false;
      if((GetWindowLong(window,-16)&0x00C00000)!=0)return false;
      Rect r;if(!GetWindowRect(window,out r))return false;
      var rect=Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom);var screen=Screen.FromRectangle(rect).Bounds;
      if(rect!=screen)return false;bounds=screen;return true;
    }catch(Exception){return false;}
  }
  void Update2(){
    if(!Wanted||paused||settings==null||(Flag(options,"autoSniper")&&(!Flag(options,"sniperActive")||(DateTime.UtcNow-lastApply).TotalSeconds>=6))){SetMotion(false);HideMark();if(Visible)Hide();return;}
    Rectangle bounds;if(!TargetBounds(out bounds)){SetMotion(false);HideMark();if(Visible)Hide();return;}
    SetMotion(MotionAllowed());
    /* Gerade Bildgröße: Mitte = Kante zwischen zwei Pixeln. Ungerade (Fenstermodus): auf die Kante hinter dem mittleren
       Pixel, denn ungerade Striche zeichnet Draw() auf den Pixel davor. */
    baseAt=new Point(bounds.Left+(bounds.Width+1)/2-Box/2,bounds.Top+(bounds.Height+1)/2-Box/2);
    baseAt.Offset((int)Num(options,"offsetX",0),(int)Num(options,"offsetY",0));
    lastBounds=bounds;screenScale=Screen.FromRectangle(bounds).Bounds.Height/1080f;
    Place();
  }
  /* Ohne Bewegung wie bisher; mit Bewegung nur verschieben und erst bei geändertem Abstand neu zeichnen. */
  /* CS2-genau rechnet in 1080p-Einheiten des Spielbilds: auf die Höhe des Zielfensters skalieren (Fenstermodus),
     sonst wie bisher auf die Bildschirmhöhe. */
  float OffsetScale(){object v;var m=MotionOptions();return m!=null&&m.TryGetValue("exact",out v)&&v is bool&&(bool)v&&lastBounds.Height>0?lastBounds.Height/1080f:screenScale;}
  void HideMark(){if(mark!=null&&mark.Visible)mark.Hide();}
  /* CS2-genau: zweiter Punkt = wohin das zuerst anvisierte Ziel durch die eigene Mausbewegung gewandert ist. */
  void PlaceMark(){
    if(!motionLive||!motion.Anchor||motion.Hidden||!Visible){HideMark();return;}
    if(mark==null){mark=new AimMark();mark.CreateControl();var ignored=mark.Handle;}
    float k=OffsetScale();var at=new Point(baseAt.X+Box/2-AimMark.Size2/2+(int)Math.Round(motion.Ax*k),baseAt.Y+Box/2-AimMark.Size2/2+(int)Math.Round(motion.Ay*k));
    mark.MoveTo(at);
  }
  IntPtr zFront=IntPtr.Zero;
  void Place(){
    if(motionLive&&motion.Hidden){if(Visible)Hide();HideMark();return;}
    var at=baseAt;
    if(motionLive){float k=OffsetScale();at.Offset((int)Math.Round(motion.X*k),(int)Math.Round(motion.Y*k));}
    string key=optionsKey+lastBounds+"/"+(motionLive?spreadPx:0);
    if(!Visible){Location=at;OverlayZ.ShowQuiet(this);drawn="";OverlayZ.Keep(this,ref zFront,true);}
    else OverlayZ.Keep(this,ref zFront,false);
    if(key==drawn){if(Location!=at)Location=at;PlaceMark();return;}
    Location=at;drawn=key;Push(screenScale);PlaceMark();
  }
  static double Num(Dictionary<string,object> d,string k,double fallback){object v;if(d!=null&&d.TryGetValue(k,out v)&&v!=null){try{return Convert.ToDouble(v,System.Globalization.CultureInfo.InvariantCulture);}catch(Exception){}}return fallback;}
  static bool Flag(Dictionary<string,object> d,string k){object v;return d!=null&&d.TryGetValue(k,out v)&&v is bool&&(bool)v;}
  void Push(float scale){
    if(!IsHandleCreated)return;
    using(var bitmap=new Bitmap(Box,Box,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
      using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);Draw(g,scale);}
      Layered.Push(this,bitmap,Location);
    }
  }
  /* Gleiche Maße wie die Vorschau auf der Companion-Seite, bezogen auf 1080p. */
  public void Draw(Graphics g,float scale){
    var c=settings;int[] color={167,139,250};object raw;
    if(c!=null&&c.TryGetValue("color",out raw)){var list=raw as System.Collections.IList;if(list!=null&&list.Count==3)for(int i=0;i<3;i++)color[i]=Math.Max(0,Math.Min(255,Convert.ToInt32(list[i])));}
    int alpha=(int)Math.Max(0,Math.Min(255,Num(c,"alpha",255)));
    float s=Math.Max(0.5f,Math.Min(8f,scale*(float)Num(options,"scale",1)));
    int t=(int)Math.Max(1,Math.Round(Math.Max(1,Math.Round(Math.Max(0.5,Num(c,"thickness",1))*2))*s));
    int spread=motionLive||spreadPx>0?spreadPx:0;
    int len=(int)Math.Round(Math.Round(Num(c,"size",2)*2)*s),gap=(int)Math.Round(Math.Max(0,Math.Round(Num(c,"gap",-2)+4))*s),half=(t+1)/2;
    int o=Flag(c,"outline")&&Num(c,"outlineThickness",1)>0?(int)Math.Max(1,Math.Round(Num(c,"outlineThickness",1)*s/2)):0;
    var rects=new List<Rectangle>();int m=Box/2;
    /* Aufweitung nur so weit, dass die Form auch gedreht samt Umriss im Fenster bleibt. */
    int room=m-2-half-o;
    gap+=Math.Max(0,Math.Min((int)Math.Round(spread*s),room-gap-len-o));
    float circleSpread=Math.Max(0,Math.Min(spread*s,room-(float)Num(options,"radius",8)*s));
    float rotation=(float)Num(options,"rotation",0);
    if(TextOption("shape","cross")=="image"){
      DrawArtwork(g,s,alpha,m,rotation);return;
    }
    /* Mitte (Nutzermeldung 31.12.2026): m ist die Kante zwischen zwei Pixeln. Ein ungerader Strich kann dort nicht mittig
       liegen und sitzt wie das eigene Fadenkreuz von CS2 auf dem Pixel links oberhalb (m-1). odd rückt die Arme mit,
       damit links/rechts und oben/unten gleich viel Abstand zum Strich bleibt. */
    bool circle=TextOption("shape","cross")=="circle";
    int dot=Flag(c,"dot")?(int)Math.Max(1,Math.Round(Num(options,"dotSize",2)*s)):0,odd=circle?0:len>0?t%2:dot%2;
    /* Der Punkt braucht dieselbe Parität wie Strich bzw. Kreis, sonst sitzt er einen halben Pixel daneben. */
    if(dot>0&&dot%2!=odd)dot++;
    float pivot=m-odd/2f;g.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.Half;
    g.TranslateTransform(pivot,pivot);g.RotateTransform(rotation);g.TranslateTransform(-pivot,-pivot);
    if(circle){
      g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
      float radius=(float)Num(options,"radius",8)*s+circleSpread;
      /* GDI+ glättet mit 8x4 Abtastpunkten ab der Pixelkante; ohne Ausgleich säße der Ring bis 0,18 px zu weit rechts unten. */
      var upright=g.Transform;g.TranslateTransform(-1/16f,-1/8f,System.Drawing.Drawing2D.MatrixOrder.Append);
      if(o>0)using(var border=new Pen(Color.FromArgb(alpha,0,0,0),t+2*o))g.DrawEllipse(border,m-radius,m-radius,2*radius,2*radius);
      using(var ring=new Pen(Color.FromArgb(alpha,color[0],color[1],color[2]),t))g.DrawEllipse(ring,m-radius,m-radius,2*radius,2*radius);
      g.Transform=upright;upright.Dispose();
    }else if(len>0){rects.Add(new Rectangle(m-odd+gap,m-half,len,t));rects.Add(new Rectangle(m-gap-len,m-half,len,t));rects.Add(new Rectangle(m-half,m-odd+gap,t,len));if(!Flag(c,"tStyle"))rects.Add(new Rectangle(m-half,m-gap-len,t,len));}
    if(dot>0)rects.Add(new Rectangle(m-(dot+1)/2,m-(dot+1)/2,dot,dot));
    if(o>0)using(var black=new SolidBrush(Color.FromArgb(alpha,0,0,0)))foreach(var r in rects)g.FillRectangle(black,r.X-o,r.Y-o,r.Width+2*o,r.Height+2*o);
    using(var fill=new SolidBrush(Color.FromArgb(alpha,color[0],color[1],color[2])))foreach(var r in rects)g.FillRectangle(fill,r);
  }
  void DrawArtwork(Graphics g,float scale,int alpha,int center,float rotation){
    // Bounded, validated RGBA pixels from the local profile; no paths or image decoder.
    object raw;var art=options!=null&&options.TryGetValue("artwork",out raw)?raw as Dictionary<string,object>:null;
    if(art==null)return;
    try{
      int width=(int)Num(art,"width",0),height=(int)Num(art,"height",0);object encoded;
      if(width<1||height<1||width>64||height>64||!art.TryGetValue("pixels",out encoded)||!(encoded is string)||((string)encoded).Length>21848)return;
      byte[] bytes=Convert.FromBase64String((string)encoded);if(bytes.Length!=width*height*4)return;
      using(var image=new Bitmap(width,height,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
        for(int y=0;y<height;y++)for(int x=0;x<width;x++){int p=(y*width+x)*4;image.SetPixel(x,y,Color.FromArgb(bytes[p+3],bytes[p],bytes[p+1],bytes[p+2]));}
        // Keep rotated artwork inside the 512px transparent window, including high-DPI screens.
        float size=Math.Min(352f,(float)Num(options,"imageSize",32)*scale),ratio=size/Math.Max(width,height);
        int w=(int)Math.Round(width*ratio),h=(int)Math.Round(height*ratio);
        /* Ungerade Bildgröße wie ein ungerader Strich: Mitte auf dem Pixel links oberhalb der Kante. */
        float cx=center-w%2/2f,cy=center-h%2/2f;
        g.TranslateTransform(cx,cy);g.RotateTransform(rotation);g.TranslateTransform(-cx,-cy);
        g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
        g.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.Half;
        using(var attributes=new System.Drawing.Imaging.ImageAttributes()){
          var matrix=new System.Drawing.Imaging.ColorMatrix();matrix.Matrix33=alpha/255f;attributes.SetColorMatrix(matrix);
          var rect=new Rectangle(center-(w+1)/2,center-(h+1)/2,w,h);
          g.DrawImage(image,rect,0,0,width,height,GraphicsUnit.Pixel,attributes);
        }
      }
    }catch(FormatException){}catch(ArgumentException){}
  }
  protected override void Dispose(bool disposing){if(disposing){SetMotion(false);if(mark!=null)mark.Dispose();if(hotkeyRegistered)UnregisterHotKey(Handle,ToggleHotkey);check.Dispose();motionTimer.Dispose();}if(rawBuffer!=IntPtr.Zero){System.Runtime.InteropServices.Marshal.FreeHGlobal(rawBuffer);rawBuffer=IntPtr.Zero;}base.Dispose(disposing);}
}

/*
 * Frage nach dem Match ("Neues Highlight-Video erstellen?") im TecMon-Stil.
 * Wird nie aktiviert (WS_EX_NOACTIVATE), nimmt also auch einem offenen CS2 keinen
 * Fokus. Buttons nach den UI-Regeln: Hover nur mit Maus, beim Druecken geben sie
 * sichtbar nach (96 %), Trefferflaeche mindestens 40 px hoch.
 */
class AutoPrompt : Form {
  public Action<bool> Answered;
  readonly string kicker,heading,text,yesLabel;readonly Font eyebrow=new Font("Segoe UI",8.5f,FontStyle.Bold),title=new Font("Segoe UI",14f,FontStyle.Bold),body=new Font("Segoe UI",10f),button=new Font("Segoe UI",10.5f,FontStyle.Bold);
  Rectangle yes,no;int hot=-1,pressed=-1,room=52;bool done;
  static readonly Color Top=Color.FromArgb(27,22,38),Bottom=Color.FromArgb(11,10,17),Text2=Color.FromArgb(232,230,240),Muted=Color.FromArgb(170,166,190),Violet=Color.FromArgb(167,139,250);
  protected override bool ShowWithoutActivation {get{return true;}}
  /* WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST */
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x8;return p;}}
  public AutoPrompt(string mapName):this(mapName,"TECMON · HIGHLIGHTS","Neues Highlight-Video erstellen?",UiText.F("Dein Match auf {0} ist vorbei. TecMon lädt die Demo, sobald CS2 zu ist, nimmt deine besten Szenen auf und lädt das Video hoch.",mapName.Replace("de_","")),"Ja, Video erstellen"){}
  /* Gleiches Fenster für andere Fragen nach dem Spiel (etwa „Stats hochladen?“). */
  public AutoPrompt(string mapName,string kickerText,string headingText,string bodyText,string yesText){
    kicker=kickerText;heading=UiText.T(headingText);text=UiText.T(bodyText);yesLabel=UiText.T(yesText);Text="TecMon";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;TopMost=true;DoubleBuffered=true;BackColor=Bottom;AccessibleName=heading;
    /* Längere Übersetzungen machen das Fenster höher statt den Text abzuschneiden. */
    room=Math.Max(52,TextRenderer.MeasureText(text,body,new Size(396,1000),TextFormatFlags.WordBreak).Height);ClientSize=new Size(440,134+room);
    yes=new Rectangle(22,76+room,232,42);no=new Rectangle(266,76+room,152,42);
    var area=Screen.PrimaryScreen.WorkingArea;Location=new Point(area.Right-Width-24,area.Bottom-Height-24);
    MouseMove+=(s,e)=>{int h=yes.Contains(e.Location)?0:no.Contains(e.Location)?1:-1;Cursor=h<0?Cursors.Default:Cursors.Hand;if(h!=hot){hot=h;Invalidate();}};
    MouseLeave+=(s,e)=>{hot=-1;pressed=-1;Invalidate();};
    MouseDown+=(s,e)=>{if(e.Button!=MouseButtons.Left)return;pressed=yes.Contains(e.Location)?0:no.Contains(e.Location)?1:-1;Invalidate();};
    MouseUp+=(s,e)=>{int was=pressed;pressed=-1;Invalidate();if(was==0&&yes.Contains(e.Location))Finish(true);else if(was==1&&no.Contains(e.Location))Finish(false);};
  }
  void Finish(bool answer){if(done)return;done=true;if(Answered!=null)Answered(answer);Close();}
  static System.Drawing.Drawing2D.GraphicsPath Cut(RectangleF r,float c){var p=new System.Drawing.Drawing2D.GraphicsPath();p.AddPolygon(new[]{new PointF(r.Left+c,r.Top),new PointF(r.Right,r.Top),new PointF(r.Right,r.Bottom-c),new PointF(r.Right-c,r.Bottom),new PointF(r.Left,r.Bottom),new PointF(r.Left,r.Top+c)});return p;}
  void Button(Graphics g,Rectangle r,string label,bool primary,int index){
    RectangleF box=r;if(pressed==index){float dx=r.Width*0.02f,dy=r.Height*0.02f;box=new RectangleF(r.X+dx,r.Y+dy,r.Width-2*dx,r.Height-2*dy);}
    bool over=hot==index;
    using(var path=Cut(box,10)){
      if(primary){using(var fill=new System.Drawing.Drawing2D.LinearGradientBrush(box,over?Color.FromArgb(248,220,150):TecMon.Gold,over?Color.FromArgb(222,176,82):Color.FromArgb(201,160,74),90f))g.FillPath(fill,path);}
      else{using(var fill=new SolidBrush(over?Color.FromArgb(70,Violet):Color.FromArgb(28,Violet)))g.FillPath(fill,path);using(var pen=new Pen(over?Violet:Color.FromArgb(150,Violet),1.5f))g.DrawPath(pen,path);}
    }
    TextRenderer.DrawText(g,label,button,Rectangle.Round(box),primary?Color.FromArgb(20,16,28):Text2,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPadding);
  }
  protected override void OnPaint(PaintEventArgs e){
    var g=e.Graphics;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
    var bounds=new RectangleF(1,1,ClientSize.Width-3,ClientSize.Height-3);
    using(var fill=new System.Drawing.Drawing2D.LinearGradientBrush(ClientRectangle,Top,Bottom,90f))g.FillRectangle(fill,ClientRectangle);
    using(var path=Cut(bounds,16))using(var pen=new Pen(TecMon.Gold,1.5f))g.DrawPath(pen,path);
    using(var pen=new Pen(Violet,3f))g.DrawLine(pen,22,20,64,20);
    TextRenderer.DrawText(g,kicker,eyebrow,new Point(70,13),TecMon.Gold);
    TextRenderer.DrawText(g,heading,title,new Point(20,36),Text2);
    TextRenderer.DrawText(g,text,body,new Rectangle(22,68,396,room),Muted,TextFormatFlags.WordBreak);
    Button(g,yes,yesLabel,true,0);Button(g,no,UiText.T("Nein"),false,1);
  }
}

/*
 * Rechtsklick auf die Figur: eigenes Schnellmenü im TecMon-Stil statt verschachtelter
 * Windows-Menüs. Kacheln für häufige Aktionen, Schalter, Persönlichkeit; alles Weitere
 * unter „Alle Optionen“. Hover nur mit Maus, gedrückte Buttons geben 4 % nach, Esc schließt.
 */
/* Übersetzte Texte der Figur (Nutzerwunsch 13.12.2026). Schlüssel ist der deutsche Text wie in public/i18n.js:
   erst genau, dann mit Zahlen als {0}, {1} …, dann Stück für Stück an „ · “. Nicht gefunden = deutsch.
   Sprachen gleich UI_LANGUAGES in desktop-settings.mjs. */
static class UiText {
  static readonly string[] Languages={"de","en","es","fr","pt","pl","tr","ru"};
  static Dictionary<string,string> table=new Dictionary<string,string>();
  public static string Lang="de";
  public static bool Known(string lang){return Array.IndexOf(Languages,lang)>=0;}
  public static void Use(string lang,Dictionary<string,object> catalog){
    var next=new Dictionary<string,string>();
    if(catalog!=null)foreach(var pair in catalog){var value=pair.Value as string;if(!string.IsNullOrEmpty(value))next[pair.Key]=value;}
    table=next;Lang=catalog==null?"de":lang;
  }
  static readonly System.Text.RegularExpressions.Regex Number=new System.Text.RegularExpressions.Regex(@"\d+(?:[.,:]\d+)*");
  static readonly System.Text.RegularExpressions.Regex Hole=new System.Text.RegularExpressions.Regex(@"\{(\d+)\}");
  static readonly System.Text.RegularExpressions.Regex Space=new System.Text.RegularExpressions.Regex(@"\s+");
  public static string T(string text){
    if(string.IsNullOrEmpty(text)||Lang=="de")return text;
    var key=Space.Replace(text.Trim()," ");string found;
    if(table.TryGetValue(key,out found))return found;
    var numbers=new List<string>();
    var template=Number.Replace(key,m=>{numbers.Add(m.Value);return "{"+(numbers.Count-1)+"}";});
    if(numbers.Count>0&&table.TryGetValue(template,out found))return Hole.Replace(found,m=>{int i=int.Parse(m.Groups[1].Value);return i<numbers.Count?numbers[i]:m.Value;});
    if(key.Contains(" · ")){var parts=key.Split(new[]{" · "},StringSplitOptions.None);bool hit=false;for(int i=0;i<parts.Length;i++){var t=T(parts[i]);if(t!=parts[i])hit=true;parts[i]=t;}if(hit)return string.Join(" · ",parts);}
    return text;
  }
  /* Ganzer Satz mit Platzhaltern, etwa F("Schritt {0} von {1}",2,5). Ohne Eintrag bleibt der deutsche Satz. */
  public static string F(string template,params object[] values){
    string found;if(Lang=="de"||!table.TryGetValue(template,out found))found=template;
    return Hole.Replace(found,m=>{int i=int.Parse(m.Groups[1].Value);return i<values.Length?Convert.ToString(values[i]):m.Value;});
  }
  /* Mehrzeilige Texte zeilenweise, damit Absätze erhalten bleiben. */
  public static string Lines(string text){return string.IsNullOrEmpty(text)||Lang=="de"?text:string.Join("\n",text.Split('\n').Select(T).ToArray());}
}
class QuickMenu : Form {
  class Item {public string Kind,Label,Sub;public Rectangle Box;public Action Run;public Func<bool> On;public string Value;public bool Danger,Primary;}
  readonly List<Item> items=new List<Item>();int hot=-1,pressed=-1;int y;
  public string Status="";
  static readonly Color Top=Color.FromArgb(27,22,38),Bottom=Color.FromArgb(11,10,17),Violet=Color.FromArgb(167,139,250),Text2=Color.FromArgb(236,233,244),Muted=Color.FromArgb(160,154,182),Red=Color.FromArgb(251,113,133);
  readonly Font eyebrow=new Font("Segoe UI",7.5f,FontStyle.Bold),label=new Font("Segoe UI",9.5f,FontStyle.Bold),small=new Font("Segoe UI",8f),tiny=new Font("Segoe UI",7f),body=new Font("Segoe UI",9.5f);
  const int W=320,Pad=14,Gap=6;
  readonly List<KeyValuePair<int,string>> headings=new List<KeyValuePair<int,string>>();
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x80|0x8;p.ClassStyle|=0x20000;return p;}}
  public QuickMenu(){
    FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;TopMost=true;DoubleBuffered=true;KeyPreview=true;BackColor=Bottom;Text="TecMon Menü";y=58;
    Deactivate+=(s,e)=>Close();KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape)Close();};
    MouseMove+=(s,e)=>{int h=Hit(e.Location);Cursor=h<0?Cursors.Default:Cursors.Hand;if(h!=hot){hot=h;Invalidate();}};
    MouseLeave+=(s,e)=>{hot=-1;pressed=-1;Invalidate();};
    MouseDown+=(s,e)=>{if(e.Button!=MouseButtons.Left)return;pressed=Hit(e.Location);Invalidate();};
    MouseUp+=(s,e)=>{int was=pressed;pressed=-1;Invalidate();if(was<0||Hit(e.Location)!=was)return;var item=items[was];if(item.Kind=="toggle"){if(item.Run!=null)item.Run();Invalidate();return;}if(item.Kind=="chip"){if(item.Run!=null)item.Run();Invalidate();return;}Close();if(item.Run!=null)item.Run();};
  }
  int Hit(Point p){for(int i=0;i<items.Count;i++)if(items[i].Box.Contains(p))return i;return -1;}
  public void Heading(string text){y+=4;headings.Add(new KeyValuePair<int,string>(y,UiText.T(text)));y+=18;}
  /* Kacheln immer paarweise: zwei Spalten. */
  int column;
  public void Tile(string text,string sub,Action run){int w=(W-2*Pad-Gap)/2;var box=new Rectangle(Pad+column*(w+Gap),y,w,46);items.Add(new Item{Kind="tile",Label=UiText.T(text),Sub=UiText.T(sub),Run=run,Box=box});if(column==1){column=0;y+=46+Gap;}else column=1;}
  public void EndTiles(){if(column==1){column=0;y+=46+Gap;}}
  public void Toggle(string text,Func<bool> on,Action run){items.Add(new Item{Kind="toggle",Label=UiText.T(text),On=on,Run=run,Box=new Rectangle(Pad,y,W-2*Pad,34)});y+=36;}
  public void Chips(string[] labels,string[] values,Func<string> current,Action<string> pick){int w=(W-2*Pad-Gap*(labels.Length-1))/labels.Length;for(int i=0;i<labels.Length;i++){string v=values[i];items.Add(new Item{Kind="chip",Label=UiText.T(labels[i]),Value=v,On=()=>current()==v,Run=()=>pick(v),Box=new Rectangle(Pad+i*(w+Gap),y,w,32)});}y+=32+Gap;}
  /* Bereichszeile: dieselben sechs Bereiche in derselben Reihenfolge wie im Fenster; Klick öffnet genau diesen Bereich. */
  public void Area(string name,string sub,Action open){y+=6;items.Add(new Item{Kind="area",Label=UiText.T(name),Sub=UiText.T(sub),Run=open,Box=new Rectangle(Pad,y,W-2*Pad,26)});y+=28;}
  public void Primary(string text,Action run){items.Add(new Item{Kind="link",Label=UiText.T(text),Run=run,Primary=true,Box=new Rectangle(Pad,y,W-2*Pad,36)});y+=40;}
  public void Footer(string text,Action run,bool danger){items.Add(new Item{Kind="link",Label=UiText.T(text),Run=run,Danger=danger,Box=new Rectangle(Pad,y,W-2*Pad,34)});y+=36;}
  public void Fit(){ClientSize=new Size(W,y+Pad-4);}
  public void Open(Point at){
    Fit();var area=Screen.FromPoint(at).WorkingArea;
    int x=Math.Min(Math.Max(area.Left+8,at.X-W/2),area.Right-Width-8),top=Math.Min(Math.Max(area.Top+8,at.Y-Height-8),area.Bottom-Height-8);
    Location=new Point(x,top);Show();Activate();
  }
  static System.Drawing.Drawing2D.GraphicsPath Cut(RectangleF r,float c){var p=new System.Drawing.Drawing2D.GraphicsPath();p.AddPolygon(new[]{new PointF(r.Left+c,r.Top),new PointF(r.Right,r.Top),new PointF(r.Right,r.Bottom-c),new PointF(r.Right-c,r.Bottom),new PointF(r.Left,r.Bottom),new PointF(r.Left,r.Top+c)});return p;}
  RectangleF Press(Rectangle r,int i){if(pressed!=i)return r;return new RectangleF(r.X+r.Width*0.02f,r.Y+r.Height*0.02f,r.Width*0.96f,r.Height*0.96f);}
  protected override void OnPaint(PaintEventArgs e){
    var g=e.Graphics;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
    using(var fill=new System.Drawing.Drawing2D.LinearGradientBrush(ClientRectangle,Top,Bottom,90f))g.FillRectangle(fill,ClientRectangle);
    using(var frame=Cut(new RectangleF(1,1,ClientSize.Width-3,ClientSize.Height-3),14))using(var pen=new Pen(TecMon.Gold,1.4f))g.DrawPath(pen,frame);
    using(var bar=new Pen(Violet,3f))g.DrawLine(bar,Pad,18,Pad+30,18);
    TextRenderer.DrawText(g,"TECMON",eyebrow,new Point(Pad+36,11),TecMon.Gold);
    bool good=Status.StartsWith("●");string status=UiText.T(Status.TrimStart('●','○',' '));
    using(var orb=new SolidBrush(good?Color.FromArgb(132,214,172):Violet))g.FillPolygon(orb,new[]{new PointF(Pad+4.5f,32),new PointF(Pad+9,36.5f),new PointF(Pad+4.5f,41),new PointF(Pad,36.5f)});
    TextRenderer.DrawText(g,status,body,new Rectangle(Pad+16,27,W-2*Pad-16,22),Text2,TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
    foreach(var h in headings)TextRenderer.DrawText(g,h.Value,eyebrow,new Point(Pad,h.Key),Violet);
    for(int i=0;i<items.Count;i++){
      var item=items[i];bool over=hot==i;var box=Press(item.Box,i);
      if(item.Kind=="area"){
        using(var line=new Pen(Color.FromArgb(60,Violet)))g.DrawLine(line,box.X,box.Y-4,box.Right,box.Y-4);
        if(over)using(var fill=new SolidBrush(Color.FromArgb(34,Violet)))using(var path=Cut(box,6))g.FillPath(fill,path);
        var mark=new PointF(box.X+6,box.Y+box.Height/2);using(var dia=new SolidBrush(over?TecMon.Gold:Violet))g.FillPolygon(dia,new[]{new PointF(mark.X,mark.Y-4),new PointF(mark.X+4,mark.Y),new PointF(mark.X,mark.Y+4),new PointF(mark.X-4,mark.Y)});
        TextRenderer.DrawText(g,item.Label+"  ›",label,new Rectangle((int)box.X+16,(int)box.Y,150,(int)box.Height),over?TecMon.Gold:Text2,TextFormatFlags.VerticalCenter|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
        // Hinweis rechts beginnt erst hinter dem Bereichsnamen (Menüprüfung 13.12.2026: „…, Ov…“ war abgeschnitten).
        int lead=16+TextRenderer.MeasureText(g,item.Label+"  ›",label,Size.Empty,TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix).Width+8;
        TextRenderer.DrawText(g,item.Sub??"",small,new Rectangle((int)box.X+lead,(int)box.Y,Math.Max(10,(int)box.Width-lead-6),(int)box.Height),Muted,TextFormatFlags.VerticalCenter|TextFormatFlags.Right|TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
      } else if(item.Kind=="tile"){
        using(var path=Cut(box,8)){using(var fill=new SolidBrush(over?Color.FromArgb(62,Violet):Color.FromArgb(26,255,255,255)))g.FillPath(fill,path);using(var pen=new Pen(over?TecMon.Gold:Color.FromArgb(70,Violet),1f))g.DrawPath(pen,path);}
        TextRenderer.DrawText(g,item.Label,label,new Rectangle((int)box.X+10,(int)box.Y+6,(int)box.Width-14,18),Text2,TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
        TextRenderer.DrawText(g,item.Sub??"",small,new Rectangle((int)box.X+10,(int)box.Y+25,(int)box.Width-14,16),Muted,TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
      } else if(item.Kind=="toggle"){
        bool on=item.On!=null&&item.On();
        if(over)using(var fill=new SolidBrush(Color.FromArgb(34,Violet)))using(var path=Cut(box,6))g.FillPath(fill,path);
        TextRenderer.DrawText(g,item.Label,body,new Rectangle((int)box.X+8,(int)box.Y,(int)box.Width-60,(int)box.Height),Text2,TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
        /* Eckiger Schalter im TecMon-Stil: Raute als Knopf, Gold = an, Wort daneben. */
        var track=new RectangleF(box.Right-50,box.Y+box.Height/2-11,42,22);
        TextRenderer.DrawText(g,UiText.T(on?"AN":"AUS"),small,new Rectangle((int)track.X-60,(int)box.Y,56,(int)box.Height),on?TecMon.Gold:Muted,TextFormatFlags.VerticalCenter|TextFormatFlags.Right|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
        using(var path=Cut(track,5)){using(var fill=new SolidBrush(on?Color.FromArgb(56,TecMon.Gold):Color.FromArgb(38,34,56)))g.FillPath(fill,path);using(var pen=new Pen(on?TecMon.Gold:Color.FromArgb(74,66,102)))g.DrawPath(pen,path);}
        float kx=on?track.Right-12:track.X+11,ky=track.Y+track.Height/2;
        using(var knob=new SolidBrush(on?TecMon.Gold:Muted))g.FillPolygon(knob,new[]{new PointF(kx,ky-6),new PointF(kx+6,ky),new PointF(kx,ky+6),new PointF(kx-6,ky)});
      } else if(item.Kind=="chip"){
        bool on=item.On!=null&&item.On();
        using(var path=Cut(box,6)){
          if(on){using(var fill=new SolidBrush(Color.FromArgb(34,TecMon.Gold)))g.FillPath(fill,path);using(var pen=new Pen(TecMon.Gold))g.DrawPath(pen,path);}
          else{using(var fill=new SolidBrush(over?Color.FromArgb(60,Violet):Color.FromArgb(22,255,255,255)))g.FillPath(fill,path);using(var pen=new Pen(Color.FromArgb(80,Violet)))g.DrawPath(pen,path);}
        }
        // Lange Wörter („Anstupsen“) eine Stufe kleiner statt abgeschnitten.
        var chipFont=TextRenderer.MeasureText(g,item.Label,small,Size.Empty,TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix).Width>(int)box.Width-6?tiny:small;
        TextRenderer.DrawText(g,item.Label,chipFont,Rectangle.Round(box),on?TecMon.Gold:Text2,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
      } else {
        if(item.Primary){using(var path=Cut(box,7)){using(var fill=new SolidBrush(Color.FromArgb(over?60:30,TecMon.Gold)))g.FillPath(fill,path);using(var pen=new Pen(TecMon.Gold))g.DrawPath(pen,path);}
          TextRenderer.DrawText(g,item.Label,label,Rectangle.Round(box),TecMon.Gold,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);continue;}
        if(over)using(var fill=new SolidBrush(Color.FromArgb(item.Danger?40:34,item.Danger?Red:Violet)))using(var path=Cut(box,6))g.FillPath(fill,path);
        TextRenderer.DrawText(g,item.Label,body,new Rectangle((int)box.X+8,(int)box.Y,(int)box.Width-16,(int)box.Height),item.Danger?Red:Text2,TextFormatFlags.VerticalCenter|TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
      }
    }
  }
}

class TipBubble : Form {
  int logicalWidth=444,logicalHeight=232;float displayScale=1,requestedScale=1;
  string bubbleStyle="classic";Color bubbleBackground=Color.FromArgb(27,22,38),bubbleAccent=TecMon.Gold,bubbleText=Color.FromArgb(243,241,247);bool bubbleGlow=true;int bubbleAlpha=255;
  /* Formen: classic (abgeschrägt), round, flat, hud (Visier mit Scanlines), comic (dicker Rand, harter Schatten), pixel (Stufenecken). */
  public static readonly string[] Styles={"classic","round","flat","hud","comic","pixel"};
  bool Glows(){return bubbleGlow&&(bubbleStyle=="classic"||bubbleStyle=="round"||bubbleStyle=="hud");}
  static Color SettingColor(Dictionary<string,object> d,string key,Color fallback){object value;if(d==null||!d.TryGetValue(key,out value))return fallback;try{return ColorTranslator.FromHtml("#"+Convert.ToString(value));}catch{return fallback;}}
  public void SetLook(Dictionary<string,object> d){
    if(d==null)return;object value;
    requestedScale=d.TryGetValue("bubbleSize",out value)?Math.Max(75,Math.Min(175,Convert.ToInt32(value)))/100f:1;
    bubbleStyle=d.TryGetValue("bubbleStyle",out value)?Convert.ToString(value):"classic";if(Array.IndexOf(Styles,bubbleStyle)<0)bubbleStyle="classic";
    int opacity=100;try{if(d.TryGetValue("bubbleOpacity",out value))opacity=Math.Max(40,Math.Min(100,Convert.ToInt32(value)));}catch{opacity=100;}bubbleAlpha=(int)Math.Round(opacity*2.55);
    bubbleBackground=SettingColor(d,"bubbleBackground",Color.FromArgb(27,22,38));bubbleAccent=SettingColor(d,"bubbleAccent",TecMon.Gold);bubbleText=SettingColor(d,"bubbleText",Color.FromArgb(243,241,247));bubbleGlow=!d.TryGetValue("bubbleGlow",out value)||!(value is bool)||(bool)value;
    if(Mirror!=null)Mirror.SetLook(d);
    photoScale=0;FitSize(Screen.FromRectangle(Bounds).WorkingArea);placementKey="";if(Visible){if(Glows())runner.Start();if(lastAnchor.HasValue)Relayout(lastAnchor.Value);else Push();}
  }
  void FitSize(Rectangle area){displayScale=Math.Min(requestedScale,Math.Min((area.Width-16)/(float)Math.Max(1,logicalWidth),(area.Height-16)/(float)Math.Max(1,logicalHeight)));displayScale=Math.Max(0.1f,displayScale);ClientSize=new Size(Math.Max(1,(int)Math.Ceiling(logicalWidth*displayScale)),Math.Max(1,(int)Math.Ceiling(logicalHeight*displayScale)));}
  readonly System.Windows.Forms.Timer hide=new System.Windows.Forms.Timer(),runner=new System.Windows.Forms.Timer();
  readonly Font monoBrand=new Font("Consolas",16,FontStyle.Bold),titleFont=new Font("Segoe UI",9,FontStyle.Bold),bodyFont=new Font("Segoe UI",12),olderFont=new Font("Segoe UI",10.5f),smallFont=new Font("Segoe UI",8,FontStyle.Bold),brandFont=new Font("Segoe UI",17,FontStyle.Bold),statusFont=new Font("Segoe UI",10.5f),closeFont=new Font("Segoe UI",15);
  /* Mehrere Tipps derselben Runde stapeln sich in einer größeren Sprechblase, der neueste oben. */
  readonly List<string[]> entries=new List<string[]>();readonly List<int> heights=new List<int>();long group=long.MinValue;Dictionary<string,object> visual;Bitmap radar;string radarFile="";
  const int Visual=364,Edge=10,Tail=16,Pad=24,Cut=16,Header=92;
  bool tailLeft,tailNone;int tailY=60;float phase;Rectangle? lastAnchor;
  /* Frei verschiebbar: Ziehen löst die Blase von der Figur (Free + FreePos), ein einfacher Klick blendet sie aus.
     Moved meldet die neue Position zum Speichern in desktop.json. Kopien auf dem CS2-Monitor sind nicht ziehbar. */
  public bool Draggable=true,Free;public Point? FreePos;public Action<Point> Moved;
  /* Jede gezeigte Meldung (Überschrift, Text, Runde; -2 = Live-Wert) für das Overlay-Feld. */
  public Action<string,string,long> Shown;
  bool pressed,dragging;Point pressAt,pressFrom;
  static readonly Color Cyan=Color.FromArgb(103,232,249),Orange=Color.FromArgb(251,146,60),Green=Color.FromArgb(74,222,128),Violet=Color.FromArgb(167,139,250),VioletLight=Color.FromArgb(216,203,255);
  protected override bool ShowWithoutActivation {get{return true;}}
  /* WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_LAYERED: freigestellt, nimmt CS2 nie den Fokus. */
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x8|0x80000;return p;}}
  public TipBubble(){
    Text="TecMon Rundentipp";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;BackColor=Color.FromArgb(9,8,14);DoubleBuffered=true;Cursor=Cursors.Hand;AccessibleName="TecMon Rundentipp";
    hide.Tick+=(s,e)=>Quiet();
    MouseDown+=(s,e)=>{if(e.Button!=MouseButtons.Left)return;pressed=true;dragging=false;pressAt=Cursor.Position;pressFrom=Location;Capture=true;};
    MouseMove+=(s,e)=>{if(!pressed||!Draggable)return;var now=Cursor.Position;if(!dragging&&Math.Abs(now.X-pressAt.X)+Math.Abs(now.Y-pressAt.Y)<5)return;if(!dragging){dragging=true;hide.Stop();Cursor=Cursors.SizeAll;}var area=Screen.FromPoint(now).WorkingArea;Location=DesktopPet.Fit(new Point(pressFrom.X+now.X-pressAt.X,pressFrom.Y+now.Y-pressAt.Y),area,Size);if(!tailNone){tailNone=true;}Push();};
    MouseUp+=(s,e)=>{if(e.Button!=MouseButtons.Left||!pressed)return;pressed=false;Capture=false;Cursor=Cursors.Hand;if(!dragging){Quiet();return;}EndDrag();};
    /* Capture verloren (z. B. Fensterwechsel): Ziehen wie beim Loslassen abschließen, Ausblend-Zeit neu starten. */
    MouseCaptureChanged+=(s,e)=>{if(pressed&&!Capture){pressed=false;Cursor=Cursors.Hand;if(dragging)EndDrag();}};
    /* Lila Licht, das einmal in etwa drei Sekunden um den Rahmen läuft. */
    runner.Interval=33;runner.Tick+=(s,e)=>{if(!Glows()){runner.Stop();return;}phase=(phase+0.011f)%1f;Push();};
    /* Ohne Lauflicht (Form ohne Leuchten oder abgeschaltet) bleibt das Bild stehen: kein Neuzeichnen 30-mal je Sekunde. */
    VisibleChanged+=(s,e)=>{if(Visible){if(Glows())runner.Start();Push();}else runner.Stop();};
  }
  void EndDrag(){dragging=false;Free=true;FreePos=Location;tailNone=true;placementKey="";if(Moved!=null)Moved(Location);if(!remains&&Visible){hide.Stop();hide.Interval=12000;hide.Start();}}
  static string Kind(Dictionary<string,object> data){object value;return data!=null&&data.TryGetValue("type",out value)?Convert.ToString(value):"";}
  /* Radarbild aus dem eigenen lokalen Radar-Ordner; ohne Datei bleibt es beim Text. */
  bool LoadRadar(string file){
    if(file==radarFile&&radar!=null)return true;
    if(radar!=null){radar.Dispose();radar=null;}radarFile="";
    try{if(string.IsNullOrEmpty(file)||!file.EndsWith(".png",StringComparison.OrdinalIgnoreCase)||!File.Exists(file))return false;using(var stream=new MemoryStream(File.ReadAllBytes(file)))using(var image=Image.FromStream(stream))radar=new Bitmap(image);radarFile=file;return true;}catch{return false;}
  }
  /* Standard-Smoke (Nutzerwunsch 29.12.2026): Zielbild groß, Text darunter, dann Radar-Ausschnitt und Blick auf die fertige
     Smoke. Die Bilder werden einmal in der Größe der Blase vorbereitet, damit das Lauflicht nicht 30-mal je Sekunde skaliert. */
  const int PhotoWidth=480,PhotoHeight=270,SmallWidth=234,SmallHeight=132;
  string[] photoEntry;Bitmap photoTop,photoRow;float photoScale;
  readonly Font photoTitle=new Font("Segoe UI",13,FontStyle.Bold);
  static Bitmap LocalPng(string file){try{if(string.IsNullOrEmpty(file)||!file.EndsWith(".png",StringComparison.OrdinalIgnoreCase)||!File.Exists(file))return null;using(var stream=new MemoryStream(File.ReadAllBytes(file)))using(var image=Image.FromStream(stream))return new Bitmap(image);}catch{return null;}}
  static string Field(Dictionary<string,object> data,string key){object value;return data!=null&&data.TryGetValue(key,out value)?Convert.ToString(value)??"":"";}
  void DropPhoto(){photoEntry=null;photoScale=0;if(photoTop!=null){photoTop.Dispose();photoTop=null;}if(photoRow!=null){photoRow.Dispose();photoRow=null;}}
  static Graphics PhotoCanvas(Bitmap bitmap,float scale){var g=Graphics.FromImage(bitmap);g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;g.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;g.ScaleTransform(scale,scale);return g;}
  bool PreparePhoto(Dictionary<string,object> data,float scale){
    if(photoTop!=null&&photoScale==scale)return true;
    using(var aim=LocalPng(Field(data,"image"))){
      if(aim==null)return false;
      if(photoTop!=null)photoTop.Dispose();if(photoRow!=null)photoRow.Dispose();photoScale=scale;
      photoTop=new Bitmap(Math.Max(1,(int)Math.Round(PhotoWidth*scale)),Math.Max(1,(int)Math.Round(PhotoHeight*scale)),System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
      photoRow=new Bitmap(photoTop.Width,Math.Max(1,(int)Math.Round(SmallHeight*scale)),System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
      using(var edge=new Pen(Color.FromArgb(200,bubbleAccent),1.4f)){
        using(var g=PhotoCanvas(photoTop,scale)){g.DrawImage(aim,new Rectangle(0,0,PhotoWidth,PhotoHeight));g.DrawRectangle(edge,0.7f,0.7f,PhotoWidth-1.4f,PhotoHeight-1.4f);}
        using(var g=PhotoCanvas(photoRow,scale))using(var map=LocalPng(Field(data,"radar")))using(var target=LocalPng(Field(data,"target"))){
          int left=0;object raw;var line=data.TryGetValue("line",out raw)?raw as Dictionary<string,object>:null;
          if(map!=null&&line!=null){PhotoRadar(g,map,line);left=PhotoWidth-SmallWidth;}
          if(target!=null){var box=new Rectangle(left,0,SmallWidth,SmallHeight);g.DrawImage(target,box);g.DrawRectangle(edge,left+0.7f,0.7f,SmallWidth-1.4f,SmallHeight-1.4f);Label(g,"So sieht sie aus",left+SmallWidth/2f,SmallHeight-11,Color.White);}
        }
      }
      return true;
    }
  }
  /* Radar-Ausschnitt um Standpunkt (weißer Punkt) und Landestelle (goldener Ring), Werte als Anteile des Radarbilds. */
  void PhotoRadar(Graphics g,Bitmap map,Dictionary<string,object> line){
    float x1=Num(line["x1"]),y1=Num(line["y1"]),x2=Num(line["x2"]),y2=Num(line["y2"]),ratio=SmallWidth/(float)SmallHeight;
    float wide=Math.Min(1f,Math.Max(0.3f,Math.Max(Math.Abs(x2-x1)+0.16f,(Math.Abs(y2-y1)+0.14f)*ratio))),high=wide/ratio;
    float left=Math.Max(0,Math.Min(1-wide,(x1+x2-wide)/2)),top=Math.Max(0,Math.Min(1-high,(y1+y2-high)/2)),k=SmallWidth/wide;
    using(var back=new SolidBrush(Color.FromArgb(255,12,10,18)))g.FillRectangle(back,0,0,SmallWidth,SmallHeight);
    g.DrawImage(map,new Rectangle(0,0,SmallWidth,SmallHeight),new RectangleF(left*map.Width,top*map.Height,wide*map.Width,high*map.Height),GraphicsUnit.Pixel);
    var from=new PointF((x1-left)*k,(y1-top)*k);var to=new PointF((x2-left)*k,(y2-top)*k);
    using(var white=new Pen(Color.FromArgb(230,255,255,255),2f))g.DrawLine(white,from,to);
    using(var dot=new SolidBrush(Color.White))g.FillEllipse(dot,from.X-4.5f,from.Y-4.5f,9,9);
    using(var ring=new Pen(TecMon.Gold,2.6f))g.DrawEllipse(ring,to.X-7,to.Y-7,14,14);
    Label(g,"Du",from.X,from.Y<20?from.Y+14:from.Y-13,Color.White);
    using(var edge=new Pen(Color.FromArgb(200,bubbleAccent),1.4f))g.DrawRectangle(edge,0.7f,0.7f,SmallWidth-1.4f,SmallHeight-1.4f);
  }
  static string[] PhotoLines(string text){int cut=text.IndexOf('\n');return cut<0?new[]{text,""}:new[]{text.Substring(0,cut),text.Substring(cut+1)};}
  int PhotoText(Graphics g){return (int)Math.Ceiling(g.MeasureString(PhotoLines(photoEntry[1])[1],bodyFont,PhotoWidth).Height);}
  int photoTextHeight;
  int PhotoBlock(){return PhotoHeight+10+28+photoTextHeight+10+SmallHeight+16;}
  int DrawPhoto(Graphics g,int x,int y){
    if(!PreparePhoto(visual,displayScale))return y;
    var lines=PhotoLines(photoEntry[1]);Native(g,photoTop,x,y);y+=PhotoHeight+10;
    using(var gold=new SolidBrush(bubbleAccent))g.DrawString(lines[0],photoTitle,gold,x-3,y);y+=28;
    using(var ink=new SolidBrush(bubbleText))g.DrawString(lines[1],bodyFont,ink,new RectangleF(x,y,PhotoWidth,photoTextHeight+4));y+=photoTextHeight+10;
    Native(g,photoRow,x,y);return y+SmallHeight+16;
  }
  /* Vorbereitetes Bild Pixel für Pixel setzen, ohne erneutes Skalieren. */
  void Native(Graphics g,Bitmap image,float x,float y){var state=g.Save();g.ResetTransform();g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;g.DrawImage(image,new Rectangle((int)Math.Round(x*displayScale),(int)Math.Round(y*displayScale),image.Width,image.Height));g.Restore(state);}
  /* Runde läuft und du lebst: sofort ausblenden, damit nichts beim Spielen stört. */
  /* Text der neuesten Meldung, damit ein Absender nur seine eigene stehende Blase schließt. */
  public string NewestText{get{return entries.Count>0?entries[entries.Count-1][1]:"";}}
  public void Quiet(){hide.Stop();if(Visible)Hide();if(Mirror!=null)Mirror.Quiet();}
  public bool HasPhoto{get{return Visible&&photoEntry!=null;}}
  /* Smoke-Bild noch ms stehen lassen (Nutzerwunsch 30.12.2026). alone: Runde läuft, die übrigen Tipps verschwinden trotzdem. */
  public void HoldPhoto(int ms,bool alone){
    if(!HasPhoto)return;
    if(alone&&entries.Count>1){var keep=photoEntry;entries.Clear();entries.Add(keep);var at=lastAnchor??Bounds;Measure(at);placementKey="";Relayout(at);Push();}
    if(!dragging){hide.Stop();hide.Interval=Math.Max(250,ms);hide.Start();}
    if(Mirror!=null)Mirror.HoldPhoto(ms,alone);
  }
  /* Menüs werden beim Öffnen aktiviert und rutschen damit über die Blase. Reicht der Platz nicht für eine freie Stelle,
     bleibt die Blase ohne Aktivierung obenauf, damit Witz oder Tipp lesbar sind; ein Klick blendet sie aus. */
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hWnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
  public void Raise(){if(IsHandleCreated)SetWindowPos(Handle,new IntPtr(-1),0,0,0,0,0x0001|0x0002|0x0010);}
  Rectangle Frame(){return new Rectangle(Edge+(tailLeft?Tail:0),Edge,logicalWidth-2*Edge-Tail,logicalHeight-2*Edge);}
  int ContentLeft(){return Frame().Left+Pad;}
  int ContentWidth(){return Frame().Width-2*Pad;}
  /* Live-Anzeigen: schmalere Blase, Farbe nach Lage (Bombe rot, Magazin orange, Rundenwerte grün). */
  public bool Compact;public Func<Rectangle[]> Avoid;string placementKey="";
  public TipBubble Mirror;public Func<Rectangle?> MirrorAnchor;bool remains;
  void SyncMirror(bool refresh){
    if(Mirror==null||(!Visible&&!refresh))return;var at=MirrorAnchor==null?null:MirrorAnchor();
    if(!at.HasValue){Mirror.Quiet();return;}
    if(refresh||!Mirror.Visible){Mirror.Compact=Compact;for(int i=0;i<entries.Count;i++)Mirror.Present(entries[i][0],entries[i][1],at.Value,visual,group,i>0,remains);}
    else Mirror.Relayout(at.Value);
  }
  public void Relayout(Rectangle anchor){
    if(dragging)return;lastAnchor=anchor;
    bool free=Free&&FreePos.HasValue;var area=free?Screen.FromPoint(FreePos.Value).WorkingArea:Screen.FromRectangle(anchor).WorkingArea;FitSize(area);var obstacles=Avoid==null?new Rectangle[0]:Avoid();
    string key=(free?"free"+FreePos.Value.ToString():anchor.ToString())+Size.ToString()+String.Join("|",obstacles.Select(r=>r.ToString()).ToArray());if(key==placementKey){SyncMirror(false);return;}placementKey=key;
    if(free){Location=DesktopPet.Fit(FreePos.Value,area,Size);tailNone=true;}
    else{
      Location=DesktopMotion.BubbleSpot(anchor,area,Size,obstacles);
      /* Spitze nur, wenn die Blase wirklich neben der Figur steht; über/unter der Figur zeigte sie früher ins Leere. */
      tailLeft=Left>=anchor.Right;tailNone=!(tailLeft||Right<=anchor.Left);
      var f=Frame();tailY=Math.Max(f.Top+Cut+18,Math.Min(f.Bottom-Cut-18,(int)((anchor.Top+anchor.Height/2-Top)/displayScale)));
    }
    /* Liegt die Blase auf Figur oder Menü, bleibt sie ohne Aktivierung obenauf (früher verschwand sie hinter der Figur). */
    if(Visible&&(obstacles.Length>0||Bounds.IntersectsWith(anchor)))Raise();
    if(Visible)Push();SyncMirror(false);
  }
  /* Die Farbe der Raute hängt am deutschen Titel; Named() merkt ihn sich zum gezeigten, übersetzten. */
  static readonly Dictionary<string,string> titles=new Dictionary<string,string>();
  public static string Named(string shown,string german){if(shown!=german){if(titles.Count>400)titles.Clear();titles[shown]=german;}return shown;}
  public static string Title(string german){return Named(UiText.T(german),german);}
  static readonly Dictionary<string,string> LiveTitles=new Dictionary<string,string>{{"c4","Bombe"},{"ammo","Magazin"},{"kills","Diese Runde"},{"round","Rundenbilanz"}};
  public static string Live(string heading,string kind){string german;return LiveTitles.TryGetValue(kind??"",out german)?Named(heading,german):heading;}
  internal static Color Dot(string title){string german;if(titles.TryGetValue(title,out german))title=german;if(title.StartsWith("Bombe")||title.StartsWith("Entschärfen"))return Color.FromArgb(251,113,133);if(title.StartsWith("Magazin"))return Orange;if(title=="Diese Runde"||title=="Rundenbilanz")return Green;switch(title){case "Stark":case "Zusammenfassung":case "Aufwärmen":return Color.FromArgb(74,222,128);case "Nach dem Tod":case "Kopf frei":return Color.FromArgb(251,113,133);case "Deine Matches":case "Map":case "Team":return Color.FromArgb(167,139,250);default:return TecMon.Gold;}}
  public void Present(string heading,string text,Rectangle anchor,Dictionary<string,object> picture,long round,bool stack){Present(heading,text,anchor,picture,round,stack,false);}
  /* sticky: bleibt stehen, bis die nächste Meldung kommt oder jemand klickt (Fortschritt beim Video). */
  public void Present(string heading,string text,Rectangle anchor,Dictionary<string,object> picture,long round,bool stack,bool sticky){
    remains=sticky;
    bool append=stack&&Visible&&round==group&&entries.Count>0;
    if(!append){entries.Clear();visual=null;DropPhoto();}
    group=round;entries.Add(new string[]{heading,(text??"").Replace(" %"," %").Replace(" $"," $")});while(entries.Count>4)entries.RemoveAt(entries[0]==photoEntry?1:0);
    string kind=Kind(picture);
    if(kind=="map"&&!LoadRadar(Convert.ToString(picture["image"])))kind="";
    /* Eine Standard-Smoke bleibt in ihrer Kaufzeit stehen; spätere Tipps kommen als Text darunter. */
    if(kind=="photo"&&!object.ReferenceEquals(visual,picture)){DropPhoto();if(PreparePhoto(picture,displayScale)){visual=picture;photoEntry=entries[entries.Count-1];}}
    else if((kind=="map"||kind=="spray")&&photoEntry==null)visual=picture;
    int letters=Measure(anchor);
    placementKey="";Relayout(anchor);
    /* Keine Fensterform mehr: außerhalb des Rahmens ist das Bild durchsichtig, der lila Schein läuft weich aus. */
    if(!Visible)Show();Push();if(Avoid!=null&&Avoid().Length>0)Raise();
    SyncMirror(true);if(Shown!=null)Shown(heading,text,round);
    hide.Stop();if(sticky)return;hide.Interval=Math.Max(7000,Math.Min(visual!=null||entries.Count>1?25000:16000,4000+letters*55+(visual!=null?6000:0)));hide.Start();
  }
  /* Größe der Blase aus Bild und Texten; gibt die Zahl der Zeichen für die Lesezeit zurück. */
  int Measure(Rectangle anchor){
    string kind=Kind(visual);
    int inner=kind=="photo"?PhotoWidth:visual!=null?Visual:entries.Count>1?430:Compact?300:360;
    int width=inner+2*Pad+2*Edge+Tail;
    heights.Clear();int body=0,letters=0;
    using(var g=CreateGraphics())for(int i=entries.Count-1;i>=0;i--){if(entries[i]==photoEntry){photoTextHeight=PhotoText(g);heights.Add(0);letters+=entries[i][1].Length;continue;}bool newest=i==entries.Count-1&&photoEntry==null;var size=g.MeasureString(entries[i][1],newest?bodyFont:olderFont,inner);int h=(int)Math.Ceiling(size.Height);heights.Add(h);body+=newest?h+16:h+42;letters+=entries[i][1].Length;}
    int extra=kind=="photo"?PhotoBlock():kind=="map"?Visual+16:kind=="spray"?250:0;
    logicalWidth=width;logicalHeight=2*Edge+Header+body+extra+24;FitSize(Screen.FromRectangle(anchor).WorkingArea);
    return letters;
  }
  /* Rahmen mit abgeschrägten Ecken und Spitze zur Figur, wie die TecMon-Karten. */
  System.Drawing.Drawing2D.GraphicsPath Outline(){return Outline(0);}
  System.Drawing.Drawing2D.GraphicsPath Outline(int grow){
    var f=Frame();float l=f.Left-grow,t=f.Top-grow,r=f.Right-1+grow,b=f.Bottom-1+grow,c=Cut+grow*0.42f,tip=Tail-2+grow,half=12+grow;var p=new List<PointF>();
    bool right=!tailNone&&!tailLeft,left=!tailNone&&tailLeft;
    if(bubbleStyle=="flat")c=0;
    if(bubbleStyle=="round"||bubbleStyle=="comic"){
      var rounded=new System.Drawing.Drawing2D.GraphicsPath();float arc=bubbleStyle=="comic"?20:28;
      // A single continuous contour: the runner must follow the tail, never cross the bubble.
      rounded.AddArc(l,t,arc,arc,180,90);rounded.AddArc(r-arc,t,arc,arc,270,90);
      if(right){rounded.AddLine(r,t+arc/2,r,tailY-half);rounded.AddLine(r,tailY-half,r+tip,tailY);rounded.AddLine(r+tip,tailY,r,tailY+half);}
      rounded.AddArc(r-arc,b-arc,arc,arc,0,90);rounded.AddArc(l,b-arc,arc,arc,90,90);
      if(left){rounded.AddLine(l,b-arc/2,l,tailY+half);rounded.AddLine(l,tailY+half,l-tip,tailY);rounded.AddLine(l-tip,tailY,l,tailY-half);}
      rounded.CloseFigure();return rounded;
    }
    if(bubbleStyle=="pixel"){
      /* Drei Stufen je Ecke wie ein Retro-Fenster. */
      float s=6+grow*0.3f;
      p.Add(new PointF(l+3*s,t));p.Add(new PointF(r-3*s,t));p.Add(new PointF(r-3*s,t+s));p.Add(new PointF(r-2*s,t+s));p.Add(new PointF(r-2*s,t+2*s));p.Add(new PointF(r-s,t+2*s));p.Add(new PointF(r-s,t+3*s));p.Add(new PointF(r,t+3*s));
      if(right){p.Add(new PointF(r,tailY-half));p.Add(new PointF(r+tip,tailY));p.Add(new PointF(r,tailY+half));}
      p.Add(new PointF(r,b-3*s));p.Add(new PointF(r-s,b-3*s));p.Add(new PointF(r-s,b-2*s));p.Add(new PointF(r-2*s,b-2*s));p.Add(new PointF(r-2*s,b-s));p.Add(new PointF(r-3*s,b-s));p.Add(new PointF(r-3*s,b));
      p.Add(new PointF(l+3*s,b));p.Add(new PointF(l+3*s,b-s));p.Add(new PointF(l+2*s,b-s));p.Add(new PointF(l+2*s,b-2*s));p.Add(new PointF(l+s,b-2*s));p.Add(new PointF(l+s,b-3*s));p.Add(new PointF(l,b-3*s));
      if(left){p.Add(new PointF(l,tailY+half));p.Add(new PointF(l-tip,tailY));p.Add(new PointF(l,tailY-half));}
      p.Add(new PointF(l,t+3*s));p.Add(new PointF(l+s,t+3*s));p.Add(new PointF(l+s,t+2*s));p.Add(new PointF(l+2*s,t+2*s));p.Add(new PointF(l+2*s,t+s));p.Add(new PointF(l+3*s,t+s));
      var stepped=new System.Drawing.Drawing2D.GraphicsPath();stepped.AddPolygon(p.ToArray());return stepped;
    }
    /* HUD: nur oben links und unten rechts stark abgeschrägt, wie ein Visier. */
    float tl=c,tr=c,br=c,bl=c;if(bubbleStyle=="hud"){tl=br=c*1.6f;tr=bl=0;}
    p.Add(new PointF(l+tl,t));p.Add(new PointF(r-tr,t));p.Add(new PointF(r,t+tr));
    if(right){p.Add(new PointF(r,tailY-half));p.Add(new PointF(r+tip,tailY));p.Add(new PointF(r,tailY+half));}
    p.Add(new PointF(r,b-br));p.Add(new PointF(r-br,b));p.Add(new PointF(l+bl,b));p.Add(new PointF(l,b-bl));
    if(left){p.Add(new PointF(l,tailY+half));p.Add(new PointF(l-tip,tailY));p.Add(new PointF(l,tailY-half));}
    p.Add(new PointF(l,t+tl));
    var path=new System.Drawing.Drawing2D.GraphicsPath();path.AddPolygon(p.ToArray());return path;
  }
  static PointF Along(PointF[] pts,float[] at,float d){
    for(int i=1;i<pts.Length;i++)if(at[i]>=d){float seg=at[i]-at[i-1];float k=seg>0?(d-at[i-1])/seg:0;return new PointF(pts[i-1].X+(pts[i].X-pts[i-1].X)*k,pts[i-1].Y+(pts[i].Y-pts[i-1].Y)*k);}
    return pts[pts.Length-1];
  }
  /* Ein lila Lichtstreifen mit Schweif läuft am goldenen Rahmen entlang. */
  void DrawRunner(Graphics g,System.Drawing.Drawing2D.GraphicsPath outline){if(Glows())Runner(g,outline,phase,bubbleAccent);}
  public static void Runner(Graphics g,System.Drawing.Drawing2D.GraphicsPath outline,float phase){
    Runner(g,outline,phase,Violet);
  }
  static void Runner(Graphics g,System.Drawing.Drawing2D.GraphicsPath outline,float phase,Color accent){
    PointF[] raw;using(var contour=(System.Drawing.Drawing2D.GraphicsPath)outline.Clone()){contour.Flatten(null,0.5f);raw=contour.PathPoints;}if(raw.Length<2)return;var pts=new PointF[raw.Length+1];Array.Copy(raw,pts,raw.Length);pts[raw.Length]=raw[0];
    var at=new float[pts.Length];for(int i=1;i<pts.Length;i++){float dx=pts[i].X-pts[i-1].X,dy=pts[i].Y-pts[i-1].Y;at[i]=at[i-1]+(float)Math.Sqrt(dx*dx+dy*dy);}
    float total=at[at.Length-1];if(total<=0)return;float head=phase*total,length=Math.Min(260f,total*0.3f);const int steps=60;
    for(int k=steps;k>=1;k--){
      float d1=head-length*(k-1)/steps,d0=head-length*k/steps;var a=Along(pts,at,(d0%total+total)%total);var bpt=Along(pts,at,(d1%total+total)%total);
      if(Math.Abs(((d1%total+total)%total)-((d0%total+total)%total))>length)continue;
      float fade=1f-(float)(k-1)/steps;
      using(var wide=new Pen(Color.FromArgb((int)(55*fade),accent),9f){StartCap=System.Drawing.Drawing2D.LineCap.Round,EndCap=System.Drawing.Drawing2D.LineCap.Round})g.DrawLine(wide,a,bpt);
      using(var core=new Pen(Color.FromArgb((int)(255*fade),accent),3f){StartCap=System.Drawing.Drawing2D.LineCap.Round,EndCap=System.Drawing.Drawing2D.LineCap.Round})g.DrawLine(core,a,bpt);
    }
  }
  static PointF[] Diamond(float cx,float cy,float r){return new[]{new PointF(cx,cy-r),new PointF(cx+r,cy),new PointF(cx,cy+r),new PointF(cx-r,cy)};}
  static float Num(object value){return Convert.ToSingle(value,System.Globalization.CultureInfo.InvariantCulture);}
  static System.Collections.IList Items(Dictionary<string,object> data,string key){object value;return data!=null&&data.TryGetValue(key,out value)?value as System.Collections.IList:null;}
  void Label(Graphics g,string text,float x,float y,Color color){var size=g.MeasureString(text,smallFont);var box=new RectangleF(x-size.Width/2,y-size.Height/2,size.Width,size.Height);using(var back=new SolidBrush(Color.FromArgb(200,4,20,32)))g.FillRectangle(back,box);using(var brush=new SolidBrush(color))g.DrawString(text,smallFont,brush,box.X,box.Y);}
  /* Einschlagmuster: Schuss 1 unten, danach nach oben; die Maus muss entgegengesetzt ziehen. */
  void DrawSpray(Graphics g,Rectangle box){
    var points=Items(visual,"points");if(points==null||points.Count<2)return;
    float minX=0,maxX=0,minY=0;var list=new List<PointF>();
    foreach(var raw in points){var pair=raw as System.Collections.IList;if(pair==null||pair.Count<2)continue;var p=new PointF(Num(pair[0]),Num(pair[1]));list.Add(p);minX=Math.Min(minX,p.X);maxX=Math.Max(maxX,p.X);minY=Math.Min(minY,p.Y);}
    float scale=Math.Min((box.Height-40)/Math.Max(1f,-minY),(box.Width-40)/Math.Max(1f,maxX-minX));
    float originX=box.Left+box.Width/2f-(minX+maxX)/2f*scale,originY=box.Bottom-22;
    using(var grid=new Pen(Color.FromArgb(40,103,232,249))){g.DrawLine(grid,box.Left+box.Width/2f,box.Top,box.Left+box.Width/2f,box.Bottom);}
    var screen=list.Select(p=>new PointF(originX+p.X*scale,originY+p.Y*scale)).ToArray();
    using(var line=new Pen(Color.FromArgb(90,103,232,249),1.2f))g.DrawLines(line,screen);
    for(int i=0;i<screen.Length;i++){float t=screen.Length>1?(float)i/(screen.Length-1):0;var color=Color.FromArgb(255,(int)(232+(248-232)*t),(int)(197-(197-113)*t),(int)(115-(115-113)*t));using(var dot=new SolidBrush(color))g.FillEllipse(dot,screen[i].X-3.5f,screen[i].Y-3.5f,7,7);if(i==0||(i+1)%10==0)Label(g,Convert.ToString(i+1),screen[i].X+14,screen[i].Y,Color.White);}
    using(var brush=new SolidBrush(Color.FromArgb(210,bubbleText)))g.DrawString(UiText.T("Einschläge ohne Ausgleich · Maus entgegengesetzt ziehen"),smallFont,brush,box.Left,box.Bottom-12);
  }
  void DrawMap(Graphics g,Rectangle box){
    if(radar==null)return;g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;g.DrawImage(radar,box);
    using(var pen=new Pen(Color.FromArgb(120,103,232,249)))g.DrawRectangle(pen,box);
    /* Eigene Tode aus den TecMon-Matches als rote Punkte. */
    var marks=Items(visual,"marks");
    if(marks!=null)using(var red=new SolidBrush(Color.FromArgb(150,248,113,113)))foreach(var raw in marks){var mark=raw as Dictionary<string,object>;if(mark==null)continue;g.FillEllipse(red,box.Left+Num(mark["x"])*box.Width-3,box.Top+Num(mark["y"])*box.Height-3,6,6);}
    /* Pro-Lineups: weißer Strich vom Abwurf (Punkt) zur Landestelle (goldener Ring), Nummer wie im Text. */
    var lines=Items(visual,"lines");
    if(lines!=null)using(var white=new Pen(Color.FromArgb(230,255,255,255),2f))using(var dot=new SolidBrush(Color.White))using(var ring=new Pen(TecMon.Gold,2.4f))foreach(var raw in lines){var line=raw as Dictionary<string,object>;if(line==null)continue;
      float x1=box.Left+Num(line["x1"])*box.Width,y1=box.Top+Num(line["y1"])*box.Height,x2=box.Left+Num(line["x2"])*box.Width,y2=box.Top+Num(line["y2"])*box.Height;
      g.DrawLine(white,x1,y1,x2,y2);g.FillEllipse(dot,x1-3.5f,y1-3.5f,7,7);g.DrawEllipse(ring,x2-7,y2-7,14,14);
      object n;if(line.TryGetValue("n",out n))Label(g,Convert.ToString(n),x1,y1-13,Color.White);
    }
    var spots=Items(visual,"spots");if(spots==null)return;
    foreach(var raw in spots){var spot=raw as Dictionary<string,object>;if(spot==null)continue;
      float x=box.Left+Num(spot["x"])*box.Width,y=box.Top+Num(spot["y"])*box.Height;string kind=Convert.ToString(spot["kind"]),label=Convert.ToString(spot["label"]);bool hot=spot.ContainsKey("hot")&&Convert.ToBoolean(spot["hot"]);
      if(kind=="site"){using(var fill=new SolidBrush(Color.FromArgb(220,Orange)))g.FillEllipse(fill,x-11,y-11,22,22);var size=g.MeasureString(label,titleFont);g.DrawString(label,titleFont,Brushes.Black,x-size.Width/2,y-size.Height/2);continue;}
      if(kind=="spawn"){Label(g,label+"-Spawn",x,y,Green);continue;}
      using(var dot=new SolidBrush(hot?TecMon.Gold:Cyan))g.FillEllipse(dot,x-4,y-4,8,8);Label(g,label,x,y-12,hot?TecMon.Gold:Color.FromArgb(207,250,254));
    }
  }
  /* Ganze Sprechblase in ein 32-Bit-Bild mit Alphakanal zeichnen und so ans Fenster geben. */
  void Push(){if(!IsHandleCreated||!Visible||ClientSize.Width<10)return;using(var bitmap=new Bitmap(ClientSize.Width,ClientSize.Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);Draw(g);}Layered.Push(this,bitmap,Location);}}
  public Bitmap Preview(string heading,string text){entries.Clear();heights.Clear();entries.Add(new string[]{heading,text});logicalWidth=360+2*Pad+2*Edge+Tail;logicalHeight=2*Edge+Header+120;FitSize(Screen.PrimaryScreen.WorkingArea);heights.Add(80);var bitmap=new Bitmap(ClientSize.Width,ClientSize.Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb);using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);Draw(g);}return bitmap;}
  void Draw(Graphics g){
    g.ScaleTransform(displayScale,displayScale);
    g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
    var frame=Frame();bool pixel=bubbleStyle=="pixel";
    if(pixel)g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.None;
    using(var path=Outline()){
      /* Weicher Schein außen in der Akzentfarbe, Fläche innen (Deckkraft wählbar), Rahmen. */
      if(Glows()){
        using(var glow=new Pen(Color.FromArgb(28,bubbleAccent),Edge*2-2))g.DrawPath(glow,path);
        using(var glow=new Pen(Color.FromArgb(45,bubbleAccent),10))g.DrawPath(glow,path);
        using(var glow=new Pen(Color.FromArgb(80,bubbleAccent),4))g.DrawPath(glow,path);
      }
      /* Comic und Pixel: harter, versetzter Schatten statt Schein. */
      if(bubbleStyle=="comic"||pixel){using(var shadow=(System.Drawing.Drawing2D.GraphicsPath)path.Clone()){using(var move=new System.Drawing.Drawing2D.Matrix()){move.Translate(5,5);shadow.Transform(move);}using(var dark=new SolidBrush(Color.FromArgb(Math.Min(200,bubbleAlpha),0,0,0)))g.FillPath(dark,shadow);}}
      float shade=bubbleBackground.GetBrightness()>0.5f?0.9f:0.5f;if(bubbleStyle=="comic"||bubbleStyle=="flat"||pixel)shade=1f;
      using(var fill=new System.Drawing.Drawing2D.LinearGradientBrush(frame,Color.FromArgb(bubbleAlpha,bubbleBackground),Color.FromArgb(bubbleAlpha,(int)(bubbleBackground.R*shade),(int)(bubbleBackground.G*shade),(int)(bubbleBackground.B*shade)),70))g.FillPath(fill,path);
      if(bubbleStyle=="hud"){
        /* Feine Scanlines und Eckklammern; nur innerhalb des Rahmens. */
        var clip=g.Clip;g.SetClip(path,System.Drawing.Drawing2D.CombineMode.Intersect);
        using(var scan=new Pen(Color.FromArgb(18,bubbleAccent)))for(int line=frame.Top;line<frame.Bottom;line+=4)g.DrawLine(scan,frame.Left,line,frame.Right,line);
        g.Clip=clip;clip.Dispose();
        using(var bracket=new Pen(bubbleAccent,3f)){int k=18;g.DrawLines(bracket,new[]{new Point(frame.Right-6-k,frame.Top+6),new Point(frame.Right-6,frame.Top+6),new Point(frame.Right-6,frame.Top+6+k)});g.DrawLines(bracket,new[]{new Point(frame.Left+6,frame.Bottom-6-k),new Point(frame.Left+6,frame.Bottom-6),new Point(frame.Left+6+k,frame.Bottom-6)});}
      }
      float border=bubbleStyle=="comic"?3.4f:pixel?3f:1.8f;
      using(var pen=new Pen(bubbleStyle=="comic"?Color.FromArgb(20,16,24):bubbleAccent,border){LineJoin=System.Drawing.Drawing2D.LineJoin.Round})g.DrawPath(pen,path);
      if(bubbleStyle=="comic")using(var inner=new Pen(bubbleAccent,1.4f))using(var smaller=Outline(-4))g.DrawPath(inner,smaller);
      DrawRunner(g,path);
    }
    if(pixel)g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    int x=ContentLeft(),w=ContentWidth(),y=frame.Top+14;bool mono=bubbleStyle=="hud"||pixel;
    using(var gold=new SolidBrush(bubbleAccent)){g.DrawString(mono?"TECMON":"TecMon",mono?monoBrand:brandFont,gold,x-3,y);g.DrawString("×",closeFont,gold,frame.Right-Pad-14,y-2);}
    var newestTitle=photoEntry!=null?photoEntry[0]:entries.Count>0?entries[entries.Count-1][0]:"Rundentipp";
    /* Statuspunkte im TecMon-Stil als Raute (früher Kreis). */
    using(var dot=new SolidBrush(Dot(newestTitle)))g.FillPolygon(dot,Diamond(x+5.5f,y+45.5f,6));
    using(var gray=new SolidBrush(bubbleText))g.DrawString(newestTitle,statusFont,gray,x+16,y+35);
    using(var line=new Pen(Color.FromArgb(90,bubbleAccent)))g.DrawLine(line,x,frame.Top+Header-14,x+w,frame.Top+Header-14);
    y=frame.Top+Header;
    if(photoEntry!=null)y=DrawPhoto(g,x,y);
    using(var center=new StringFormat{Alignment=StringAlignment.Center})
    for(int n=0;n<heights.Count;n++){var entry=entries[entries.Count-1-n];if(entry==photoEntry)continue;
      if(n==0&&photoEntry==null){using(var text=new SolidBrush(bubbleText))g.DrawString(entry[1],bodyFont,text,new RectangleF(x,y,w,heights[n]+4),heights[n]<30?center:StringFormat.GenericDefault);y+=heights[n]+16;continue;}
      using(var line=new Pen(Color.FromArgb(60,bubbleAccent)))g.DrawLine(line,x+w/4,y,x+w*3/4,y);
      using(var dot=new SolidBrush(Color.FromArgb(170,Dot(entry[0]))))g.FillPolygon(dot,Diamond(x+4,y+17,4.5f));
      using(var label=new SolidBrush(Color.FromArgb(220,bubbleAccent)))g.DrawString(entry[0].ToUpperInvariant(),smallFont,label,x+13,y+9);
      using(var text=new SolidBrush(Color.FromArgb(190,bubbleText)))g.DrawString(entry[1],olderFont,text,new RectangleF(x,y+28,w,heights[n]+4));
      y+=heights[n]+42;}
    var kind=Kind(visual);var box=new Rectangle(x,y,w,frame.Bottom-y-20);
    if(kind=="spray")DrawSpray(g,box);else if(kind=="map")DrawMap(g,new Rectangle(x,y,Visual,Visual));
  }
  protected override void Dispose(bool disposing){if(disposing){if(Mirror!=null)Mirror.Dispose();hide.Dispose();runner.Dispose();monoBrand.Dispose();titleFont.Dispose();bodyFont.Dispose();olderFont.Dispose();smallFont.Dispose();brandFont.Dispose();statusFont.Dispose();closeFont.Dispose();photoTitle.Dispose();DropPhoto();if(radar!=null)radar.Dispose();}base.Dispose(disposing);}
}

/* Optionales Overlay-Feld (Nutzerwunsch 04.12.2026): zeigt die letzten Meldungen der Sprechblase, Live-Werte und laufende
   Auswertungen an einer festen, selbst gewählten Stelle. Eigenes Fenster, nie aktiviert, per Maus verschiebbar
   (Position infoPanelPos in desktop.json). Liest keine Spieldaten selbst; die Figur reicht nur fertige Texte durch. */
class InfoOverlay : Form {
  public Action<Point> Moved;public Point? Anchor;public int Lines=4;float scale=1;
  Color back=Color.FromArgb(27,22,38),accent=TecMon.Gold,ink=Color.FromArgb(243,241,247);int alpha=225;
  readonly List<string[]> notes=new List<string[]>();readonly List<DateTime> times=new List<DateTime>();string[] live;
  /* Laufende Arbeiten: Titel, Text, Prozent (-1 = unbestimmt), Fehler. */
  public struct Activity {public string Title,Text;public int Percent;public bool Error,Done;}
  List<Activity> activities=new List<Activity>();
  readonly Font head=new Font("Segoe UI",10,FontStyle.Bold),label=new Font("Segoe UI",8,FontStyle.Bold),body=new Font("Segoe UI",9.5f),small=new Font("Segoe UI",8);
  bool dragging;Point grab;string drawn="";
  const int Width0=340,Pad=14,Cut=12;
  protected override bool ShowWithoutActivation {get{return true;}}
  /* WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_LAYERED */
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80|0x8|0x80000;return p;}}
  public InfoOverlay(){Text="TecMon Infos";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;TopMost=true;Cursor=Cursors.SizeAll;AccessibleName="TecMon Overlay-Feld";Size=new Size(Width0,80);}
  static Color Hex(Dictionary<string,object> d,string key,Color fallback){object v;if(d==null||!d.TryGetValue(key,out v))return fallback;try{return ColorTranslator.FromHtml("#"+Convert.ToString(v));}catch{return fallback;}}
  public void SetLook(Dictionary<string,object> d){
    if(d==null)return;object v;back=Hex(d,"bubbleBackground",back);accent=Hex(d,"bubbleAccent",accent);ink=Hex(d,"bubbleText",ink);
    try{scale=d.TryGetValue("bubbleSize",out v)?Math.Max(75,Math.Min(175,Convert.ToInt32(v)))/100f:1;}catch{scale=1;}
    try{int o=d.TryGetValue("bubbleOpacity",out v)?Convert.ToInt32(v):100;alpha=(int)Math.Round(Math.Max(40,Math.Min(100,o))*2.25);}catch{alpha=225;}
    drawn="";
  }
  /* Neue Meldung oben; Live-Werte haben einen eigenen, ersetzbaren Platz. */
  public void Note(string heading,string text,bool isLive){
    if(isLive){live=new[]{heading??"",text??""};drawn="";return;}
    if(notes.Count>0&&notes[0][0]==heading&&notes[0][1]==text){times[0]=DateTime.Now;return;}
    notes.Insert(0,new[]{heading??"TecMon",text??""});times.Insert(0,DateTime.Now);while(notes.Count>8){notes.RemoveAt(8);times.RemoveAt(8);}drawn="";
  }
  public void ClearLive(){if(live!=null){live=null;drawn="";}}
  public void SetActivities(List<Activity> list){activities=list??new List<Activity>();}
  public string[] NoteAt(int i){return i<notes.Count?notes[i]:null;}
  public int NoteCount{get{return notes.Count;}}
  static string Ago(DateTime t){var d=DateTime.Now-t;if(d.TotalSeconds<60)return UiText.T("jetzt");if(d.TotalMinutes<60)return UiText.F("vor {0} min",(int)d.TotalMinutes);return t.ToString("HH:mm");}
  public static Point DefaultSpot(Size size){var area=Screen.PrimaryScreen.WorkingArea;return new Point(area.Right-size.Width-16,area.Top+16);}
  /* Sichtbar nur, wenn eingeschaltet und gerade erlaubt (nicht während einer laufenden Runde oder im Malstudio). */
  public void Apply(bool show){if(!show){if(Visible)Hide();return;}if(!Visible){drawn="";Show();}Render(false);}
  public void Render(bool force){
    if(!Visible||dragging)return;
    var sig=new StringBuilder();sig.Append(Lines).Append('|').Append(scale).Append('|').Append(alpha);if(live!=null)sig.Append(live[0]).Append(live[1]);
    foreach(var a in activities)sig.Append(a.Title).Append(a.Text).Append(a.Percent).Append(a.Error);
    for(int i=0;i<Math.Min(Lines,notes.Count);i++)sig.Append(notes[i][1]).Append(Ago(times[i]));
    if(!force&&sig.ToString()==drawn)return;drawn=sig.ToString();
    /* Höhe auf den Arbeitsbereich begrenzen: bei 175 % und vielen Zeilen kleiner zeichnen statt unten abzuschneiden. */
    var screenArea=Screen.FromPoint(Anchor.HasValue?Anchor.Value:Screen.PrimaryScreen.WorkingArea.Location).WorkingArea;
    using(var bitmap=Draw(screenArea.Height-8)){
      var size=bitmap.Size;var at=Anchor.HasValue?Anchor.Value:DefaultSpot(size);var area=Screen.FromPoint(at).WorkingArea;at=DesktopPet.Fit(at,area,size);
      Size=size;Location=at;Layered.Push(this,bitmap,at);
    }
  }
  public Bitmap Draw(){return Draw(0);}
  /* maxHeight > 0: passt der Inhalt nicht, sinkt nur der Zeichenmaßstab (nie unter 50 %); passt er, bleibt die gewählte Größe. */
  public Bitmap Draw(int maxHeight){
    float scale=this.scale;int inner=Width0-2*Pad;var rows=new List<object[]>();
    using(var probe=new Bitmap(1,1))using(var g=Graphics.FromImage(probe)){
      Func<string,Font,int> height=(t,f)=>Math.Min((int)Math.Ceiling(g.MeasureString(t,f,inner).Height),f==body?40:28);
      foreach(var a in activities)rows.Add(new object[]{"a",a,height(a.Text,body)});
      if(live!=null)rows.Add(new object[]{"l",live,height(live[1],body)});
      for(int i=0;i<Math.Min(Lines,notes.Count);i++)rows.Add(new object[]{"n",i,height(notes[i][1],body)});
    }
    Func<object[],int> rowHeight=r=>20+(int)r[2]+((string)r[0]=="a"&&((Activity)r[1]).Percent>=0?10:0)+8;
    int total=40;foreach(var r in rows)total+=rowHeight(r);if(rows.Count==0)total+=26;total+=8;
    if(maxHeight>0&&total*scale>maxHeight)scale=Math.Max(0.5f,Math.Min(scale,maxHeight/(float)total));
    /* Reicht auch 50 % nicht, fallen die ältesten Zeilen weg (Meldungen, dann Live, dann Arbeiten); eine Zeile nennt die Zahl. */
    int hidden=0;
    while(maxHeight>0&&rows.Count>1&&Math.Ceiling(total*scale)>maxHeight){total-=rowHeight(rows[rows.Count-1]);rows.RemoveAt(rows.Count-1);if(hidden==0)total+=22;hidden++;}
    int w=(int)Math.Round(Width0*scale);
    var bitmap=new Bitmap(w,(int)Math.Ceiling(total*scale),System.Drawing.Imaging.PixelFormat.Format32bppArgb);
    using(var g=Graphics.FromImage(bitmap)){
      g.Clear(Color.Transparent);g.ScaleTransform(scale,scale);g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
      int W=Width0-1,H=total-1;var shape=new[]{new Point(Cut,0),new Point(W,0),new Point(W,H-Cut),new Point(W-Cut,H),new Point(0,H),new Point(0,Cut)};
      using(var fill=new SolidBrush(Color.FromArgb(alpha,back)))g.FillPolygon(fill,shape);
      using(var edge=new Pen(Color.FromArgb(200,167,139,250),1.4f))g.DrawPolygon(edge,shape);
      /* Gold an den zwei Hauptecken wie bei großen TecMon-Karten. */
      using(var gold=new Pen(accent,2.4f)){g.DrawLines(gold,new[]{new Point(0,Cut+16),new Point(0,Cut),new Point(Cut,0),new Point(Cut+16,0)});g.DrawLines(gold,new[]{new Point(W,H-Cut-16),new Point(W,H-Cut),new Point(W-Cut,H),new Point(W-Cut-16,H)});}
      using(var a=new SolidBrush(accent))g.DrawString("TECMON · INFOS",head,a,Pad,10);
      int y=36;
      if(rows.Count==0)using(var m=new SolidBrush(Color.FromArgb(170,ink)))g.DrawString(UiText.T("Noch keine Meldungen. Tipps, Live-Werte und Auswertungen erscheinen hier."),small,m,new RectangleF(Pad,y,inner,30));
      foreach(var r in rows){
        string kind=(string)r[0],title,text;int h=(int)r[2];Color dot=accent;int percent=-1;string when="";
        if(kind=="a"){var a=(Activity)r[1];title=a.Title;text=a.Text;percent=a.Percent;dot=a.Error?Color.FromArgb(251,113,133):Color.FromArgb(74,222,128);}
        else if(kind=="l"){var l=(string[])r[1];title=l[0]+" · live";text=l[1];dot=Color.FromArgb(251,146,60);}
        else{int i=(int)r[1];title=notes[i][0];text=notes[i][1];when=Ago(times[i]);}
        /* Statuspunkte als Raute. */
        using(var d=new SolidBrush(dot))g.FillPolygon(d,new[]{new PointF(Pad+4,y+3),new PointF(Pad+8,y+7),new PointF(Pad+4,y+11),new PointF(Pad,y+7)});
        using(var lb=new SolidBrush(Color.FromArgb(230,accent)))g.DrawString((title??"").ToUpperInvariant(),label,lb,Pad+14,y);
        if(when!="")using(var m=new SolidBrush(Color.FromArgb(140,ink)))g.DrawString(when,small,m,Width0-Pad-g.MeasureString(when,small).Width,y);
        using(var t=new SolidBrush(ink)){var fmt=new StringFormat{Trimming=StringTrimming.EllipsisWord};g.DrawString(text??"",body,t,new RectangleF(Pad,y+17,inner,h),fmt);fmt.Dispose();}
        y+=20+h;
        if(percent>=0){var bar=new Rectangle(Pad,y+2,inner,5);using(var bg=new SolidBrush(Color.FromArgb(60,ink)))g.FillRectangle(bg,bar);using(var fg=new SolidBrush(accent))g.FillRectangle(fg,new Rectangle(bar.X,bar.Y,(int)(bar.Width*Math.Min(100,percent)/100f),bar.Height));y+=10;}
        y+=8;
      }
      if(hidden>0)using(var m=new SolidBrush(Color.FromArgb(170,ink)))g.DrawString(UiText.F(hidden==1?"+{0} weitere Zeile (Arbeitsbereich zu klein)":"+{0} weitere Zeilen (Arbeitsbereich zu klein)",hidden),small,m,Pad,y);
    }
    return bitmap;
  }
  protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);if(e.Button!=MouseButtons.Left)return;dragging=true;grab=new Point(Cursor.Position.X-Left,Cursor.Position.Y-Top);Capture=true;}
  protected override void OnMouseMove(MouseEventArgs e){base.OnMouseMove(e);if(!dragging)return;var area=Screen.FromPoint(Cursor.Position).WorkingArea;var at=DesktopPet.Fit(new Point(Cursor.Position.X-grab.X,Cursor.Position.Y-grab.Y),area,Size);Location=at;}
  protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);if(!dragging)return;dragging=false;Capture=false;Anchor=Location;if(Moved!=null)Moved(Location);drawn="";Render(true);}
  protected override void OnMouseCaptureChanged(EventArgs e){base.OnMouseCaptureChanged(e);if(dragging&&!Capture){dragging=false;Anchor=Location;if(Moved!=null)Moved(Location);drawn="";Render(true);}}
  protected override void Dispose(bool disposing){if(disposing){head.Dispose();label.Dispose();body.Dispose();small.Dispose();}base.Dispose(disposing);}
}

/* Reine Geometrie: Randflug und freie Sprechblasen ohne Spielzugriff. */
static class DesktopMotion {
  public static PointF MouseLook(Point cursor,Rectangle figure){return new PointF((float)Math.Max(-38,Math.Min(38,(cursor.X-(figure.Left+figure.Width/2))*0.045)),(float)Math.Max(-16,Math.Min(16,(cursor.Y-(figure.Top+figure.Height/2))*0.025)));}
  public static Rectangle Route(Rectangle area,Size size){return new Rectangle(area.Left+8,area.Top+8,Math.Max(0,area.Width-size.Width-16),Math.Max(0,area.Height-size.Height-16));}
  public static Point Edge(Point current,Rectangle route){
    int x=Math.Max(route.Left,Math.Min(route.Right,current.X)),y=Math.Max(route.Top,Math.Min(route.Bottom,current.Y));
    int[] d={Math.Abs(y-route.Top),Math.Abs(x-route.Right),Math.Abs(y-route.Bottom),Math.Abs(x-route.Left)};int edge=0;for(int i=1;i<4;i++)if(d[i]<d[edge])edge=i;
    return edge==0?new Point(x,route.Top):edge==1?new Point(route.Right,y):edge==2?new Point(x,route.Bottom):new Point(route.Left,y);
  }
  public static double Distance(Point point,Rectangle r){var p=Edge(point,r);if(p.Y==r.Top)return p.X-r.Left;if(p.X==r.Right)return r.Width+p.Y-r.Top;if(p.Y==r.Bottom)return r.Width+r.Height+r.Right-p.X;return 2*r.Width+r.Height+r.Bottom-p.Y;}
  public static Point Along(double distance,Rectangle r){
    double length=2.0*(r.Width+r.Height);if(length<=0)return r.Location;double d=(distance%length+length)%length;
    if(d<=r.Width)return new Point(r.Left+(int)Math.Round(d),r.Top);d-=r.Width;
    if(d<=r.Height)return new Point(r.Right,r.Top+(int)Math.Round(d));d-=r.Height;
    if(d<=r.Width)return new Point(r.Right-(int)Math.Round(d),r.Bottom);d-=r.Width;return new Point(r.Left,r.Bottom-(int)Math.Round(d));
  }
  public static Point BubbleSpot(Rectangle anchor,Rectangle area,Size size,Rectangle[] avoid){
    /* Neben, über und unter der Figur, jeweils oben und unten bündig; so findet sich auch in Bildschirmecken ein Platz. */
    var candidates=new List<Point>{new Point(anchor.Left-size.Width-8,anchor.Top),new Point(anchor.Right+8,anchor.Top),new Point(anchor.Left-size.Width-8,anchor.Bottom-size.Height),new Point(anchor.Right+8,anchor.Bottom-size.Height),new Point(anchor.Left,anchor.Top-size.Height-8),new Point(anchor.Right-size.Width,anchor.Top-size.Height-8),new Point(anchor.Left,anchor.Bottom+8),new Point(anchor.Right-size.Width,anchor.Bottom+8)};
    if(avoid!=null)foreach(var r in avoid){candidates.Add(new Point(r.Left-size.Width-10,r.Top));candidates.Add(new Point(r.Right+10,r.Top));candidates.Add(new Point(r.Left,r.Top-size.Height-10));candidates.Add(new Point(r.Left,r.Bottom+10));}
    Point best=DesktopPet.Fit(candidates[0],area,size);long score=long.MaxValue;
    foreach(var candidate in candidates){
      var p=DesktopPet.Fit(candidate,area,size);var bounds=new Rectangle(p,size);long overlap=0;if(avoid!=null)foreach(var r in avoid){var hit=Rectangle.Intersect(bounds,r);overlap+=(long)hit.Width*hit.Height;}
      /* Die Figur selbst zählt auch: früher landete die Blase am Bildschirmrand auf (und hinter) TecMon. */
      var self=Rectangle.Intersect(bounds,anchor);long covered=(long)self.Width*self.Height;
      long cost=overlap*1000000+covered*1000+Math.Abs((long)p.X-anchor.Left)+Math.Abs((long)p.Y-anchor.Top);if(cost<score){score=cost;best=p;}}
    return best;
  }
}

class DesktopPet : Form {
  [System.Runtime.InteropServices.DllImport("user32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string title);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool PostMessage(IntPtr window,int message,IntPtr w,IntPtr l);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr window,out int process);
  /* Liegt gerade CS2 vorn? Dann bleibt die Figur dahinter; auf dem Desktop oder in anderen Programmen bleibt sie sichtbar. */
  static bool GameInFront(){try{int id;GetWindowThreadProcessId(GetForegroundWindow(),out id);if(id==0)return false;return ProcName.Of(id).Equals("cs2",StringComparison.OrdinalIgnoreCase);}catch(Exception){return false;}}
  bool OnTop(){return foreground&&!(busy&&GameInFront());}
  /* Eigene Sprechblase am gewählten Ort; optional eine zusätzliche Kopie auf einem anderen CS2-Monitor. */
  string bubblePlacement="both",menuKey="none",menuModifier="none";
  Rectangle GameBubbleAnchor(){var area=Screen.FromHandle(GetForegroundWindow()).WorkingArea;return new Rectangle(area.Right-180,area.Bottom-205,144,164);}
  double mirrorAnchorAt=-100;Rectangle? mirrorAnchor;
  Rectangle? ExtraBubbleAnchor(){if(bubblePlacement!="both"||!Visible)return null;double now=clock.Elapsed.TotalSeconds;if(now<mirrorAnchorAt)return mirrorAnchor;mirrorAnchorAt=now+0.25;mirrorAnchor=null;if(!GameInFront())return null;var area=Screen.FromHandle(GetForegroundWindow()).WorkingArea;if(Screen.FromRectangle(Bounds).WorkingArea==area)return null;mirrorAnchor=GameBubbleAnchor();return mirrorAnchor;}
  Rectangle TipAnchor(){
    if(bubblePlacement!="game"&&Visible)return Bounds;return LegacyTipAnchor();
  }
  Rectangle LegacyTipAnchor(){
    Screen screen=Screen.PrimaryScreen;
    if(GameInFront()){try{screen=Screen.FromHandle(GetForegroundWindow());}catch(Exception){}}
    else if(Visible)return Bounds;
    if(Visible&&Screen.FromRectangle(Bounds).DeviceName==screen.DeviceName)return Bounds;
    var area=screen.WorkingArea;return new Rectangle(area.Right-180,area.Bottom-205,144,164);
  }
  double anchorRefreshAt;Rectangle followingAnchor;
  Rectangle FollowTipAnchor(){if(bubblePlacement!="game"||!gameForeground)return TipAnchor();double now=clock.Elapsed.TotalSeconds;if(now>=anchorRefreshAt||followingAnchor.IsEmpty){anchorRefreshAt=now+0.25;followingAnchor=TipAnchor();}return followingAnchor;}
  double chatAnchorRefreshAt;Rectangle followingChatAnchor;
  Rectangle FollowChatAnchor(){if(!gameForeground)return Bounds;double now=clock.Elapsed.TotalSeconds;if(now>=chatAnchorRefreshAt||followingChatAnchor.IsEmpty){chatAnchorRefreshAt=now+0.25;followingChatAnchor=LegacyTipAnchor();}return followingChatAnchor;}
  readonly System.Windows.Forms.Timer animation=new System.Windows.Forms.Timer(),poll=new System.Windows.Forms.Timer();
  Bitmap sheet;DesktopPanel panel;NotifyIcon tray;Mutex singleton;EventWaitHandle openSignal;bool owns,dragging,moved,hover,wandering=true,animate=true,foreground=true,polling,busy;string motionMode="chill";bool gameEconomy=true,gameSession,gameForeground,safeGameMoment,docking;int gameProcess;double nextTrick=65,transformAt=-100,transformSpeakAt=-1;int transformStage,trickKind;double trickAt=-100;double flightDistance=-1;Rectangle flightRoute;Point dragStart,start;double phase,x,y,vx=-0.45,vy=-0.22;int failures;string token="";bool preview,openOnStart;
  protected override CreateParams CreateParams {get{var p=base.CreateParams;p.ExStyle|=0x80000|0x80;return p;}}
  public DesktopPet(bool previewOnly=false) {
    preview=previewOnly;Text="TecMon Companion · Desktop";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;ClientSize=new Size(144,164);StartPosition=FormStartPosition.Manual;AccessibleName="TecMon Desktop Companion";Cursor=Cursors.Hand;
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonBot"))if(stream!=null)using(var image=Image.FromStream(stream))sheet=new Bitmap(image);
    /* 3D-Figur: vorab aus der GLB gerenderte Bilder (36 Drehwinkel + LED-Gesichter). Fehlt die Ressource, bleibt die alte Figur. */
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonBot3D"))if(stream!=null)using(var image=Image.FromStream(stream))model=new Bitmap(image);
    /* Einzelbilder einmal vorab ausschneiden (vormultipliertes Alpha): pro Bild nur noch kleine Kopien statt Ausschnitten aus dem großen Bogen. */
    if(model!=null&&model.Width>=Cols*CellW&&model.Height>=((Faces+Cols-1)/Cols)*CellH){cells=new Bitmap[Faces];for(int i=0;i<Faces;i++){var cell=new Bitmap(CellW,CellH,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);using(var g=Graphics.FromImage(cell)){g.CompositingMode=System.Drawing.Drawing2D.CompositingMode.SourceCopy;g.DrawImage(model,new Rectangle(0,0,CellW,CellH),new Rectangle((i%Cols)*CellW,(i/Cols)*CellH,CellW,CellH),GraphicsUnit.Pixel);}cells[i]=cell;}}else if(model!=null){model.Dispose();model=null;}
    if(model!=null)ClientSize=new Size(214,160);
    var area=Screen.PrimaryScreen.WorkingArea;Location=new Point(area.Right-Width-35,area.Bottom-Height-40);x=Left;y=Top;
    if(!preview){
      var config=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(TecMon.Root,"installation.json")));
      openOnStart=config.ContainsKey("desktopOpenOnStart") && Convert.ToBoolean(config["desktopOpenOnStart"]);
      /* Gespeicherte Figur-Einstellungen sofort beim Start, nicht erst nach der ersten Abfrage: sonst fliegt die Figur kurz los. */
      try{if(config.ContainsKey("profileDir")){var saved=Path.Combine(Convert.ToString(config["profileDir"]),"desktop.json");if(File.Exists(saved))startSettings=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(saved));}}catch(Exception){}
      singleton=new Mutex(true,"Local\\TecMonDesktop-"+Convert.ToString(config["installationId"]),out owns);openSignal=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\TecMonDesktopOpen-"+Convert.ToString(config["installationId"]));
    }
    var menu=new ContextMenuStrip();
    statusItem=new ToolStripMenuItem("Status wird geprüft …"){Enabled=false};menu.Items.Add(statusItem);menu.Items.Add(new ToolStripSeparator());
    /* TecMon selbst: Interaktionen, Persönlichkeit und Spiele. */
    var buddy=new ToolStripMenuItem("TecMon");
    foreach(var pair in new[]{new[]{"Anstupsen","poke"},new[]{"Witz erzählen","joke"},new[]{"Kompliment","compliment"},new[]{"Trick zeigen","trick"},new[]{"Energie-Snack geben","feed"}}){string action=pair[1];buddy.DropDownItems.Add(pair[0],null,async(s,e)=>await PetAction(action));}
    var sleepItem=new ToolStripMenuItem("Schlafen schicken",null,async(s,e)=>await PetAction(petAsleep?"wake":"sleep"));buddy.DropDownItems.Add(sleepItem);
    buddy.DropDownItems.Add(new ToolStripSeparator());buddy.DropDownItems.Add("Werte anzeigen",null,(s,e)=>OpenPanel("tecmon",""));
    buddy.DropDownOpening+=(s,e)=>sleepItem.Text=petAsleep?"Aufwecken":"Schlafen schicken";menu.Items.Add(buddy);
    var games=new ToolStripMenuItem("Spiele mit TecMon");
    foreach(var pair in new[]{new[]{"Reaktionstest","reaction"},new[]{"Ziele treffen","aim"},new[]{"Muster merken","memory"},new[]{"Schere, Stein, Papier","rps"},new[]{"Zahl raten","guess"}}){string game=pair[1];games.DropDownItems.Add(pair[0],null,(s,e)=>OpenPanel("spiele",game));}
    menu.Items.Add(games);
    personality=new ToolStripMenuItem("Persönlichkeit");
    foreach(var pair in new[]{new[]{"Super nett","nett"},new[]{"Normal","normal"},new[]{"Nerdy","nerdy"},new[]{"HUAN-Modus (18+)","huan"}}){string mode=pair[1];var item=new ToolStripMenuItem(pair[0]){Tag=mode,Checked=mode=="normal"};item.Click+=async(s,e)=>{if(mode=="huan"&&!ConfirmHuan())return;await PetRequest("/api/pet/mode","{\"mode\":\""+mode+"\"}");};personality.DropDownItems.Add(item);}
    menu.Items.Add(personality);menu.Items.Add(new ToolStripSeparator());
    menu.Items.Add("Fadenkreuz-Overlay (alle Spiele)",null,(s,e)=>OpenPanel("fadenkreuz",""));
    menu.Items.Add("Einstellungen öffnen",null,(s,e)=>OpenPanel("figur",""));
    menu.Items.Add("Rundgang starten",null,(s,e)=>OpenPanel("tutorial",""));
    menu.Items.Add("TecMon öffnen",null,(s,e)=>DesktopPanel.OpenExternal("https://tecmon.online"));
    updateItem=new ToolStripMenuItem("Nach Updates suchen",null,async(s,e)=>await CheckUpdate(false));menu.Items.Add(updateItem);
    /* Games: spielbezogene Integrationen, zuerst CS2. Weitere Spiele sind geplant. */
    var gamesRoot=new ToolStripMenuItem("Games");var cs2=new ToolStripMenuItem("CS2");
    tipsItem=new ToolStripMenuItem("Rundentipps");tipsOn=new ToolStripMenuItem("Eingeschaltet",null,async(s,e)=>await ToggleTips());tipsItem.DropDownItems.Add(tipsOn);tipsItem.DropDownItems.Add(new ToolStripSeparator());cs2.DropDownItems.Add(tipsItem);
    cs2.DropDownItems.Add("Highlights aufnehmen",null,(s,e)=>OpenPanel("games",""));
    autoOn=new ToolStripMenuItem("Nach dem Match Highlight-Video anbieten",null,async(s,e)=>await ToggleAuto());cs2.DropDownItems.Add(autoOn);
    backlogOn=new ToolStripMenuItem("Beim Schließen von CS2 nach Stats fragen",null,async(s,e)=>await ToggleBacklog());backlogOn.Checked=backlogAsk;cs2.DropDownItems.Add(backlogOn);cs2.DropDownItems.Add(new ToolStripMenuItem("Offene Matches jetzt auswerten",null,async(s,e)=>await OpenBacklog()));
    cs2.DropDownItems.Add("Fadenkreuz einstellen",null,(s,e)=>OpenPanel("fadenkreuz",""));
    cs2.DropDownItems.Add("Chat übersetzen",null,(s,e)=>OpenPanel("chat",""));
    chatBubbleItem=new ToolStripMenuItem("Chat in der Sprechblase");chatBubbleItem.Click+=async(s,e)=>{bool want=!chatBubbleItem.Checked;try{await Request("/api/chat/settings",true,"{\"bubble\":"+(want?"true":"false")+"}");chatBubbleItem.Checked=want;}catch{}};cs2.DropDownItems.Add(chatBubbleItem);
    cs2.DropDownItems.Add("Chat-Overlay verschieben",null,(s,e)=>MoveChatOverlay());
    cs2.DropDownItems.Add("Chat-Overlay nach unten mittig zurücksetzen",null,(s,e)=>ResetChatOverlay());
    cs2.DropDownItems.Add("Callout-Quiz",null,(s,e)=>OpenPanel("quiz","quiz"));
    cs2.DropDownItems.Add("Waffenpreis-Quiz",null,(s,e)=>OpenPanel("quiz","price"));
    cs2.DropDownItems.Add("Letzte Videos",null,(s,e)=>OpenPanel("videos",""));
    cs2.DropDownItems.Add("Videos-Ordner öffnen",null,async(s,e)=>{try{await Request("/api/videos/folder",true);}catch(Exception error){MessageBox.Show(error.Message,"TecMon");}});
    cs2.DropDownItems.Add(new ToolStripSeparator());cs2.DropDownItems.Add("CS2-Paket entfernen …",null,(s,e)=>OpenPanel("games",""));
    cs2Item=cs2;cs2Install=new ToolStripMenuItem("CS2 installieren",null,async(s,e)=>await PetRequest("/api/games/install","{\"id\":\"cs2\"}")){Visible=false};
    gamesRoot.DropDownItems.Add(cs2);gamesRoot.DropDownItems.Add(cs2Install);gamesRoot.DropDownItems.Add(new ToolStripSeparator());
    foreach(var planned in new[]{"Valorant"})gamesRoot.DropDownItems.Add(new ToolStripMenuItem(planned+" · geplant"){Enabled=false});
    gamesRoot.DropDownItems.Add(new ToolStripSeparator());gamesRoot.DropDownItems.Add("Spiel-Pakete verwalten",null,(s,e)=>OpenPanel("games",""));
    gamesRoot.DropDownOpening+=(s,e)=>{cs2Item.Visible=cs2Installed;cs2Install.Visible=!cs2Installed;};menu.Items.Add(gamesRoot);
    /* Clip-Puffer: Bildschirmaufnahme der letzten Sekunden, fuer alle Spiele. Standardmaessig aus. */
    var clipsRoot=new ToolStripMenuItem("Clips");
    clipsOn=new ToolStripMenuItem("Clip-Puffer eingeschaltet",null,async(s,e)=>await ToggleClips());clipsRoot.DropDownItems.Add(clipsOn);
    clipsRoot.DropDownItems.Add("Clip jetzt speichern (Strg+Alt+T)",null,async(s,e)=>await SaveClip());
    clipsRoot.DropDownItems.Add(new ToolStripSeparator());
    clipsRoot.DropDownItems.Add("Clips verwalten",null,(s,e)=>OpenPanel("clips",""));
    clipsRoot.DropDownItems.Add("Clips-Ordner öffnen",null,async(s,e)=>{try{await Request("/api/clips/folder",true);}catch(Exception error){MessageBox.Show(error.Message,"TecMon");}});
    menu.Items.Add(clipsRoot);
    var figure=new ToolStripMenuItem("Figur");
    /* Alle Schalter hier werden gespeichert (desktop.json) und gelten nach einem Neustart weiter. */
    var movement=new ToolStripMenuItem("Bewegung");foreach(var pair in new[]{new[]{"Stillstand","still"},new[]{"Chillig","chill"},new[]{"Hyperaktiv","hyper"}}){string mode=pair[1];var choice=new ToolStripMenuItem(pair[0]){Tag=mode};choice.Click+=(sender,e)=>SetMotion(mode);movement.DropDownItems.Add(choice);}movementItem=movement;figure.DropDownItems.Add(movement);
    economyItem=new ToolStripMenuItem("Beim Spielen automatisch sparsam"){Checked=true,CheckOnClick=true};economyItem.CheckedChanged+=(sender,e)=>{if(applying)return;gameEconomy=economyItem.Checked;SaveDesktop();};figure.DropDownItems.Add(economyItem);
    var motion=new ToolStripMenuItem("Animation"){Checked=true,CheckOnClick=true};motionItem=motion;motion.CheckedChanged+=(s,e)=>{animate=motion.Checked;Render();SaveDesktop();};figure.DropDownItems.Add(motion);
    /* Sprechblase lösen und Overlay-Feld (Nutzerwunsch 04.12.2026). */
    var bubbleMenu=new ToolStripMenuItem("Sprechblase");
    var attached=new ToolStripMenuItem("An der Figur",null,(s,e)=>AttachBubble(false));var freeItem=new ToolStripMenuItem("Frei verschiebbar (Blase ziehen)",null,(s,e)=>FreeBubble());
    var infoItem=new ToolStripMenuItem("Overlay-Feld mit Infos anzeigen",null,(s,e)=>SetInfoPanel(!infoEnabled));
    bubbleMenu.DropDownOpening+=(s,e)=>{attached.Checked=!bubbleFree;freeItem.Checked=bubbleFree;infoItem.Checked=infoEnabled;};
    bubbleMenu.DropDownItems.Add(attached);bubbleMenu.DropDownItems.Add(freeItem);bubbleMenu.DropDownItems.Add(new ToolStripSeparator());bubbleMenu.DropDownItems.Add(infoItem);figure.DropDownItems.Add(bubbleMenu);
    var top=new ToolStripMenuItem("Im Vordergrund"){Checked=true,CheckOnClick=true};topItem=top;top.CheckedChanged+=(s,e)=>{foreground=top.Checked;TopMost=OnTop();SaveDesktop();};figure.DropDownItems.Add(top);
    figure.DropDownItems.Add(new ToolStripSeparator());
    highItem=new ToolStripMenuItem("3D-Modell · High process"){Checked=true,Tag="toggle"};highItem.Click+=(s,e)=>SetQuality(true);figure.DropDownItems.Add(highItem);
    lowItem=new ToolStripMenuItem("Bilder · Low process"){Tag="toggle"};lowItem.Click+=(s,e)=>SetQuality(false);figure.DropDownItems.Add(lowItem);
    figure.DropDownItems.Add(new ToolStripSeparator());
    autostartItem=new ToolStripMenuItem("Mit Windows starten"){CheckOnClick=true};autostartItem.CheckedChanged+=(s,e)=>{if(applying)return;autostart=autostartItem.Checked;ApplyAutostart();SaveDesktop();};figure.DropDownItems.Add(autostartItem);
    figure.DropDownItems.Add(new ToolStripSeparator());figure.DropDownItems.Add("Figur ausblenden",null,(s,e)=>Hide());menu.Items.Add(figure);
    var more=new ToolStripMenuItem("Mehr");more.DropDownItems.Add("Studio im Browser öffnen",null,(s,e)=>Process.Start(new ProcessStartInfo("http://127.0.0.1:31977"){UseShellExecute=true}));
    var webview=new ToolStripMenuItem("WebView2 von Microsoft installieren",null,(s,e)=>DesktopPanel.OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/"));more.DropDownItems.Add(webview);menu.Items.Add(more);
    menu.Opening+=(s,e)=>webview.Visible=!DesktopPanel.WebViewInstalled();
    menu.Items.Add(new ToolStripSeparator());menu.Items.Add(new ToolStripMenuItem("Companion beenden",null,async(s,e)=>await Quit()){Tag="danger"});fullMenu=menu;
    /* Schalter in Untermenüs bleiben nach dem Klick offen. */
    TecMonMenu.KeepOpenOnCheck(figure);TecMonMenu.KeepOpenOnCheck(tipsItem);
    /* Rechtsklick auf Figur und Tray-Symbol: dasselbe Schnellmenü. Das alte Listenmenü wird nicht mehr gezeigt; seine
       Einträge halten nur noch Zustände (Häkchen) synchron, alle Funktionen liegen im Fenster (sechs Bereiche). */
    MouseUp+=(s,e)=>{if(e.Button==MouseButtons.Right)OpenQuick(Cursor.Position);};
    /* Gleicher Look für alle Untermenüs. */
    TecMonMenu.Apply(menu);StyleSubmenus(menu.Items);tipsItem.DropDownOpening+=(s,e)=>TecMonMenu.Apply(tipsItem.DropDown);
    if(!preview){tray=new NotifyIcon{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),Text="TecMon Companion · Klick für Einstellungen",Visible=true};tray.MouseClick+=(s,e)=>{if(e.Button==MouseButtons.Left){Show();Toggle();}else if(e.Button==MouseButtons.Right)OpenQuick(Cursor.Position);};}
    MouseEnter+=(s,e)=>hover=true;MouseLeave+=(s,e)=>hover=false;
    MouseDown+=(s,e)=>{if(e.Button!=MouseButtons.Left)return;dragging=true;flightDistance=-1;moved=false;dragStart=Cursor.Position;start=Location;Capture=true;};
    MouseMove+=(s,e)=>{if(!dragging)return;var delta=new Size(Cursor.Position.X-dragStart.X,Cursor.Position.Y-dragStart.Y);if(Math.Abs(delta.Width)+Math.Abs(delta.Height)>5)moved=true;if(moved){var bounds=Screen.FromPoint(Cursor.Position).WorkingArea;Location=Fit(new Point(start.X+delta.Width,start.Y+delta.Height),bounds,Size);x=Left;y=Top;}};
    MouseUp+=(s,e)=>{if(e.Button!=MouseButtons.Left||!dragging)return;bool open=!moved;ReleaseDrag();if(open)Toggle();};
    MouseCaptureChanged+=(s,e)=>{if(dragging&&!Capture)ReleaseDrag();};
    KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape&&panel!=null)panel.Hide();else if(e.KeyCode==Keys.Enter||e.KeyCode==Keys.Space)Toggle();};
    /* Etwa 60 Bilder pro Sekunde; Bewegung nach vergangener Zeit statt pro Takt, damit sie gleichmäßig bleibt. */
    animation.Interval=15;animation.Tick+=(s,e)=>Tick();
    poll.Interval=1500;poll.Tick+=async(s,e)=>{if(openSignal!=null&&openSignal.WaitOne(0)){Show();Toggle();}ReleaseHiddenPanel();if(polling)return;polling=true;try{var state=await State();failures=0;ApplyBusyState(state);UpdateGameSession();bool onTop=OnTop();if(TopMost!=onTop){TopMost=onTop;if(tip!=null&&!tip.IsDisposed&&tip.Visible)tip.Raise();}ShowStatus(state);ShowWork(state);ShowTip(state);ShowPet(state);ShowGames(state);ShowClips(state);ShowGameScoreboard(state);ShowScreenChat(state);ShowAuto(state);ShowBacklog(state);ShowStatsActivity(state);ShowOverlay(state);ShowChat(state);ShowChatBubble(state);ShowDesktop(state);CaptureGuard.Sweep();RunPerfTest(state);ShowFigurePaint(state);UpdateInfo(state);IdleChat();if(!updateChecked&&!busy){updateChecked=true;var ignored=CheckUpdate(true);}}catch(Exception error){if(statusItem!=null)statusItem.Text="○ Lokaler Dienst antwortet nicht";/* Nur beenden, wenn der lokale Dienst wirklich weg ist; ein langsamer Dienst waehrend der CS2-Aufnahme zaehlt nicht. */var web=error as System.Net.WebException;bool gone=web!=null&&web.Status==System.Net.WebExceptionStatus.ConnectFailure;if(gone?++failures>=3:++failures>=200)Close();}finally{polling=false;}};
    VisibleChanged+=(s,e)=>drawnKey="";SizeChanged+=(s,e)=>drawnKey="";
    Shown+=(s,e)=>{if(!preview&&!owns){openSignal.Set();BeginInvoke(new Action(Close));return;}if(startSettings!=null)ApplyDesktop(startSettings);else if(!preview)LoadFigure();Render();animation.Start();if(!preview)poll.Start();
      /* Erster Start nach dem Setup (desktop.json tutorial = 0): Fenster öffnen, dort startet der Rundgang. */
      object seen;bool firstTour=!preview&&startSettings!=null&&startSettings.TryGetValue("tutorial",out seen)&&seen is int&&(int)seen==0;
      if(openOnStart||firstTour)Toggle();};
    FormClosed+=(s,e)=>{animation.Stop();poll.Stop();if(panel!=null)panel.Dispose();if(tip!=null)tip.Dispose();if(info!=null)info.Dispose();if(overlay!=null)overlay.Dispose();if(chatOverlay!=null)chatOverlay.Dispose();if(chatTip!=null)chatTip.Dispose();if(tray!=null)tray.Dispose();if(sheet!=null)sheet.Dispose();if(model!=null)model.Dispose();if(cells!=null)foreach(var cell in cells)cell.Dispose();if(canvas!=null)canvas.Dispose();if(figure!=null)figure.Dispose();if(figureFrame!=null)figureFrame.Dispose();ClearPaintFrames();if(paintStudio!=null)paintStudio.Dispose();if(owns)singleton.ReleaseMutex();if(singleton!=null)singleton.Dispose();if(openSignal!=null)openSignal.Dispose();animation.Dispose();poll.Dispose();};
  }
  Bitmap model,canvas;Bitmap[] cells;double lookPitch,gazeX,gazeY;bool followMouse;double yaw,yawVel,clockLast,talkUntil,happyUntil,blinkAt=3,blinkUntil,pendingSince,frontSince=-1,moodAt=10,moodUntil,activeAt,releaseUntil;int mood=-1,afterTalk=-1,forced=-1;double busyFrame;bool watching;Action pendingTip;
  void ReleaseDrag(){dragging=false;Capture=false;x=Left;y=Top;flightDistance=-1;vx=0;vy=0;releaseUntil=clock.Elapsed.TotalSeconds+1.25;}
  readonly Stopwatch clock=Stopwatch.StartNew();readonly Random random=new Random();/* Bogen: 72 Drehwinkel in 5°-Schritten, danach die LED-Ausdrücke (Reihenfolge wie FACES in scripts/figure-3d/faces.py). */
  const int CellW=200,CellH=130,Cols=8,Turns=72,Blink=72,Happy=73,TalkA=74,TalkB=75,FocusFace=76,Busy=77,Wink=78,Surprised=79,Dizzy=80,Laugh=81,Love=82,Kiss=83,Angry=84,Sleepy=85,Tongue=86,Sad=87,Cool=88,Star=89,Confused=90,Busy2=91,Busy3=92,Busy4=93,LookL=94,LookR=95,Faces=96;
  const double Step=360.0/Turns,SleepAfter=180;
  static readonly int[] Moods={Wink,Love,Star,Tongue,Cool,Laugh,Kiss,Happy,Confused};
  void Tick(){
    double now=clock.Elapsed.TotalSeconds,dt=Math.Min(0.1,Math.Max(0,now-clockLast));clockLast=now;
    if(studioSuspended||!Visible)return;
    if(dragging&&(Control.MouseButtons&MouseButtons.Left)==0)ReleaseDrag();
    hover=Bounds.Contains(Cursor.Position)&&now>=releaseUntil;
    if(tip!=null&&!tip.IsDisposed&&tip.Visible)tip.Relayout(FollowTipAnchor());
    if(chatTip!=null&&!chatTip.IsDisposed&&chatTip.Visible)chatTip.Relayout(FollowChatAnchor());
    /* Während der Aufnahme sichtbar bleiben und sanft schweben, aber sparsam: etwa 20 Bilder pro Sekunde, kein Umherfliegen. */
    if(busy){if(now-busyFrame<0.05)return;busyFrame=now;yaw=0;yawVel=0;Render();return;}
    if(animate)phase+=dt*1.875;
    Transformation(now);
    /* Erst zum Nutzer umdrehen, dann sprechen. */
    /* Vorn angekommen: kurz staunen, dann sprechen. */
    bool facing=Math.Abs(Turn(0))<4;if(pendingTip==null||!facing)frontSince=-1;else if(frontSince<0)frontSince=now;
    if(pendingTip!=null&&(model==null||!animate||(frontSince>=0&&now-frontSince>0.45)||now-pendingSince>1.2)){var show=pendingTip;pendingTip=null;frontSince=-1;show();}
    if(hover||dragging||(panel!=null&&panel.Visible)||MenuOpen()||Talking(now)||pendingTip!=null||watching)activeAt=now;
    /* Ab und zu ein anderer Ausdruck, wenn TecMon gerade nichts zu tun hat. */
    if(now>moodAt){moodAt=now+(motionMode=="hyper"?3+random.NextDouble()*4:12+random.NextDouble()*10);if(facing&&!Talking(now)&&now>happyUntil&&pendingTip==null&&!watching&&(motionMode=="hyper"||now-activeAt<SleepAfter)){mood=Moods[random.Next(Moods.Length)];moodUntil=now+1.7;}}
    bool readable=(tip!=null&&!tip.IsDisposed&&tip.Visible)||(chatTip!=null&&!chatTip.IsDisposed&&chatTip.Visible);
    bool resting=petAsleep||(motionMode!="hyper"&&!watching&&now-activeAt>SleepAfter);
    bool idle=!resting&&!dragging&&!hover&&(panel==null||!panel.Visible)&&!MenuOpen()&&!Talking(now)&&pendingTip==null&&!petAsleep;
    if(wandering&&animate&&idle&&!readable){
      var bounds=Screen.FromRectangle(Bounds).WorkingArea;var route=DesktopMotion.Route(bounds,Size);var edge=DesktopMotion.Edge(Location,route);
      double dx=edge.X-x,dy=edge.Y-y,len=Math.Sqrt(dx*dx+dy*dy);docking=len>2;
      Point next;
      if(docking){flightDistance=-1;double k=Math.Min(1,dt*620/Math.Max(1,len));vx=dx/Math.Max(1,len);vy=dy/Math.Max(1,len);x+=dx*k;y+=dy*k;next=new Point((int)Math.Round(x),(int)Math.Round(y));}
      else{double speed=motionMode=="hyper"?100:20;var previous=Location;if(flightDistance<0||flightRoute!=route){flightDistance=DesktopMotion.Distance(previous,route);flightRoute=route;}flightDistance+=dt*speed;next=DesktopMotion.Along(flightDistance,route);var ahead=DesktopMotion.Along(flightDistance+2,route);vx=(ahead.X-next.X)/2.0;vy=(ahead.Y-next.Y)/2.0;x=next.X;y=next.Y;}
      Location=Fit(next,bounds,Size);
    }else{docking=false;vx=0;vy=0;}
    if(animate&&motionMode!="still"&&idle&&!readable&&!gameSession&&!watching&&!busy&&now>nextTrick){
      nextTrick=now+(motionMode=="hyper"?12+random.NextDouble()*14:65+random.NextDouble()*55);
      trickKind=random.Next(4);trickAt=now;spinLeft=trickKind<2?(trickKind==1?720:360):0;mood=Moods[random.Next(Moods.Length)];moodUntil=now+2.5;
    }
    bool mouseLook=followMouse&&animate&&!gameSession&&!watching&&!busy&&!dragging&&pendingTip==null&&!Talking(now)&&!petAsleep&&Math.Abs(vx)<0.1&&Math.Abs(vy)<0.1;
    double pitchTarget=mouseLook?DesktopMotion.MouseLook(Cursor.Position,Bounds).Y:0;
    lookPitch+=(pitchTarget-lookPitch)*(1-Math.Exp(-6*dt));
    /* Augen folgen der Maus: gleiche Bedingungen wie der Mausblick, sonst gleitet der Blick zur Mitte zurück. */
    double gazeTx=0,gazeTy=0;if(mouseLook){var c=Cursor.Position;gazeTx=Math.Max(-1,Math.Min(1,(c.X-(Left+Width/2))/260.0));gazeTy=Math.Max(-1,Math.Min(1,(c.Y-(Top+Height/2))/200.0));}
    double gazeK=1-Math.Exp(-8*dt);gazeX+=(gazeTx-gazeX)*gazeK;gazeY+=(gazeTy-gazeY)*gazeK;
    if(model!=null&&animate){
      /* Gedämpfte Feder: weiches Anlaufen und Abbremsen beim Drehen. */
      /* Trick: eine schnelle ganze Drehung, danach federt die Figur wieder nach vorn. */
      if(spinLeft>0){double step=Math.Min(spinLeft,(motionMode=="hyper"?900:480)*dt);spinLeft-=step;yaw=(yaw+step)%360;yawVel=0;}
      else{double step=Turn(Target(now))*(1-Math.Exp(-7*dt));yawVel=dt>0?step/dt:0;yaw=((yaw+step)%360+360)%360;}
      if(now>blinkAt){blinkUntil=now+0.14;blinkAt=now+2.5+random.NextDouble()*4;}
    }else if(model!=null){yaw=0;yawVel=0;}
    Render();
  }
  double Turn(double target){double d=((target-yaw)%360+540)%360-180;return d<=-179.9?180:d;}
  bool Talking(double now){return now<talkUntil;}
  /* Wohin die Figur schaut: Runde läuft → zum Spiel (Rücken zu dir), Tipp → zu dir, sonst in Flugrichtung und ab und zu zu dir. */
  double Target(double now){
    if(pendingTip!=null||Talking(now)||now<happyUntil)return 0;
    if(watching)return 180;
    if(followMouse&&animate&&!gameSession&&!dragging&&!petAsleep&&Math.Abs(vx)<0.1&&Math.Abs(vy)<0.1)return DesktopMotion.MouseLook(Cursor.Position,Bounds).X;
    if(dragging||hover||(panel!=null&&panel.Visible)||MenuOpen()||!wandering)return 0;
    if(Math.Abs(vx)>0.1)return vx>0?45:-45;
    return 0;
  }
  /* Welcher LED-Ausdruck gerade gilt; -1 = normales Drehbild. */
  int FaceIndex(double now){
    if(forced>=0)return forced;
    /* Beim Video: Lade-Ring in 4 Phasen (Einzelbilder statt GIF). */
    if(busy){int k=(int)(now*4)%4;return k==0?Busy:k==1?Busy2:k==2?Busy3:Busy4;}
    if(Math.Abs(Turn(0))>=4)return -1;
    if(pendingTip!=null)return Surprised;
    if(Talking(now)){int m=(int)(now*9)%4;return m==1?TalkB:m==3?-1:TalkA;}
    if(now<happyUntil)return afterTalk>=0?afterTalk:Happy;
    if(petAsleep||(motionMode!="hyper"&&!watching&&now-activeAt>SleepAfter))return Sleepy;
    if(now<blinkUntil)return Blink;
    if(now<moodUntil&&mood>=0)return mood;
    /* Ab und zu ruhig nach links und rechts schauen. */
    double glance=now%13;if(glance<0.8)return LookL;if(glance>6.5&&glance<7.3)return LookR;
    return -1;
  }
  /* Zeichnet die Figur im jeweils nächsten der 72 Blickwinkel. */
  /* Zuletzt gezeichneter Stand (Gesicht, Bild, Schweben, Neigung, Größe). Gleicher Stand = kein neues Bild und kein
     UpdateLayeredWindow: früher zeichnete die Figur 66-mal je Sekunde neu, auch wenn sich nichts bewegte (Nutzer-PC 17.12.2026,
     30–140 % eines Kerns). Leer = beim nächsten Takt sicher neu zeichnen. */
  /* Mausblick: neue Pose höchstens 15-mal je Sekunde rendern (PC-Messung 17.12.2026: 18 ms CPU je Pose, bis 194 % eines Kerns). */
  const double PoseInterval=0.066;
  string drawnKey="";double modelRenderAt=-1;
  void Draw3D(Graphics g){Draw3D(g,true);}
  bool Draw3D(Graphics g,bool force){
    double now=clock.Elapsed.TotalSeconds;bool live=animate&&motionMode!="still";bool economy=!highQuality||(gameSession&&gameEconomy);
    int face=FaceIndex(now);
    /* Schweben, leichtes Wiegen und Neigen in die Drehung; Teilpixel (1/8), damit nichts ruckelt.
       Beim Spielen (Sparmodus) schwebt die Figur nicht: ein stehendes Bild kostet nichts. */
    float bob=live&&!(gameSession&&gameEconomy)?(float)(Math.Sin(now*1.4)*(motionMode=="hyper"?1.8:0.8)):0,roll=live?(float)(Math.Max(-1.2,Math.Min(1.2,yawVel*0.006))):0;
    double trickTime=now-trickAt;bool playingTrick=live&&trickTime>=0&&trickTime<1.8;
    if(playingTrick&&trickKind>=2){bob-=(float)(Math.Abs(Math.Sin(trickTime*Math.PI*2))*10);roll+=(float)(Math.Sin(trickTime*Math.PI*3)*(trickKind==2?17:7));}
    if(live&&Talking(now))bob-=(float)Math.Abs(Math.Sin(now*9))*1.6f;
    bob=(float)(Math.Round(bob*8)/8);roll=(float)(Math.Round(roll*20)/20);
    bool ring=live&&now-transformAt<1.2;double ringT=ring?Math.Round((now-transformAt)/1.2*40)/40:0;
    var target=new Rectangle(-CellW/2,-CellH/2,CellW,CellH);
    string image;Bitmap main=null,extra=null;
    /* High process: das Modell selbst, stufenlos gedreht; nur neu rechnen, wenn sich Winkel oder Gesicht ändern. */
    if(figure!=null&&((highQuality&&!(gameSession&&gameEconomy))||paintActive||figure.BaseModel!="tecmon-original")){
      string name=face>=Turns&&face-Turns<FaceList.Length?FaceList[face-Turns]:"idle";
      double angle=face>=0&&forced>=0?0:yaw;double pitch=playingTrick&&trickKind==3?Math.Sin(trickTime*Math.PI*3)*24:lookPitch;
      /* Winkel und Neigung auf ganze Grad runden: das Modell wird in Software gerechnet, jede Mausbewegung ergab sonst
         ein neues Bild, bis zu 60 je Sekunde (Nutzer-PC 17.12.2026: Mausblick 95 %, Spitzen 194 % eines Kerns).
         Gerechnet wird mit den gerundeten Werten, damit gleiche Haltungen aus dem Zwischenspeicher kommen. */
      if(economy){angle=Math.Round(angle/Step)*Step;pitch=0;}else{angle=Math.Round(angle);pitch=Math.Round(pitch);}
      int gx=(int)Math.Round(gazeX*figure.GazeRangeX),gy=(int)Math.Round(gazeY*figure.GazeRangeY);string key=name+"|"+Math.Round(angle*20)+"|"+Math.Round(pitch*10)+"|"+gx+"|"+gy;
      /* Strich-Effekte laufen nur in der vollen Darstellung und mit Animation; im Sparmodus steht die Zeit. */
      bool strokeFx=animate&&!economy&&figure.Animated;figure.Time=strokeFx?now:0;if(strokeFx)key+="|"+(int)(now*20);
      if(figureFrame==null||key!=frameKey){
        /* Fertige Haltungen wiederverwenden (nicht bei laufenden Strich-Effekten, die hängen an der Zeit). Ändert sich nur
           die Haltung, höchstens alle PoseInterval neu rechnen; ein neuer Ausdruck, ein ungültiges Bild oder ein erzwungenes
           Bild (Vorschau, Selbsttests) kommt sofort, sonst lieferte Preview() kurz nacheinander eine alte Haltung. */
        bool cacheable=!strokeFx;Bitmap cached=null;if(cacheable)paintFrames.TryGetValue(key,out cached);
        bool poseOnly=figureFrame!=null&&frameKey!=""&&frameKey.StartsWith(name+"|");
        if(force||cached!=null||!poseOnly||now-modelRenderAt>=PoseInterval){
          figure.SetFace(name,gx,gy);var next=cached!=null?CopyFrame(cached):figure.Render(angle,pitch);
          if(cached==null){modelRenderAt=now;if(cacheable){if(paintFrames.Count>=128)ClearPaintFrames();paintFrames[key]=CopyFrame(next);}}
          if(figureFrame!=null)figureFrame.Dispose();figureFrame=next;frameKey=key;force=true;
        }
      }
      main=figureFrame;extra=figure.Extra(name);image="m"+frameKey+(extra!=null?"+"+name:"");
    }else{
      /* Nächster Blickwinkel ohne Überblendung: halbdurchsichtige Mischbilder zogen einen Schleier nach. */
      int cell=face>=0?face:((int)Math.Round(yaw/Step)%Turns+Turns)%Turns;main=cells[cell];image="c"+cell;
    }
    string state=image+"|"+bob+"|"+roll+"|"+ringT+"|"+figureSize+"|"+Width+"x"+Height;
    if(!force&&state==drawnKey)return false;drawnKey=state;
    g.Clear(Color.Transparent);g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.Bilinear;g.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
    g.TranslateTransform(Width/2f,Height/2f+bob);g.ScaleTransform(figureSize/100f,figureSize/100f);g.RotateTransform(roll);
    if(ring){double t=ringT;using(var pen=new Pen(Color.FromArgb((int)(180*(1-t)),TecMon.Gold),2))for(int i=0;i<10;i++){double a=i*Math.PI/5+t;float radius=(float)(30+55*t);g.DrawLine(pen,(float)Math.Cos(a)*radius,(float)Math.Sin(a)*radius,(float)Math.Cos(a)*(radius+9),(float)Math.Sin(a)*(radius+9));}}
    g.DrawImage(main,target);if(extra!=null)g.DrawImage(extra,target);
    return true;
  }
  Bitmap Frame3D(){var bitmap=new Bitmap(Width,Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb);using(var g=Graphics.FromImage(bitmap))Draw3D(g);return bitmap;}
  /* Vorschau ohne Fenster: Drehwinkel in Grad, Ausdruck als Bildnummer (-1 = automatisch). */
  public Bitmap Preview(double degrees,int face){activeAt=clock.Elapsed.TotalSeconds;yaw=face>=0?0:degrees;forced=face;var bitmap=Frame3D();forced=-1;return bitmap;}
  public bool HasModel{get{return model!=null;}}
  /* Ausdrücke ab Bild 72 in der Reihenfolge von render.cjs/faces.py (ohne idle). */
  static readonly string[] FaceList={"blink","happy","talkA","talkB","focus","busy","wink","surprised","dizzy","laugh","love","kiss","angry","sleepy","tongue","sad","cool","star","confused","busy2","busy3","busy4","lookL","lookR"};
  FigureModel figure;Bitmap figureFrame;string frameKey="";bool simpleUi,highQuality=true,figureLoading,figureFailed,applying,autostart,desktopKnown;Dictionary<string,object> startSettings;ToolStripMenuItem motionItem,highItem,lowItem,autostartItem;string desktopSignature="";
  /* Modell aus der Ressource im Hintergrund laden; fehlt es oder ist es kaputt, bleibt die Bild-Figur. */
  void LoadFigure(){
    if((!highQuality&&!paintActive&&FigureModelSource.Active=="tecmon-original")||figure!=null||figureLoading||figureFailed||cells==null)return;
    if(!highQuality&&!FigureModelSource.Available)return;
    if(!FigureModelSource.Available){FetchModel(false);return;}
    figureLoading=true;
    Task.Run(()=>{using(var stream=FigureModelSource.Open()){if(stream==null)return (FigureModel)null;return FigureModel.Load(stream);}}).ContinueWith(t=>{
      figureLoading=false;if(t.IsFaulted||t.Result==null){figureFailed=true;return;}
      if(IsDisposed){t.Result.Dispose();return;}if(t.Result.BaseModel!=FigureModelSource.Active){t.Result.Dispose();LoadFigure();return;}figure=t.Result;ApplyLook(figure);frameKey="";drawnKey="";Render();
    },TaskScheduler.FromCurrentSynchronizationContext());
  }
  /* Fehlt das Modell (nach einem Update ohne Übernahme), lädt der lokale Dienst es einmal nach; bis dahin bleibt
     das Sprite-Sheet. Fehlschläge frühestens nach einer Minute erneut versuchen, nie in einer Schleife. */
  /* Ein gemeinsamer Ladevorgang: Figur (High process) und Malstudio warten auf denselben, statt still abzubrechen.
     Der Dienst lädt bis zu 3 Minuten (figure-model.mjs); die Anfrage hat deshalb eine eigene, längere Wartezeit. */
  Task<bool> modelFetch;double modelRetryAt;string modelError="";
  bool modelFetching{get{return modelFetch!=null&&!modelFetch.IsCompleted;}}
  async Task<bool> FetchModel(bool studio){
    if(FigureModelSource.Available)return true;
    if(!modelFetching){
      if(!studio&&clock.Elapsed.TotalSeconds<modelRetryAt)return false;
      modelFetch=DownloadModel();
    }
    bool ok=await modelFetch;
    if(!ok&&studio)throw new Exception("3D-Modell konnte nicht geladen werden: "+modelError);
    return ok;
  }
  async Task<bool> DownloadModel(){
    try{await Request("/api/figure-model/install",true);FigureModelSource.Reset();}
    catch(Exception error){modelError=error.Message;modelRetryAt=clock.Elapsed.TotalSeconds+60;return false;}
    if(!FigureModelSource.Available){modelError="Prüfsumme stimmt nicht.";modelRetryAt=clock.Elapsed.TotalSeconds+60;return false;}
    if(!IsDisposed){LoadFigure();}
    return true;
  }
  /* Für Vorschau und Tests: Modell sofort laden. */
  public static void ExportSheet(string file){
    using(var stream=FigureModelSource.Open())using(var f=FigureModel.Load(stream))using(var sheet=new Bitmap(Cols*CellW,((Faces+Cols-1)/Cols)*CellH,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
      using(var g=Graphics.FromImage(sheet)){g.Clear(Color.Transparent);for(int i=0;i<Faces;i++){string name=i<Turns?"idle":FaceList[i-Turns];f.SetFace(name);using(var frame=f.Render(i<Turns?i*Step:0,0)){g.DrawImageUnscaled(frame,(i%Cols)*CellW,(i/Cols)*CellH);var extra=f.Extra(name);if(extra!=null)g.DrawImageUnscaled(extra,(i%Cols)*CellW,(i/Cols)*CellH);}}}sheet.Save(file,System.Drawing.Imaging.ImageFormat.Png);
    }
  }
  public bool LoadFigureNow(){using(var stream=FigureModelSource.Open()){if(stream==null)return false;figure=FigureModel.Load(stream);highQuality=true;return true;}}
  void SetQuality(bool high){highQuality=high;SyncDesktopMenu();if(high)LoadFigure();frameKey="";drawnKey="";Render();SaveDesktop();}
  void SyncDesktopMenu(){
    applying=true;
    try{if(movementItem!=null)foreach(ToolStripMenuItem item in movementItem.DropDownItems)item.Checked=Convert.ToString(item.Tag)==motionMode;if(economyItem!=null)economyItem.Checked=gameEconomy;if(motionItem!=null)motionItem.Checked=animate;if(topItem!=null)topItem.Checked=foreground;if(highItem!=null)highItem.Checked=highQuality;if(lowItem!=null)lowItem.Checked=!highQuality;if(autostartItem!=null)autostartItem.Checked=autostart;}
    finally{applying=false;}
  }
  static bool Flag(Dictionary<string,object> d,string key,bool fallback){object v;return d.TryGetValue(key,out v)&&v is bool?(bool)v:fallback;}
  int figureSize=100,chatSize=100;Dictionary<string,object> appearance=new Dictionary<string,object>();
  static int SettingSize(Dictionary<string,object> d,string key,int min,int max){object value;try{return d.TryGetValue(key,out value)?Math.Max(min,Math.Min(max,Convert.ToInt32(value))):100;}catch{return 100;}}
  void ApplyAppearance(Dictionary<string,object> d){
    appearance=new Dictionary<string,object>(d);int next=SettingSize(d,"figureSize",50,200);chatSize=SettingSize(d,"chatSize",75,175);
    if(next!=figureSize){figureSize=next;var area=Screen.FromRectangle(Bounds).WorkingArea;ClientSize=new Size((int)Math.Round((model!=null?214:144)*figureSize/100f),(int)Math.Round((model!=null?160:164)*figureSize/100f));Location=Fit(Location,area,Size);x=Left;y=Top;flightDistance=-1;}
    if(tip!=null&&!tip.IsDisposed)tip.SetLook(d);if(chatTip!=null&&!chatTip.IsDisposed)chatTip.SetLook(d);if(info!=null&&!info.IsDisposed)info.SetLook(d);if(chatOverlay!=null&&!chatOverlay.IsDisposed)chatOverlay.SetSize(chatSize);
  }
  void ApplyDesktop(Dictionary<string,object> d){
    ApplyAppearance(d);
    desktopKnown=true;followMouse=Flag(d,"followMouse",false);
    object rulesRaw;gameRules.Clear();var rules=d.TryGetValue("gameRules",out rulesRaw)?rulesRaw as Dictionary<string,object>:null;
    if(rules!=null)foreach(var pair in rules){string v=Convert.ToString(pair.Value);if(v=="game"||v=="exclude")gameRules[pair.Key.ToLowerInvariant()]=v;}
    object movement;motionMode=d.TryGetValue("motion",out movement)?Convert.ToString(movement):Flag(d,"wander",true)?"chill":"still";if(motionMode!="still"&&motionMode!="hyper")motionMode="chill";wandering=motionMode!="still";gameEconomy=Flag(d,"gameEconomy",true);animate=Flag(d,"animate",true);foreground=Flag(d,"foreground",true);autostart=Flag(d,"autostart",false);
    mirrorAnchorAt=-100;object setting;bubblePlacement=d.TryGetValue("bubblePlacement",out setting)?Convert.ToString(setting):"both";menuKey=d.TryGetValue("menuKey",out setting)?Convert.ToString(setting):"none";menuModifier=d.TryGetValue("menuModifier",out setting)?Convert.ToString(setting):"none";UpdateMenuHotkey();
    object q;highQuality=!(d.TryGetValue("quality",out q)&&Convert.ToString(q)=="low");
    CaptureGuard.On=Flag(d,"streamSafe",false);CaptureGuard.Sweep();
    object ui;simpleUi=d.TryGetValue("ui",out ui)&&Convert.ToString(ui)=="simple";
    object language;LoadLanguage(d.TryGetValue("language",out language)?Convert.ToString(language):"de");
    object anchorMode;bubbleFree=d.TryGetValue("bubbleAnchor",out anchorMode)&&Convert.ToString(anchorMode)=="free";bubbleFreePos=Position(d,"bubblePos");if(bubbleFree&&!bubbleFreePos.HasValue){var free=Screen.PrimaryScreen.WorkingArea;bubbleFreePos=new Point(free.Right-560,free.Top+40);}
    if(tip!=null&&!tip.IsDisposed&&(tip.Free!=bubbleFree||tip.FreePos!=bubbleFreePos)){tip.Free=bubbleFree;tip.FreePos=bubbleFreePos;if(tip.Visible)tip.Relayout(FollowTipAnchor());}
    infoEnabled=Flag(d,"infoPanel",false);infoPos=Position(d,"infoPanelPos");object lineCount;try{infoLines=d.TryGetValue("infoPanelLines",out lineCount)?Math.Max(2,Math.Min(8,Convert.ToInt32(lineCount))):4;}catch{infoLines=4;}
    if(info!=null&&!info.IsDisposed){info.Anchor=infoPos;info.Lines=infoLines;info.Render(true);}
    /* Overlay (chatPos) und Chat-Fenster (chatWindowPos, seit 04.12.2026) haben getrennte Positionen. */
    chatAnchor=Position(d,"chatPos");chatWindowAnchor=Position(d,"chatWindowPos");
    if(chatOverlay!=null&&!chatOverlay.Moving&&!chatOverlay.Dragging)chatOverlay.SetAnchor(ChatAnchorFor(chatOverlay.Free));
    TopMost=OnTop();SyncDesktopMenu();ApplyAutostart();if(highQuality)LoadFigure();frameKey="";drawnKey="";
  }
  /* Einstellungen aus dem Companion (auch aus dem Fenster geändert) übernehmen. */
  void ShowDesktop(Dictionary<string,object> state){
    object raw;var d=state.TryGetValue("desktop",out raw)?raw as Dictionary<string,object>:null;if(d==null)return;
    ReportMenuHotkey();object language;LoadLanguage(d.TryGetValue("language",out language)?Convert.ToString(language):"de");
    var signature=TecMon.Json.Serialize(d);if(signature==desktopSignature)return;desktopSignature=signature;ApplyDesktop(d);Render();
  }
  bool autostartApplied,autostartState;
  void ApplyAutostart(){
    if(preview||(autostartApplied&&autostartState==autostart))return;
    try{if(TecMon.AutostartOn()!=autostart)TecMon.SetAutostart(autostart);autostartApplied=true;autostartState=autostart;}
    catch(Exception error){if(tray!=null)Balloon(5000,"TecMon",UiText.F("Autostart konnte nicht geändert werden: {0}",UiText.T(error.Message)),ToolTipIcon.Warning);}
  }
  /* Windows-Hinweis in der gewählten Sprache. */
  string trayNote="Klick für Einstellungen";
  /* Windows erlaubt am Tray-Symbol höchstens 63 Zeichen. */
  void TrayText(string note){trayNote=note;if(tray==null)return;var text="TecMon Companion · "+UiText.T(note);tray.Text=text.Length>63?text.Substring(0,62)+"…":text;}
  void Balloon(int ms,string title,string text,ToolTipIcon icon){if(tray!=null)tray.ShowBalloonTip(ms,UiText.T(title),UiText.Lines(text),icon);}
  async void SaveDesktop(){
    if(applying||preview)return;
    string body=TecMon.Json.Serialize(new Dictionary<string,object>{{"quality",highQuality?"high":"low"},{"motion",motionMode},{"gameEconomy",gameEconomy},{"animate",animate},{"foreground",foreground},{"autostart",autostart},{"chatPos",chatAnchor.HasValue?(object)new Dictionary<string,object>{{"x",chatAnchor.Value.X},{"y",chatAnchor.Value.Y}}:null},{"chatWindowPos",chatWindowAnchor.HasValue?(object)new Dictionary<string,object>{{"x",chatWindowAnchor.Value.X},{"y",chatWindowAnchor.Value.Y}}:null}});
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/desktop/settings",true,body));object d;if(result.TryGetValue("desktop",out d))desktopSignature=TecMon.Json.Serialize(d);}
    catch(Exception error){if(tray!=null)Balloon(4000,"TecMon",UiText.F("Einstellung nicht gespeichert: {0}",UiText.T(error.Message)),ToolTipIcon.Warning);}
  }
  bool wasToolBusy,wasAppBusy,updateChecked,tipsEnabled;ToolStripMenuItem statusItem,updateItem,tipsItem,tipsOn;string featureSignature="",liveKey="",appUpdateMessage="";bool liveShowing;double tipShownAt=-100;string offeredUpdate="";TipBubble tip;long lastTip=-1,photoTip=-1;bool photoHeld;
  static string TipTitle(string category){switch(category){case "economy":return "Wirtschaft";case "buy":return "Kauf-Check";case "death":return "Nach dem Tod";case "bomb":return "Bombe";case "habit":return "Gewohnheit";case "mindset":return "Kopf frei";case "summary":return "Zusammenfassung";case "weapon":return "Waffe";case "map":return "Map";case "lineup":return "Pro-Lineups";case "grenade":return "Standard-Smoke";case "warmup":return "Aufwärmen";case "praise":return "Stark";case "history":return "Deine Matches";case "team":return "Team";case "farm":return "Farm";case "buyback":return "Buyback";case "actives":return "Items";case "gold":return "Gold";default:return "Rundentipp";}}
  /* Neue Tipps aus der CS2 Game State Integration neben der Figur zeigen, nie während einer Demo-Aufnahme. */
  /* Sprechblase mit dem aktuellen Schritt beim Video (Download, Aufnahme, Branding, fertig). Bleibt stehen, bis der nächste Schritt kommt; Klick blendet sie aus. */
  string workKey="",workSeen="";
  void ShowWork(Dictionary<string,object> state){
    if(studioSuspended)return;
    object raw;var work=state.TryGetValue("work",out raw)?raw as Dictionary<string,object>:null;if(work==null)return;
    string id=Convert.ToString(work["id"]),status=Convert.ToString(work["status"]),key=id+"|"+status;if(key==workKey)return;workKey=key;
    bool finished=status=="done"||status=="error";
    /* "Fertig" nur für einen Auftrag, den die Figur selbst laufen gesehen hat. */
    if(finished&&workSeen!=id)return;if(!finished)workSeen=id;
    long step=Convert.ToInt64(work["step"]),steps=Convert.ToInt64(work["steps"]);
    string heading=status=="done"?UiText.T("Video fertig"):status!="error"&&steps>1&&step>0?UiText.F("Video · Schritt {0} von {1}",step,steps):UiText.T("Video");
    string text=Convert.ToString(work["text"])??"";
    if(tip==null||tip.IsDisposed)tip=CreateTip();var area=Screen.PrimaryScreen.WorkingArea;
    tip.Compact=false;liveShowing=false;liveKey="";tip.Present(heading,text,Visible?Bounds:new Rectangle(area.Right-180,area.Bottom-205,144,164),null,-1,false,!finished);
    if(finished){double now=clock.Elapsed.TotalSeconds;happyUntil=now+4;afterTalk=status=="done"?Star:Sad;}
  }
  void ShowTip(Dictionary<string,object> state){
    object raw;var gsi=state.TryGetValue("gsi",out raw)?raw as Dictionary<string,object>:null;if(gsi==null)return;
    tipsEnabled=gsi.ContainsKey("enabled")&&Convert.ToBoolean(gsi["enabled"]);if(tipsOn!=null)tipsOn.Checked=tipsEnabled;
    SyncFeatures(gsi);
    /* Dota-2-Tipps: eigener Schalter im Companion; die Figur zeigt sie, wenn Dota zuletzt Daten geschickt hat. */
    if(gsi.ContainsKey("dotaActive")&&Convert.ToBoolean(gsi["dotaActive"]))tipsEnabled=true;
    watching=gsi.ContainsKey("quiet")&&Convert.ToBoolean(gsi["quiet"]);
    safeGameMoment=(gsi.ContainsKey("connected")&&Convert.ToBoolean(gsi["connected"])||gsi.ContainsKey("dotaActive")&&Convert.ToBoolean(gsi["dotaActive"]))&&!watching;
    if(watching)pendingTip=null;
    if(studioSuspended)return;
    /* Smoke-Bild (Nutzerwunsch 30.12.2026): der Dienst nennt, wie lange das schon gezeigte Bild noch stehen darf, auch nach
       Rundenstart. Ein nicht gezeigtes oder weggeklicktes Bild kommt dadurch nie zurück. Danach verschwindet es sofort. */
    object photoRaw;var photo=gsi.TryGetValue("photo",out photoRaw)?photoRaw as Dictionary<string,object>:null;
    bool shown=tip!=null&&!tip.IsDisposed&&tip.HasPhoto,held=shown&&photo!=null&&!busy&&tipsEnabled&&Convert.ToInt64(photo["id"])==photoTip;
    if(held)tip.HoldPhoto(Math.Min(30000,Convert.ToInt32(photo["ms"])),watching);else if(photoHeld&&shown)tip.Quiet();
    photoHeld=held;
    object liveRaw;var live=gsi.TryGetValue("live",out liveRaw)?liveRaw as Dictionary<string,object>:null;
    /* Neue Tipps haben Vorrang. Ein Tipp, der erst nach Rundenstart ankommt (quiet), verfällt statt verspätet zu erscheinen. */
    object tipRaw;var current=gsi.TryGetValue("tip",out tipRaw)?tipRaw as Dictionary<string,object>:null;
    if(current!=null){
      long id=Convert.ToInt64(current["id"]);
      if(id!=lastTip){
        lastTip=id;
        if(!busy&&tipsEnabled&&!watching&&Convert.ToInt64(current["age"])<=20000){ShowRealTip(gsi,current);return;}
      }
    }
    /* Live-Anzeigen je Phase: dieselbe stehende Sprechblase, nur der Wert ändert sich, keine neue Blase. Sie wartet, bis ein Tipp gelesen ist (8 s). */
    if(live!=null&&tipsEnabled&&!busy){
      bool free=tip==null||tip.IsDisposed||!tip.Visible||liveShowing||clock.Elapsed.TotalSeconds-tipShownAt>8;
      if(free&&!held&&pendingTip==null){
        string liveHeading=TipBubble.Live(Convert.ToString(live["heading"])??"TecMon",live.ContainsKey("kind")?Convert.ToString(live["kind"]):""),liveText=Convert.ToString(live["text"])??"",liveId=liveHeading+"|"+liveText;
        if(liveId!=liveKey||!liveShowing||tip==null||tip.IsDisposed||!tip.Visible){
          liveKey=liveId;liveShowing=true;if(tip==null||tip.IsDisposed)tip=CreateTip();tip.Compact=true;
          tip.Present(liveHeading,liveText,TipAnchor(),null,-2,false,true);
        }
      }
      return;
    }
    if(liveShowing){liveShowing=false;liveKey="";if(tip!=null&&!tip.IsDisposed)tip.Quiet();}
    if(watching&&!held){pendingTip=null;if(tip!=null&&!tip.IsDisposed)tip.Quiet();}
  }
  void ShowRealTip(Dictionary<string,object> gsi,Dictionary<string,object> current){
    object picture;current.TryGetValue("visual",out picture);
    long id=Convert.ToInt64(current["id"]),round=current.ContainsKey("round")?Convert.ToInt64(current["round"]):-1;
    string category=current.ContainsKey("category")?Convert.ToString(current["category"]):"";int after=category=="death"?Sad:category=="praise"?Star:category=="mindset"?Love:Happy;string title=TipBubble.Title(TipTitle(category)),text=Convert.ToString(current["text"])??"";var visualData=picture as Dictionary<string,object>;bool stack=FeatureOn(gsi,"stack");
    Action show=()=>{
      if(tip==null||tip.IsDisposed)tip=CreateTip();
      liveShowing=false;liveKey="";tipShownAt=clock.Elapsed.TotalSeconds;tip.Compact=false;
      /* Solange das Smoke-Bild stehen soll, kommen weitere Tipps der Kaufzeit darunter statt an seine Stelle. */
      tip.Present(title,text,TipAnchor(),visualData,round,stack||photoHeld&&tip.HasPhoto);
      if(tip.HasPhoto&&visualData!=null&&visualData.ContainsKey("type")&&Convert.ToString(visualData["type"])=="photo")photoTip=id;
      /* Mund bewegt sich ungefähr so lange, wie man zum Lesen braucht (höchstens 6 s), danach kurz ein Lächeln. */
      double now=clock.Elapsed.TotalSeconds;talkUntil=now+Math.Min(6,1.2+text.Length*0.045);happyUntil=talkUntil+1.1;afterTalk=after;
    };
    if(model==null||!animate||!Visible){show();return;}
    pendingTip=show;pendingSince=clock.Elapsed.TotalSeconds;
  }
  /* TecMon-Werte und Sprüche aus dem Companion (personality.mjs). */
  ToolStripMenuItem personality;bool petAsleep;long lastPetEvent=-1;double spinLeft;
  static readonly Dictionary<string,int> FaceNames=new Dictionary<string,int>{{"happy",Happy},{"laugh",Laugh},{"love",Love},{"star",Star},{"sleepy",Sleepy},{"surprised",Surprised},{"wink",Wink},{"sad",Sad},{"cool",Cool},{"angry",Angry},{"confused",Confused},{"tongue",Tongue},{"kiss",Kiss},{"dizzy",Dizzy}};
  static void StyleSubmenus(ToolStripItemCollection items){foreach(ToolStripItem item in items){var sub=item as ToolStripMenuItem;if(sub!=null&&sub.HasDropDownItems){TecMonMenu.Apply(sub.DropDown);StyleSubmenus(sub.DropDownItems);}}}
  ContextMenuStrip fullMenu;QuickMenu quick;ToolStripMenuItem movementItem,economyItem,topItem;string petMode="normal";
  /* HUAN ist ab 18: vor dem Einschalten einmal bestätigen lassen. */
  bool ConfirmHuan(){
    if(petMode=="huan")return true;
    return MessageBox.Show(this,UiText.Lines("HUAN-Modus (ab 18) einschalten?\n\nTecMon wird derb: Flüche und harter Trashtalk über dein Aim, deine Waffenwahl, dein Quiz-Wissen und deine Spielweise. Keine Beleidigungen von Menschen."),UiText.T("TecMon · HUAN-Modus (18+)"),MessageBoxButtons.YesNo,MessageBoxIcon.Warning)==DialogResult.Yes;
  }
  bool MenuOpen(){return (fullMenu!=null&&fullMenu.Visible)||(quick!=null&&!quick.IsDisposed&&quick.Visible);}
  void SetMotion(string mode){motionMode=mode;wandering=mode!="still";if(!wandering){spinLeft=0;yawVel=0;}nextTrick=clock.Elapsed.TotalSeconds+(mode=="hyper"?8:65);SyncDesktopMenu();SaveDesktop();}
  void OpenMenuBoxes(ToolStripDropDown menu,List<Rectangle> list){if(menu==null||!menu.Visible)return;list.Add(menu.Bounds);foreach(ToolStripItem item in menu.Items){var sub=item as ToolStripMenuItem;if(sub!=null&&sub.HasDropDownItems)OpenMenuBoxes(sub.DropDown,list);}}
  Rectangle[] MenuObstacles(){var list=new List<Rectangle>();if(panel!=null&&!panel.IsDisposed&&panel.Visible)list.Add(panel.Bounds);if(quick!=null&&!quick.IsDisposed&&quick.Visible)list.Add(quick.Bounds);OpenMenuBoxes(fullMenu,list);return list.ToArray();}
  Rectangle[] ChatObstacles(){var list=new List<Rectangle>(MenuObstacles());if(tip!=null&&!tip.IsDisposed&&tip.Visible)list.Add(tip.Bounds);return list.ToArray();}
  TipBubble CreateTip(bool mirrored=true){
    var bubble=new TipBubble();bubble.Avoid=MenuObstacles;
    if(mirrored){bubble.Mirror=new TipBubble();bubble.Mirror.Draggable=false;bubble.Mirror.Click+=(s,e)=>bubble.Quiet();bubble.MirrorAnchor=ExtraBubbleAnchor;bubble.Free=bubbleFree;bubble.FreePos=bubbleFreePos;bubble.Moved=p=>{bubbleFree=true;bubbleFreePos=p;SaveBubblePlace();};bubble.Shown=(h,t,r)=>Info().Note(h,t,r==-2);}
    else bubble.Draggable=false;
    bubble.SetLook(appearance);return bubble;
  }
  /* Freie Sprechblase (Nutzerwunsch 04.12.2026): Position bleibt in desktop.json (bubbleAnchor, bubblePos). */
  bool bubbleFree;Point? bubbleFreePos;
  async void SaveBubblePlace(){
    if(preview)return;
    string body=TecMon.Json.Serialize(new Dictionary<string,object>{{"bubbleAnchor",bubbleFree?"free":"figure"},{"bubblePos",bubbleFreePos.HasValue?(object)new Dictionary<string,object>{{"x",bubbleFreePos.Value.X},{"y",bubbleFreePos.Value.Y}}:null}});
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/desktop/settings",true,body));object d;if(result.TryGetValue("desktop",out d))desktopSignature=TecMon.Json.Serialize(d);}
    catch(Exception error){if(tray!=null)Balloon(4000,"TecMon",UiText.F("Position der Sprechblase nicht gespeichert: {0}",UiText.T(error.Message)),ToolTipIcon.Warning);}
  }
  static Point? Position(Dictionary<string,object> d,string key){object raw;var place=d.TryGetValue(key,out raw)?raw as Dictionary<string,object>:null;if(place==null||!place.ContainsKey("x")||!place.ContainsKey("y"))return null;try{return new Point(Convert.ToInt32(place["x"]),Convert.ToInt32(place["y"]));}catch{return null;}}
  /* Overlay-Feld: nimmt Meldungen immer auf, sichtbar nur mit infoPanel. */
  InfoOverlay info;bool infoEnabled;Point? infoPos;int infoLines=4;
  InfoOverlay Info(){
    if(info==null||info.IsDisposed){info=new InfoOverlay();info.SetLook(appearance);info.Anchor=infoPos;info.Lines=infoLines;info.Moved=p=>{infoPos=p;SaveInfoPlace();};}
    return info;
  }
  async void SaveInfoPlace(){
    if(preview||!infoPos.HasValue)return;
    string body=TecMon.Json.Serialize(new Dictionary<string,object>{{"infoPanelPos",new Dictionary<string,object>{{"x",infoPos.Value.X},{"y",infoPos.Value.Y}}}});
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/desktop/settings",true,body));object d;if(result.TryGetValue("desktop",out d))desktopSignature=TecMon.Json.Serialize(d);}
    catch(Exception error){if(tray!=null)Balloon(4000,"TecMon",UiText.F("Position des Overlay-Felds nicht gespeichert: {0}",UiText.T(error.Message)),ToolTipIcon.Warning);}
  }
  public async void SetInfoPanel(bool on){
    infoEnabled=on;
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/desktop/settings",true,on?"{\"infoPanel\":true}":"{\"infoPanel\":false}"));object d;if(result.TryGetValue("desktop",out d))desktopSignature=TecMon.Json.Serialize(d);}
    catch(Exception error){if(tray!=null)Balloon(4000,"TecMon",UiText.F("Overlay-Feld nicht gespeichert: {0}",UiText.T(error.Message)),ToolTipIcon.Warning);}
    if(info!=null&&!info.IsDisposed)info.Apply(infoEnabled&&!watching&&!studioSuspended);
  }
  static readonly Dictionary<string,string> StatsPhase=new Dictionary<string,string>{{"checking","Matchbestand prüfen"},{"downloading","Demo herunterladen"},{"analyzing","Stats auswerten"},{"saving","Auswertung speichern / Upload vormerken"},{"done","Auswertung abgeschlossen"},{"error","Auswertung fehlgeschlagen"}};
  /* Fortschritt der Stats-Auswertung im Browser (stats-progress-v1): nur feste Phasen und Zähler. */
  static List<InfoOverlay.Activity> Activities(Dictionary<string,object> state){
    var list=new List<InfoOverlay.Activity>();object raw;
    var stats=state.TryGetValue("statsActivity",out raw)?raw as System.Collections.IList:null;
    if(stats!=null)foreach(var item in stats){var a=item as Dictionary<string,object>;if(a==null)continue;
      string phase=Convert.ToString(a["phase"]);bool paused=a.ContainsKey("paused")&&Convert.ToBoolean(a["paused"]);int total=a.ContainsKey("total")?Convert.ToInt32(a["total"]):0,done=a.ContainsKey("completed")?Convert.ToInt32(a["completed"]):0;
      int percent=-1;if(!paused&&a.ContainsKey("percent")&&a["percent"]!=null){try{percent=(int)Math.Round(Convert.ToDouble(a["percent"],System.Globalization.CultureInfo.InvariantCulture));}catch{percent=-1;}}
      string name;if(!StatsPhase.TryGetValue(phase,out name))name="Auswertung";
      string text=paused?UiText.T("Keine Rückmeldung vom Browser. TecMon-Seite offen lassen."):UiText.T(name)+(total>0?" · "+done+"/"+total+" Matches":"");
      list.Add(new InfoOverlay.Activity{Title="CS2 · Stats",Text=text,Percent=percent,Error=phase=="error",Done=!paused&&phase=="done"});}
    var work=state.TryGetValue("work",out raw)?raw as Dictionary<string,object>:null;
    if(work!=null){string status=Convert.ToString(work["status"]);if(status!="done"&&status!="error"&&status!="")list.Add(new InfoOverlay.Activity{Title=UiText.T("Video"),Text=Convert.ToString(work["text"])??"",Percent=-1});}
    return list;
  }
  string statsKey="",statsShown;
  void ShowStatsActivity(Dictionary<string,object> state){
    if(studioSuspended||watching)return;
    var list=Activities(state).Where(a=>a.Title=="CS2 · Stats").ToList();
    object raw;var backlog=state.TryGetValue("backlog",out raw)?raw as Dictionary<string,object>:null;
    var opened=backlog!=null&&backlog.ContainsKey("opened")?backlog["opened"] as Dictionary<string,object>:null;
    string heading,text;bool sticky;string key;
    if(list.Count>0){var a=list[0];int step=a.Percent<0?-1:a.Percent/10;key="s|"+a.Text+"|"+step;heading=UiText.T(a.Error?"Stats · Fehler":a.Done?"Stats fertig":"Stats-Auswertung");text=a.Text+(a.Percent>=0&&!a.Error&&!a.Done?" · "+a.Percent+" %":"");sticky=!a.Error&&!a.Done;}
    else if(opened!=null){int count=Convert.ToInt32(opened["count"]);key="o|"+Convert.ToString(opened["id"]);heading=UiText.T("Stats hochladen");text=count==1?UiText.T("TecMon hat „Meine Stats“ auf tecmon.online geöffnet und wertet dein Match im Browser aus. Der Fortschritt erscheint hier."):UiText.F("TecMon hat „Meine Stats“ auf tecmon.online geöffnet und wertet {0} Matches im Browser aus. Der Fortschritt erscheint hier.",count);sticky=false;}
    else{
      /* Auswertung verschwunden ohne „fertig“/„Fehler“: nur die eigene stehende Stats-Blase schließen, keine neuere Meldung. */
      if(statsKey.StartsWith("s|")&&statsShown!=null&&tip!=null&&!tip.IsDisposed&&tip.Visible&&tip.NewestText==statsShown)tip.Quiet();
      statsKey="";statsShown=null;return;
    }
    if(key==statsKey)return;bool first=statsKey=="";statsKey=key;
    if(first&&list.Count>0&&list[0].Done)return;
    if(tip==null||tip.IsDisposed)tip=CreateTip();var area=Screen.PrimaryScreen.WorkingArea;
    tip.Compact=true;liveShowing=false;liveKey="";tip.Present(heading,text,Visible?TipAnchor():new Rectangle(area.Right-180,area.Bottom-205,144,164),null,-8,false,sticky);statsShown=sticky?tip.NewestText:null;
  }
  void UpdateInfo(Dictionary<string,object> state){
    if(preview)return;
    if(!infoEnabled){if(info!=null&&!info.IsDisposed&&info.Visible)info.Hide();return;}
    var box=Info();box.SetActivities(Activities(state));if(!liveShowing)box.ClearLive();
    box.Apply(!watching&&!studioSuspended);
  }
  /* Lösen ohne Ziehen: aktuelle Stelle der Blase übernehmen, sonst oben rechts auf dem Bildschirm der Figur. */
  public void FreeBubble(){if(!bubbleFreePos.HasValue&&tip!=null&&!tip.IsDisposed&&tip.Visible)bubbleFreePos=tip.Location;if(!bubbleFreePos.HasValue){var spot=Screen.FromRectangle(Bounds).WorkingArea;bubbleFreePos=new Point(spot.Right-560,spot.Top+40);}AttachBubble(true);}
  public void AttachBubble(bool free){bubbleFree=free&&bubbleFreePos.HasValue;if(!free)bubbleFreePos=null;if(tip!=null&&!tip.IsDisposed){tip.Free=bubbleFree;tip.FreePos=bubbleFreePos;tip.Relayout(FollowTipAnchor());}SaveBubblePlace();}
  /* Selbst markierte Spiele (Chat aller Spiele, Scoreboard) lösen den Sparmodus ebenso aus (PC-Test 13.12.2026). */
  readonly HashSet<string> chatApps=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  bool MarkedGame(string name){if(chatApps.Contains(name))return true;foreach(var key in scoreGames.Keys)if(string.Equals(key,name,StringComparison.OrdinalIgnoreCase))return true;return false;}
  /* Eigene Regel je Programm (Nutzerwunsch 17.12.2026): "exclude" = nie Spiel (Werkzeuge in Steam-Ordnern), "game" = immer. */
  readonly Dictionary<string,string> gameRules=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
  static readonly string[] KnownGames={"cs2","dota2","deadlock","citadel","wardogs","valorant-win64-shipping","r5apex","fortniteclient-win64-shipping","league of legends"};
  string lastGameName="",lastGameWhy="";
  string GameReason(int id,string name){
    string rule;if(gameRules.TryGetValue(name,out rule))return rule=="game"?"rule":"";
    if(KnownGames.Contains(name)||UnrealGame(name))return "list";if(MarkedGame(name))return "marked";
    if(GamePath(id))return "store";if(FullscreenGame(name))return "fullscreen";return "";
  }
  void UpdateGameSession(){
    bool running=false;gameForeground=false;
    try{int id;GetWindowThreadProcessId(GetForegroundWindow(),out id);if(id>0){string name=ProcName.Of(id).ToLowerInvariant();string why=GameReason(id,name);
        if(why!=""){gameProcess=id;gameForeground=true;lastGameName=name;lastGameWhy=why;}
        else if(id==gameProcess&&gameRules.ContainsKey(name))gameProcess=0;/* gerade ausgeschlossen: Sparmodus sofort beenden */}
      /* Läuft das Spiel noch? Nur Exit-Code mit begrenzten Leserechten: Process.HasExited warf bei Spielen mit
         Adminrechten, dann fiel der Sparmodus weg, sobald das Spiel nicht mehr vorn lag. */
      if(gameProcess>0)running=StillRunning(gameProcess);
    }catch{gameProcess=0;}
    SetGameSession(running);
  }
  [System.Runtime.InteropServices.DllImport("kernel32.dll",SetLastError=true)] static extern bool GetExitCodeProcess(IntPtr h,out int code);
  static bool StillRunning(int id){
    IntPtr h=OpenProcess(0x1000,false,id);
    if(h==IntPtr.Zero)return System.Runtime.InteropServices.Marshal.GetLastWin32Error()!=87;/* 87 = keine solche Prozess-ID */
    try{int code;return !GetExitCodeProcess(h,out code)||code==259;/* 259 = STILL_ACTIVE */}
    finally{CloseHandle(h);}
  }
  /* Unreal-Spiele heißen fast immer „<Name>-Win64-Shipping“ (Nutzer-PC 13.12.2026: Edge of Memories); nur der Prozessname zählt. */
  static bool UnrealGame(string name){return name.EndsWith("-win64-shipping")||name.EndsWith("-wingdk-shipping");}
  /* Manche Unreal-Spiele heißen ohne „-Shipping“ (Nutzer-PC 13.12.2026: SWZeroCompany.exe). Dann zählt der Exe-Pfad
     „\Binaries\Win64\“ bzw. „\Binaries\WinGDK\“ außer unter „\Engine\Binaries\“ (Editor, CrashReportClient); nur Lesen des Pfads mit PROCESS_QUERY_LIMITED_INFORMATION, einmal je Prozess-ID. */
  [System.Runtime.InteropServices.DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr OpenProcess(int access,bool inherit,int id);
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [System.Runtime.InteropServices.DllImport("kernel32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h,int flags,StringBuilder path,ref int size);
  /* Spiele aus den Spieleordnern der Stores (Nutzer-PC 17.12.2026: Dawn of War 4 lief ungebremst mit Mausblick, 116 %
     eines Kerns): Exe unter steamapps\common, Epic, GOG, Ubisoft, EA oder XboxGames, ohne Launcher, Absturzmelder,
     Installer und Hilfsprogramme. Gleiches Lesen des Pfads wie bei Unreal, einmal je Prozess-ID. */
  int gamePathId=-1;bool gamePathHit;
  bool GamePath(int id){
    if(id==gamePathId)return gamePathHit;gamePathId=id;string path=ImagePath(id);gamePathHit=UnrealExePath(path)||StoreGamePath(path);return gamePathHit;
  }
  static readonly string[] StoreRoots={"\\steamapps\\common\\","\\epic games\\","\\gog galaxy\\games\\","\\gog games\\","\\ubisoft game launcher\\games\\","\\ea games\\","\\xboxgames\\"};
  static readonly string[] NotGameDirs={"\\epic games\\launcher\\","\\_commonredist\\","\\steamworks shared\\","\\wallpaper_engine\\","\\steamvr\\","\\easyanticheat","\\battleye\\","\\redist","\\directx\\","\\installers\\","\\support\\",
    /* Werkzeuge, die bei Steam liegen (Nutzer-PC 17.12.2026): eigene Ausnahmen setzt man in den Einstellungen. */
    "\\crosshair","\\game chat translator\\","\\s&box","\\sbox","\\gamemaker","\\soundpad\\","\\blender\\","\\lossless scaling\\","\\fpsvr\\","\\aseprite\\","\\rpg maker","\\obs studio\\"};
  static readonly string[] NotGameNames={"launcher","crash","report","setup","install","redist","unins","update","patcher","wallpaper","helper","anticheat","be_service","eac","dxsetup","vc_redist","vcredist","webview","cefprocess","uploader","bugsplat","createdump","server","editor","config","settings"};
  internal static bool StoreGamePath(string path){
    if(string.IsNullOrEmpty(path))return false;string p=path.ToLowerInvariant().Replace('/','\\');
    if(!p.EndsWith(".exe"))return false;bool store=false;foreach(var r in StoreRoots)if(p.Contains(r)){store=true;break;}if(!store)return false;
    foreach(var d in NotGameDirs)if(p.Contains(d))return false;
    string file=p.Substring(p.LastIndexOf('\\')+1);foreach(var n in NotGameNames)if(file.Contains(n))return false;
    return true;
  }
  /* Spiel im exklusiven Vollbild (SHQueryUserNotificationState = 3) gilt immer als Spiel, außer Browser und Videoplayer. */
  static readonly HashSet<string> NotGameApps=new HashSet<string>(StringComparer.OrdinalIgnoreCase){"explorer","chrome","msedge","firefox","opera","brave","vivaldi","vlc","mpc-hc","mpc-hc64","mpc-be64","potplayermini64","wmplayer","video.ui","microsoft.media.player","powerpnt","obs64","tecmon companion"};
  internal static bool FullscreenGameApp(string name,int quns){return quns==3&&!string.IsNullOrEmpty(name)&&!NotGameApps.Contains(name);}
  bool FullscreenGame(string name){int quns;return SHQueryUserNotificationState(out quns)==0&&FullscreenGameApp(name,quns);}
  internal static bool UnrealExePath(string path){
    if(string.IsNullOrEmpty(path))return false;string p=path.ToLowerInvariant().Replace('/','\\');
    return p.EndsWith(".exe")&&!p.Contains("\\engine\\binaries\\")&&(p.Contains("\\binaries\\win64\\")||p.Contains("\\binaries\\wingdk\\"));
  }
  static string ImagePath(int id){
    IntPtr h=OpenProcess(0x1000,false,id);if(h==IntPtr.Zero)return null;
    try{var sb=new StringBuilder(1024);int n=sb.Capacity;return QueryFullProcessImageName(h,0,sb,ref n)?sb.ToString(0,n):null;}
    finally{CloseHandle(h);}
  }
  void SetGameSession(bool running){
    if(running==gameSession){animation.Interval=gameSession&&gameEconomy?50:15;return;}gameSession=running;animation.Interval=gameSession&&gameEconomy?50:15;frameKey="";drawnKey="";
    if(running&&gameEconomy){transformStage=1;transformSpeakAt=clock.Elapsed.TotalSeconds+0.3;}
    else {transformStage=0;transformSpeakAt=-1;}
  }
  void Transformation(double now){
    if(transformStage==0||!gameSession||!gameEconomy||now<transformSpeakAt||watching||(gameForeground&&!safeGameMoment)||busy||MenuOpen()||(panel!=null&&panel.Visible))return;
    if(tip==null||tip.IsDisposed)tip=CreateTip();
    if(transformStage==1){transformAt=now;if(animate&&motionMode!="still")spinLeft=360;tip.Compact=false;tip.Present(UiText.T("Verwandlung"),UiText.T("TecMon entwickelt sich zuuuuu …"),Bounds,null,-7,false);transformStage=2;transformSpeakAt=now+2.4;}
    else {string[] lines={"TecMon! Sorry, gleicher Typ. Aber jetzt ressourcenschonender. Deine FPS dürfen sich freuen.","TecMon. Keine neue Evolutionsstufe – nur weniger CPU-Hunger. Den Loot überlasse ich dir.","Immer noch TecMon! Gleicher Metallkopf, kleinerer Ressourcenhunger. Ich spare, du spielst."};tip.Present(UiText.T("Sparmodus aktiv"),UiText.T(lines[random.Next(lines.Length)]),Bounds,null,-7,false);transformStage=0;}
  }
  readonly Dictionary<string,Bitmap> paintFrames=new Dictionary<string,Bitmap>();
  FigureLook paintLook=new FigureLook();
  /* Bemalung, eigene Augen und 3D-Striche gehören zusammen an jede Darstellung der Figur. */
  internal void ApplyLook(FigureModel m){FigureSkinPackages.Apply(m);paintLook.ApplyTo(m);}
  bool paintActive,paintLoading,studioSuspended,studioRestoreVisible;
  protected override void SetVisibleCore(bool value){base.SetVisibleCore(value&&!studioSuspended);}
  void SuspendForStudio(bool active){if(active==studioSuspended)return;if(active){studioRestoreVisible=Visible;studioSuspended=true;ReleaseDrag();Hide();pendingTip=null;if(tip!=null)tip.Quiet();if(chatTip!=null)chatTip.Quiet();if(quick!=null&&!quick.IsDisposed)quick.Close();}else{studioSuspended=false;if(studioRestoreVisible&&!Disposing&&!IsDisposed){Show();frameKey="";drawnKey="";Render();}}}
  int paintRevision=-1,paintOpen=-1;FigurePaintStudio paintStudio;
  /* Kopie im selben Pixelformat: Render() liefert vormultipliziertes ARGB; new Bitmap(b) wandelt in ARGB um und rundet
     halbtransparente Kanten unter Windows anders (Selbsttest „3D-Darstellung nach Spielende verändert“). */
  static Bitmap CopyFrame(Bitmap b){var copy=new Bitmap(b.Width,b.Height,b.PixelFormat);using(var g=Graphics.FromImage(copy)){g.CompositingMode=System.Drawing.Drawing2D.CompositingMode.SourceCopy;g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;g.DrawImage(b,new Rectangle(0,0,b.Width,b.Height),0,0,b.Width,b.Height,GraphicsUnit.Pixel);}return copy;}
  void ClearPaintFrames(){foreach(var item in paintFrames.Values)item.Dispose();paintFrames.Clear();}
  async void ShowFigurePaint(Dictionary<string,object> state){
    if(paintLoading)return;
    try{
      object modelRaw;var modelState=state.TryGetValue("figureModel",out modelRaw)?modelRaw as Dictionary<string,object>:null;
      if(modelState!=null&&paintStudio!=null&&!paintStudio.IsDisposed&&Convert.ToString(modelState["id"])!=FigureModelSource.Active)return;
      if(modelState!=null&&FigureModelSource.Select(Convert.ToString(modelState["id"]))){
        if(figure!=null){figure.Dispose();figure=null;}if(figureFrame!=null){figureFrame.Dispose();figureFrame=null;}
        figureFailed=false;paintRevision=-1;modelRetryAt=0;paintLook=new FigureLook{BaseModel=FigureModelSource.Active};paintActive=false;ClearPaintFrames();frameKey="";drawnKey="";
      }
    }catch(Exception){return;}
    if(figure==null&&!figureLoading&&!figureFailed&&(highQuality||FigureModelSource.Active!="tecmon-original"))LoadFigure();
    object raw;var info=state.TryGetValue("figurePaint",out raw)?raw as Dictionary<string,object>:null;if(info==null||paintLoading)return;
    int revision=Convert.ToInt32(info["revision"]),open=Convert.ToInt32(info["open"]);
    if(revision==paintRevision&&open==paintOpen)return;
    paintLoading=true;
    try{
      if(revision!=paintRevision){var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/figure-paint",false));var next=FigureLook.Parse(data,true);if(next.BaseModel!=FigureModelSource.Active)return;await FigureSkinPackages.Ensure(next,async route=>await Request(route,false));paintLook=next;paintActive=Convert.ToBoolean(info["active"]);paintRevision=revision;ClearPaintFrames();if(figure!=null&&figure.BaseModel==paintLook.BaseModel)ApplyLook(figure);frameKey="";drawnKey="";LoadFigure();Render();}
      if(open!=paintOpen){bool first=paintOpen<0;paintOpen=open;/* Beim ersten Abgleich nur merken: ein Neustart der Figur öffnet das Studio nicht erneut. */if(!first&&open>0)OpenPaintStudio();}
    }catch(Exception error){if(tray!=null)Balloon(4000,"TecMon gestalten",error.Message,ToolTipIcon.Warning);}finally{paintLoading=false;}
  }
  bool studioOpening;
  async void OpenPaintStudio(){
    if(paintStudio!=null&&!paintStudio.IsDisposed){paintStudio.Show();paintStudio.Activate();return;}
    if(studioOpening)return;studioOpening=true;
    try{
      if(!FigureModelSource.Available){
        if(tray!=null&&!modelFetching)Balloon(4000,"TecMon gestalten","Das ausgewählte 3D-Modell wird geladen. Das Malstudio öffnet danach von selbst …",ToolTipIcon.Info);
        if(!await FetchModel(true))throw new Exception("3D-Modell fehlt.");
      }
      if(IsDisposed)return;
      if(!preview)await Request("/api/desktop/runtime",true,RuntimeJson(true));
      if(IsDisposed)return;
      paintStudio=new FigurePaintStudio(paintLook,async look=>{await Request("/api/figure-paint",true,TecMon.Json.Serialize(look));});
      paintStudio.PackRequest=async(route,post,body)=>await Request(route,post,body);
      paintStudio.ModelSelection=SelectStudioModel;
      paintStudio.FormClosed+=(s,e)=>{SuspendForStudio(false);menuHotkeyReported=-100;ReportMenuHotkey();};
      if(preview){paintStudio.StartPosition=FormStartPosition.Manual;paintStudio.ShowInTaskbar=false;paintStudio.Location=new Point(-30000,-30000);}
      SuspendForStudio(true);paintStudio.Show();
    }catch(Exception error){SuspendForStudio(false);menuHotkeyReported=-100;ReportMenuHotkey();if(tray!=null)Balloon(4000,"TecMon gestalten",error.Message,ToolTipIcon.Warning);}
    finally{studioOpening=false;}
  }
  async Task SelectStudioModel(string id,bool withFace){
    try{
      paintStudio=null;
      if(!preview)await Request("/api/desktop/runtime",true,RuntimeJson(false));
      await Request("/api/figure-model/select",true,TecMon.Json.Serialize(new {id=id,withFace=withFace}));
      var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/figure-paint",false));
      FigureModelSource.Select(id);paintLook=FigureLook.Parse(data,true);paintRevision=-1;
      if(figure!=null){figure.Dispose();figure=null;}figureFailed=false;ClearPaintFrames();frameKey="";drawnKey="";
    }finally{if(!IsDisposed)OpenPaintStudio();}
  }
  void OpenQuick(Point at){
    if(quick!=null&&!quick.IsDisposed)quick.Close();
    quick=BuildQuick(at);quick.Open(at);
    if(tip!=null&&tip.Visible&&quick.Bounds.IntersectsWith(tip.Bounds))quick.Location=DesktopMotion.BubbleSpot(Bounds,Screen.FromRectangle(Bounds).WorkingArea,quick.Size,new[]{tip.Bounds});
    if(tip!=null&&tip.Visible)tip.Raise();
  }
  /* Schnellmenü (Rechtsklick auf Figur oder Tray-Symbol): dieselben sechs Bereiche wie im Fenster (Videos stehen seit 13.12.2026 je Spiel unter Spiele) (MENU_AREAS in
     public/menu.js), je Bereich höchstens eine Direktaktion. In „Einfach“ und „Erweitert“ gleich, damit nichts verrutscht. */
  /* Sprache der Oberfläche (Nutzerwunsch 13.12.2026): Katalog der gewählten Sprache vom lokalen Dienst holen
     (/i18n/<sprache>.json, derselbe wie im Fenster). Fehlt er oder schlägt das fehl, bleibt alles deutsch. */
  /* Jeder Abgleich (auch ohne geänderte Einstellungen) ruft LoadLanguage(); schlägt das Laden fehl, bleibt es vorerst
     deutsch und wird nach LanguageRetrySeconds erneut versucht. */
  string languageWanted="de",languageFailed="";DateTime languageRetry=DateTime.MinValue;const int LanguageRetrySeconds=30;int languageRequest;
  // Jeder Wechsel der gewünschten Sprache macht ältere Anfragen ungültig (languageRequest), auch das Warten nach einem Fehler.
  async void LoadLanguage(string lang){
    if(lang==languageWanted)return;
    if(lang==languageFailed&&DateTime.UtcNow<languageRetry){if(languageWanted!=""){languageRequest++;languageWanted="";UiText.Use("de",null);}return;}
    int request=++languageRequest;languageWanted=lang;
    if(!UiText.Known(lang)||lang=="de"){UiText.Use("de",null);TrayText(trayNote);return;}
    try{var raw=await Request("/i18n/"+lang+".json",false);if(request!=languageRequest)return;UiText.Use(lang,TecMon.Json.Deserialize<Dictionary<string,object>>(raw));languageFailed="";TrayText(trayNote);}
    catch(Exception){if(request==languageRequest){UiText.Use("de",null);languageWanted="";languageFailed=lang;languageRetry=DateTime.UtcNow.AddSeconds(LanguageRetrySeconds);}}
  }
  public QuickMenu BuildQuick(Point at){
    var q=new QuickMenu();q.Status=(statusItem!=null?statusItem.Text:"")+(gameSession&&gameEconomy?" · sparsam":"");
    if(!Visible)q.Primary("Figur zeigen",()=>Show());
    q.Area("Start",offeredUpdate!=""?"Update "+offeredUpdate+" bereit":"Status und Auftrag",()=>OpenArea("start"));
    q.Area("Spiele",cs2Installed?"CS2, Dota 2, Deadlock, Videos":"Spiel hinzufügen, Videos",()=>OpenArea("games"));
    if(cs2Installed)q.Toggle("CS2-Rundentipps",()=>tipsEnabled,async()=>await ToggleTips());
    q.Area("Übersetzer","Alle Spiele, CS2-Chat, Overlay",()=>OpenArea("translator"));
    q.Toggle("Clip-Puffer",()=>clipsEnabled,async()=>await ToggleClips());
    if(clipsEnabled)q.Chips(new[]{"Clip jetzt speichern (Strg+Alt+T)"},new[]{"save"},()=>"",async v=>await SaveClip());
    q.Area("Anpassen",overlay!=null&&overlay.Wanted?"Fadenkreuz an":"TecMon, Fadenkreuz",()=>OpenArea("customize"));
    q.Area("TecMon","Level, Persönlichkeit, Minispiele, Quiz",()=>OpenArea("tecmon"));
    /* Bleibt offen: Witz und Trick erscheinen in der Sprechblase neben dem Menü. */
    q.Chips(new[]{"Witz","Trick","Anstupsen","Snack","Bemalen"},new[]{"joke","trick","poke","feed","paint"},()=>"",async v=>{if(v=="paint")OpenPaintStudio();else await PetAction(v);});
    /* Sprechblase lösen und Overlay-Feld (04.12.2026): im Schnellmenü erreichbar, das Rechtsklick und Tray zeigen. */
    q.Chips(new[]{"Blase an Figur","Blase frei"},new[]{"pet","free"},()=>bubbleFree?"free":"pet",v=>{if(v=="free")FreeBubble();else AttachBubble(false);});
    q.Toggle("Overlay-Feld mit Infos",()=>infoEnabled,()=>SetInfoPanel(!infoEnabled));
    q.Area("Einstellungen","Figur, Ansicht, Autostart",()=>OpenArea("settings"));
    q.Chips(new[]{"Stillstand","Chillig","Hyperaktiv"},new[]{"still","chill","hyper"},()=>motionMode,mode=>SetMotion(mode));
    q.Heading("");
    if(offeredUpdate!="")q.Footer("Update "+offeredUpdate+" installieren",async()=>await CheckUpdate(false),false);
    q.Primary("Alles öffnen",()=>OpenArea("start"));
    q.Footer("Companion beenden",async()=>await Quit(),true);
    return q;
  }
  void OpenArea(string area){OpenPanel("companion-page-"+area,"");}
  void OpenPanel(string id,string game){Show();if(panel==null||panel.IsDisposed||!panel.Visible)Toggle();if(panel!=null)panel.Jump(id,game);}
  /* Leerlauf-Sprüche: nur ohne Aufnahme, wach und ohne Spiel im Vordergrund; alle 4–7 Minuten, Fehler still. */
  double nextIdleChat=180;
  async void IdleChat(){
    if(studioSuspended||busy||petAsleep||MenuOpen()||clock.Elapsed.TotalSeconds<nextIdleChat)return;
    nextIdleChat=clock.Elapsed.TotalSeconds+240+random.Next(180);
    if(GameInFront()||ForegroundIs("dota2"))return;
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/pet/interact",true,"{\"action\":\"idle\"}"));var wrap=new Dictionary<string,object>();wrap["pet"]=result.ContainsKey("pet")?result["pet"]:null;ShowPet(wrap);}catch(Exception){}
  }
  static bool ForegroundIs(string name){try{int id;GetWindowThreadProcessId(GetForegroundWindow(),out id);if(id==0)return false;return ProcName.Of(id).Equals(name,StringComparison.OrdinalIgnoreCase);}catch(Exception){return false;}}
  async Task PetAction(string action){await PetRequest("/api/pet/interact","{\"action\":\""+action+"\"}");}
  async Task PetRequest(string route,string body){
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request(route,true,body));var wrap=new Dictionary<string,object>();wrap["pet"]=result.ContainsKey("pet")?result["pet"]:null;ShowPet(wrap);if(result.ContainsKey("games"))ShowGames(result);}
    catch(Exception error){if(tray!=null)Balloon(4000,"TecMon",error.Message,ToolTipIcon.Warning);}
  }
  /* Clips: Strg+Alt+T ueber RegisterHotKey. Das ist eine einzelne systemweite Taste, kein Mitlesen der Tastatur, und nimmt dem Spiel nicht den Fokus. */
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr window,int id,uint modifiers,uint key);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr window,int id);
  const int ClipHotkey=0x7C1;bool clipsEnabled,clipHotkey,savingClip;ToolStripMenuItem clipsOn;
  const int MenuHotkey=0x7C4;bool menuHotkeyRegistered;string menuHotkeySignature="";double menuHotkeyReported=-100;
  internal static bool MenuShortcut(string key,string modifier,out uint code,out uint flags){
    code=0;flags=0x4000;
    if(modifier=="Control")flags|=2;else if(modifier=="Alt")flags|=1;else if(modifier=="Shift")flags|=4;else if(modifier=="Win")flags|=8;else if(modifier!="none")return false;
    if(key=="none")return true;
    Keys parsed;bool allowed=(key.Length==1&&((key[0]>='A'&&key[0]<='Z')||(key[0]>='0'&&key[0]<='9')))||new[]{"F1","F2","F3","F4","F5","F6","F7","F8","F9","F10","F11","F12","Home","End","Insert","PageUp","PageDown","Pause"}.Contains(key);
    if(!allowed)return false;
    if(key.Length==1&&char.IsDigit(key[0])){code=(uint)key[0];return true;}
    if(!Enum.TryParse<Keys>(key,out parsed))return false;code=(uint)parsed;return true;
  }
  void UpdateMenuHotkey(){
    if(preview||!IsHandleCreated)return;string signature=menuKey+"/"+menuModifier;
    if(signature==menuHotkeySignature)return;
    if(menuHotkeyRegistered)UnregisterHotKey(Handle,MenuHotkey);menuHotkeyRegistered=false;menuHotkeySignature=signature;
    uint code,flags;if(MenuShortcut(menuKey,menuModifier,out code,out flags)&&code!=0)menuHotkeyRegistered=RegisterHotKey(Handle,MenuHotkey,flags,code);
    menuHotkeyReported=-100;
  }
  string RuntimeJson(bool studio){return TecMon.Json.Serialize(new Dictionary<string,object>{{"key",menuKey},{"modifier",menuModifier},{"registered",menuHotkeyRegistered},{"studio",studio},{"baseModel",FigureModelSource.Active}});}
  double fontsReported=-1000;
  /* Eigener Prozessoranteil (% eines Kerns) seit der letzten Meldung, für den Leistungstest. */
  double cpuLastAt=-1;TimeSpan cpuLast;double cpuPercent=-1;
  void MeasureCpu(){
    try{TimeSpan t;using(var me=System.Diagnostics.Process.GetCurrentProcess())t=me.TotalProcessorTime;double at=clock.Elapsed.TotalSeconds;
      if(cpuLastAt>=0&&at-cpuLastAt>0.5)cpuPercent=Math.Round((t-cpuLast).TotalSeconds/(at-cpuLastAt)*1000)/10;cpuLast=t;cpuLastAt=at;}catch(Exception){}
  }
  /*
   * Leistungstest (Nutzerwunsch 17.12.2026): Der Dienst stellt über /api/state eine Anfrage (perfTest.id). Die Figur rechnet
   * zwölf neue Haltungen wie beim Mausblick und meldet die Zeit je Haltung und ihren Prozessoranteil. Das sichtbare Bild
   * ändert sich nicht. Ohne Modell oder im „Low process“ meldet sie nur den Prozessoranteil.
   */
  long perfTestDone=-1;
  async void RunPerfTest(Dictionary<string,object> state){
    object raw;var p=state.TryGetValue("perfTest",out raw)?raw as Dictionary<string,object>:null;if(p==null||preview)return;
    long id;try{id=Convert.ToInt64(p["id"]);}catch(Exception){return;}if(id==perfTestDone)return;perfTestDone=id;
    MeasureCpu();var report=new Dictionary<string,object>{{"id",id},{"cpu",cpuPercent}};
    if(figure==null||!highQuality)report["model"]=false;
    else{const int n=12;var watch=System.Diagnostics.Stopwatch.StartNew();
      for(int i=0;i<n;i++)using(figure.Render(-30+i*5.5,(i%3)-1)){}
      watch.Stop();report["poseMs"]=watch.Elapsed.TotalMilliseconds/n;report["poses"]=n;}
    try{await Request("/api/performance/figure",true,TecMon.Json.Serialize(report));}catch{}
  }
  async void ReportMenuHotkey(){
    if(preview||clock.Elapsed.TotalSeconds-menuHotkeyReported<5)return;menuHotkeyReported=clock.Elapsed.TotalSeconds;
    MeasureCpu();
    var report=new Dictionary<string,object>{{"key",menuKey},{"modifier",menuModifier},{"registered",menuHotkeyRegistered},{"economy",gameSession&&gameEconomy},{"studio",studioSuspended},{"baseModel",FigureModelSource.Active},{"game",lastGameName},{"gameWhy",lastGameWhy},{"captureFailed",CaptureGuard.On&&CaptureGuard.Failed}};
    if(cpuPercent>=0)report["cpu"]=cpuPercent;
    /* Installierte Schriftarten (nur Namen) höchstens jede Minute, für die Auswahl der Chat-Schrift; der Dienst hält sie nur im Speicher. */
    if(clock.Elapsed.TotalSeconds-fontsReported>=60){fontsReported=clock.Elapsed.TotalSeconds;var names=new List<string>(ChatOverlay.InstalledFonts());names.Sort(StringComparer.OrdinalIgnoreCase);if(names.Count>600)names=names.GetRange(0,600);report["fonts"]=names;}
    try{await Request("/api/desktop/runtime",true,TecMon.Json.Serialize(report));}catch{}
  }
  protected override void OnHandleCreated(EventArgs e){base.OnHandleCreated(e);if(!preview){clipHotkey=RegisterHotKey(Handle,ClipHotkey,0x0001|0x0002|0x4000,(uint)Keys.T);UpdateMenuHotkey();}}
  protected override void OnHandleDestroyed(EventArgs e){if(menuHotkeyRegistered)UnregisterHotKey(Handle,MenuHotkey);menuHotkeyRegistered=false;menuHotkeySignature="";if(clipHotkey)UnregisterHotKey(Handle,ClipHotkey);clipHotkey=false;if(chatPickHotkey)UnregisterHotKey(Handle,ChatPickHotkey);chatPickHotkey=false;base.OnHandleDestroyed(e);}
  string lastOverlayRuntime="";double lastOverlayRuntimeAt=-100;CrosshairOverlay overlay;ChatOverlay chatOverlay;Point? chatAnchor,chatWindowAnchor;long lastChatMove=-1;
  Point? ChatAnchorFor(bool window){return window?chatWindowAnchor:chatAnchor;}
  void EnsureChatOverlay(){
    if(chatOverlay!=null)return;
    chatOverlay=new ChatOverlay();chatOverlay.SetSize(chatSize);chatOverlay.CreateControl();var ignored=chatOverlay.Handle;chatOverlay.Anchor=chatAnchor;
    chatOverlay.Moved=p=>{bool window=chatOverlay.Free;if(window)chatWindowAnchor=p;else chatAnchor=p;SaveDesktop();if(tray!=null&&!window)Balloon(3000,"TecMon","Position des Chat-Overlays gespeichert.",ToolTipIcon.Info);};
  }
  void MoveChatOverlay(){EnsureChatOverlay();if(chatOverlay.Moving)chatOverlay.StopMove(true);else chatOverlay.StartMove();}
  void ResetChatOverlay(){bool window=chatOverlay!=null&&chatOverlay.Free;if(window)chatWindowAnchor=null;else chatAnchor=null;if(chatOverlay!=null)chatOverlay.ResetPosition();SaveDesktop();}
  void ShowChat(Dictionary<string,object> state){
    object raw;var c=state.TryGetValue("chat",out raw)?raw as Dictionary<string,object>:null;
    bool on=c!=null&&c.ContainsKey("enabled")&&Convert.ToBoolean(c["enabled"]);
    long move=c!=null&&c.ContainsKey("move")?Convert.ToInt64(c["move"]):0;
    /* Knopf „Overlay verschieben“ auf der Companion-Seite: der Zähler steigt, die Figur startet das Verschieben. */
    bool moveNow=on&&lastChatMove>=0&&move>lastChatMove;lastChatMove=move; /* aus = Zähler nur merken, nicht verschieben */
    if(!on&&chatOverlay!=null&&chatOverlay.Moving)chatOverlay.StopMove(false); /* Chat ausgeschaltet: Verschieben ohne Speichern beenden */
    if(!on&&chatOverlay==null&&!moveNow)return;
    EnsureChatOverlay();
    if(moveNow)chatOverlay.StartMove();
    if(c!=null&&c.ContainsKey("look"))chatOverlay.SetLook(c["look"] as Dictionary<string,object>);
    chatOverlay.SetTargets(c==null||!c.ContainsKey("cs2")||Convert.ToBoolean(c["cs2"]),c!=null&&c.ContainsKey("apps")?c["apps"] as System.Collections.IList:null);
    chatOverlay.SetCovers(c!=null&&c.ContainsKey("covers")?c["covers"] as System.Collections.IList:null,c!=null&&c.ContainsKey("coverLines")?c["coverLines"] as System.Collections.IList:null,c!=null&&c.ContainsKey("coverLimit")?Convert.ToInt32(c["coverLimit"]):6);
    bool windowMode=c!=null&&c.ContainsKey("window")&&Convert.ToBoolean(c["window"]);
    /* Beim Wechsel zwischen Overlay und Chat-Fenster die jeweils eigene Position nehmen. */
    if(!chatOverlay.Moving&&!chatOverlay.Dragging&&chatOverlay.Anchor!=ChatAnchorFor(windowMode))chatOverlay.Anchor=ChatAnchorFor(windowMode);
    chatOverlay.Apply(on,c!=null&&c.ContainsKey("lines")?c["lines"] as System.Collections.IList:null,c!=null&&c.ContainsKey("header")?Convert.ToString(c["header"]):"",c!=null&&c.ContainsKey("warn")&&Convert.ToBoolean(c["warn"]),c!=null&&c.ContainsKey("window")&&Convert.ToBoolean(c["window"]));
    if(on&&c!=null)MentionSound(c.ContainsKey("lines")?c["lines"] as System.Collections.IList:null);
  }
  /* Ton bei Erwähnung des eigenen Namens (Chatregeln, Standard aus): je Nachricht höchstens einmal, nur Windows-Systemton. */
  long lastMentionId=-1;
  void MentionSound(System.Collections.IList lines){
    if(lines==null)return;if(lines.Count==0&&lastMentionId<0){lastMentionId=0;return;}long newest=lastMentionId;bool ring=false;
    foreach(object raw in lines){var d=raw as Dictionary<string,object>;if(d==null||!d.ContainsKey("id"))continue;
      long id;if(!long.TryParse(Convert.ToString(d["id"]),out id)||id<=lastMentionId)continue;
      if(id>newest)newest=id;if(d.ContainsKey("sound")&&Convert.ToBoolean(d["sound"]))ring=true;}
    /* Beim ersten Abruf nur merken, alte Zeilen klingeln nicht nach. */
    if(ring&&lastMentionId>=0)System.Media.SystemSounds.Exclamation.Play();
    lastMentionId=newest;
  }
  /* Chat in der Sprechblase (Nutzerwunsch 22.11.2026): eigene Blase neben der Figur, unabhängig von den Rundentipps und ihrem quiet,
     nimmt CS2 nie den Fokus (wie TipBubble). Nur fertig übersetzte Zeilen; jede Zeile nur einmal, mehrere stapeln sich. */
  TipBubble chatTip;long lastChatBubble=-1;ToolStripMenuItem chatBubbleItem;readonly List<string> chatBubbleLines=new List<string>();
  void ShowChatBubble(Dictionary<string,object> state){
    if(studioSuspended)return;
    object raw;var c=state.TryGetValue("chatBubble",out raw)?raw as Dictionary<string,object>:null;
    bool on=c!=null&&c.ContainsKey("enabled")&&Convert.ToBoolean(c["enabled"]);if(chatBubbleItem!=null)chatBubbleItem.Checked=on;
    if(!on){if(chatTip!=null&&!chatTip.IsDisposed)chatTip.Quiet();return;}
    if(busy)return;
    var lines=c.ContainsKey("lines")?c["lines"] as System.Collections.IList:null;if(lines==null)return;
    /* Eine Zeile je Nachricht: „[ALLE] Name (CT): Nachricht“ (Kennung vorn wie CS2, 09.12.2026), höchstens 4 Zeilen in einer Blase. */
    int added=0,letters=0;
    foreach(var item in lines){
      var line=item as Dictionary<string,object>;if(line==null)continue;
      long id=Convert.ToInt64(line["id"]);if(id<=lastChatBubble)continue;lastChatBubble=id;
      string name=Convert.ToString(line["name"])??"",text=Convert.ToString(line["text"])??"";if(text=="")continue;
      string channel=line.ContainsKey("channel")?Convert.ToString(line["channel"]):"",team=line.ContainsKey("team")?Convert.ToString(line["team"]):"";
      string rule=line.ContainsKey("tag")?Convert.ToString(line["tag"]):"";
      chatBubbleLines.Add((channel=="screen"?(rule.Length>0?"["+rule+"] ":""):"["+ChatOverlay.ChatTag(channel)+"] ")+name+(team=="ct"?" (CT)":team=="t"?" (T)":"")+(line.ContainsKey("dead")&&Convert.ToBoolean(line["dead"])?" †":"")+": "+text);
      added++;letters+=text.Length;
    }
    if(added==0)return;
    /* Ist die Blase schon verschwunden, beginnt sie neu nur mit den neuen Zeilen. */
    if(chatTip==null||chatTip.IsDisposed||!chatTip.Visible)chatBubbleLines.RemoveRange(0,chatBubbleLines.Count-added);
    while(chatBubbleLines.Count>4)chatBubbleLines.RemoveAt(0);
    if(chatTip==null||chatTip.IsDisposed){chatTip=CreateTip(false);chatTip.Avoid=ChatObstacles;}chatTip.Compact=true;
    var area=Screen.PrimaryScreen.WorkingArea;Rectangle anchor=Visible?Bounds:new Rectangle(area.Right-180,area.Bottom-205,144,164);
    if(tip!=null&&!tip.IsDisposed&&tip.Visible)anchor=new Rectangle(anchor.Left,tip.Top-anchor.Height/2-90,anchor.Width,anchor.Height);
    chatTip.Present("TecMon Chat",string.Join("\n",chatBubbleLines.ToArray()),anchor,null,-5,false);
    double now=clock.Elapsed.TotalSeconds;talkUntil=Math.Max(talkUntil,now+Math.Min(4,1+letters*0.04));
  }
  void ShowOverlay(Dictionary<string,object> state){
    object raw;var o=state.TryGetValue("overlay",out raw)?raw as Dictionary<string,object>:null;
    bool on=o!=null&&o.ContainsKey("enabled")&&Convert.ToBoolean(o["enabled"]);
    if(!on&&overlay==null)return;
    if(overlay==null){overlay=new CrosshairOverlay();overlay.CreateControl();var ignored=overlay.Handle;}
    overlay.Runtime=async(paused,hotkey)=>{string next=(paused?"1":"0")+(hotkey?"1":"0");if(next==lastOverlayRuntime&&clock.Elapsed.TotalSeconds-lastOverlayRuntimeAt<4)return;try{await Request("/api/crosshair/runtime",true,"{\"paused\":"+(paused?"true":"false")+",\"hotkey\":"+(hotkey?"true":"false")+"}");lastOverlayRuntime=next;lastOverlayRuntimeAt=clock.Elapsed.TotalSeconds;}catch{}};
    overlay.GunQuery=async()=>{var r=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/crosshair/gun",true,"{}"));object g;return r!=null&&r.TryGetValue("gun",out g)&&g!=null?Convert.ToString(g):"";};
    overlay.Apply(on,o!=null&&o.ContainsKey("crosshair")?o["crosshair"] as Dictionary<string,object>:null,o);
  }
  /* Chat-Übersetzer für alle Spiele: Strg+Alt+C (nur angemeldet, solange er an ist) oder der Knopf auf der Companion-Seite
     öffnet den Bereichswähler über dem Spiel im Vordergrund. Kein Tastatur-Hook; gespeichert wird nur das Rechteck. */
  const int ChatPickHotkey=0x7C5;bool chatPickHotkey,chatPickWarned,pickingChat;long lastChatPick=-1;
  void ShowScreenChat(Dictionary<string,object> state){
    object raw;var sc=state.TryGetValue("screenChat",out raw)?raw as Dictionary<string,object>:null;
    bool on=sc!=null&&sc.ContainsKey("enabled")&&Convert.ToBoolean(sc["enabled"]);
    long pick=sc!=null&&sc.ContainsKey("pick")?Convert.ToInt64(sc["pick"]):0;
    chatApps.Clear();object appList;if(on&&sc.TryGetValue("apps",out appList)&&appList is System.Collections.IEnumerable&&!(appList is string))foreach(var a in (System.Collections.IEnumerable)appList){string n=Convert.ToString(a);if(n.Length>0)chatApps.Add(n);}
    if(preview||!IsHandleCreated)return;
    if(on&&!chatPickHotkey){chatPickHotkey=RegisterHotKey(Handle,ChatPickHotkey,0x0001|0x0002|0x4000,(uint)Keys.C);
      /* Belegt ein anderes Programm Strg+Alt+C, einmal sichtbar melden statt still nichts zu tun. */
      if(!chatPickHotkey&&!chatPickWarned&&tray!=null){chatPickWarned=true;Balloon(8000,"TecMon Chat","Strg+Alt+C ist schon von einem anderen Programm belegt. Chatbereich über den Knopf „Chatbereich markieren“ wählen (danach 5 Sekunden Zeit, ins Spiel zu wechseln).",ToolTipIcon.Warning);}}
    else if(!on&&chatPickHotkey){UnregisterHotKey(Handle,ChatPickHotkey);chatPickHotkey=false;}
    bool now=lastChatPick>=0&&pick>lastChatPick;lastChatPick=pick;
    if(now){var ignored=PickChatRegion(true);}
  }
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
  [System.Runtime.InteropServices.DllImport("user32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode)] static extern int GetWindowText(IntPtr window,StringBuilder text,int max);
  [System.Runtime.InteropServices.DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
  [System.Runtime.InteropServices.DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window,int attribute,out int value,int size);
  /* Windows-Oberflaechen (Suche, Startmenue) und unsichtbare (cloaked) Fenster sind kein Spiel (PC-Test 13.12.2026:
     die versteckte Suche hatte den Fokus und wurde als Spiel eingetragen). */
  static readonly string[] ShellHosts={"searchhost","searchapp","startmenuexperiencehost","shellexperiencehost","textinputhost","lockapp","applicationframehost"};
  static bool NotAGame(IntPtr window,string app){
    if(Array.IndexOf(ShellHosts,app.ToLowerInvariant())>=0)return true;
    try{int cloaked;if(DwmGetWindowAttribute(window,14,out cloaked,4)==0&&cloaked!=0)return true;}catch(Exception){}
    try{var b=Screen.FromHandle(window).Bounds;if(b.Width<=0||b.Height<=0)return true;}catch(Exception){return true;}
    return false;
  }
  async Task PickChatRegion(bool wait){
    if(pickingChat)return;pickingChat=true;
    try{
      if(wait){if(tray!=null)Balloon(4000,"TecMon Chat","Wechsle jetzt ins Spiel. In 5 Sekunden markierst du den Chat.",ToolTipIcon.Info);await Task.Delay(5000);}
      IntPtr game=GetForegroundWindow();int id;GetWindowThreadProcessId(game,out id);string app="";
      if(id>0)try{using(var p=Process.GetProcessById(id))app=p.ProcessName;}catch(Exception){}
      if(id==Process.GetCurrentProcess().Id||app.Length==0||NotAGame(game,app)){if(tray!=null)Balloon(5000,"TecMon Chat","Kein Spiel im Vordergrund. Erst ins Spiel klicken, dann Strg+Alt+C drücken.",ToolTipIcon.Warning);return;}
      /* Exklusives Vollbild: Windows zeigt dann keine fremden Fenster ueber dem Spiel, der Waehler bliebe unsichtbar. */
      int quns;if(SHQueryUserNotificationState(out quns)==0&&quns==3){if(tray!=null)Balloon(8000,"TecMon Chat","Das Spiel läuft im exklusiven Vollbild. Darüber kann Windows den Rahmen nicht zeigen. Im Spiel auf „Randloses Fenster“ oder „Fenster-Vollbild“ stellen, dann Strg+Alt+C.",ToolTipIcon.Warning);return;}
      var title=new StringBuilder(128);GetWindowText(game,title,128);
      var screen=Screen.FromHandle(game).Bounds;Rectangle chosen;Rectangle current=Rectangle.Empty;
      /* Vorhandenen Bereich dieses Spiels zum Nachziehen anzeigen. */
      try{
        var info=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/screen-chat",false));
        var sc=info["screen"] as Dictionary<string,object>;var list=sc!=null?sc["profiles"] as System.Collections.ArrayList:null;
        if(list!=null)foreach(var item in list){var p=item as Dictionary<string,object>;if(p==null||Convert.ToString(p["app"])!=app.ToLowerInvariant())continue;
          var r=p["region"] as Dictionary<string,object>;if(r==null)continue;
          current=new Rectangle(screen.X+(int)(Convert.ToInt64(r["x"])*screen.Width/10000),screen.Y+(int)(Convert.ToInt64(r["y"])*screen.Height/10000),(int)(Convert.ToInt64(r["w"])*screen.Width/10000),(int)(Convert.ToInt64(r["h"])*screen.Height/10000));}
      }catch(Exception){}
      using(var picker=new ChatRegionPicker(screen,current)){picker.ShowDialog();chosen=picker.Chosen;}
      SetForegroundWindow(game);
      if(chosen.Width<=0||chosen.Height<=0)return;
      var region=new Dictionary<string,object>{{"x",(chosen.X-screen.X)*10000L/screen.Width},{"y",(chosen.Y-screen.Y)*10000L/screen.Height},{"w",chosen.Width*10000L/screen.Width},{"h",chosen.Height*10000L/screen.Height}};
      var body=TecMon.Json.Serialize(new Dictionary<string,object>{{"app",app},{"label",title.ToString().Trim()},{"region",region}});
      var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/screen-chat/region",true,body));
      if(tray!=null)Balloon(4000,"TecMon Chat",Convert.ToString(result["message"]),ToolTipIcon.Info);
    }
    catch(Exception error){if(tray!=null)Balloon(6000,"TecMon Chat",error.Message,ToolTipIcon.Warning);}
    finally{pickingChat=false;}
  }
  /* Scoreboard fuer alle Spiele (Nutzerentscheid 12.12.2026): nur die eine eingestellte Taste des Spiels im Vordergrund,
     per GetAsyncKeyState, nur solange eingeschaltet und bestaetigt. Kein Hook, keine Eingaben ans Spiel. Fotos per GDI in den
     Arbeitsordner, der Dienst liest nur die eigene Zeile und loescht sie sofort. Rueckmeldung nur als Windows-Hinweis. */
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
  System.Windows.Forms.Timer scoreKeyTimer;string scoreProfileDir="";
  int scoreHold=300,scoreCooldown=15,scoreShots=3;long lastScorePick=-1;bool capturingGameScore,pickingScoreGame,scoreWasDown,scoreToggled;
  long scoreDownSince,scoreNextAllowed;int scorePid;
  /* Stopwatch statt Environment.TickCount: laeuft nicht nach 24,9 Tagen ueber. +1, weil 0 „nicht gedrueckt“ heisst. */
  static readonly Stopwatch scoreClock=Stopwatch.StartNew();string scorePidName="";
  readonly Dictionary<string,int[]> scoreGames=new Dictionary<string,int[]>();
  void ShowGameScoreboard(Dictionary<string,object> state){
    object raw;var gs=state.TryGetValue("gameScoreboard",out raw)?raw as Dictionary<string,object>:null;
    if(preview||!IsHandleCreated||gs==null)return;
    bool on=gs.ContainsKey("enabled")&&Convert.ToBoolean(gs["enabled"]);
    long pick=gs.ContainsKey("pick")?Convert.ToInt64(gs["pick"]):0;
    bool now=lastScorePick>=0&&pick>lastScorePick;lastScorePick=pick;
    if(now){var ignored=PickScoreGame();}
    scoreGames.Clear();
    if(on){
      if(gs.ContainsKey("hold"))scoreHold=Convert.ToInt32(gs["hold"]);
      if(gs.ContainsKey("cooldown"))scoreCooldown=Convert.ToInt32(gs["cooldown"]);
      if(gs.ContainsKey("shots"))scoreShots=Math.Max(1,Math.Min(3,Convert.ToInt32(gs["shots"])));
      var list=gs.ContainsKey("games")?gs["games"] as System.Collections.ArrayList:null;
      if(list!=null)foreach(var item in list){var g=item as Dictionary<string,object>;if(g==null)continue;
        int vk=Convert.ToInt32(g["vk"]);if(vk<=0||vk>0xFE)continue;
        scoreGames[Convert.ToString(g["app"])]=new[]{vk,Convert.ToString(g["mode"])=="toggle"?1:0};}
    }
    if(scoreGames.Count>0){
      if(scoreProfileDir.Length==0)try{var config=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(TecMon.Root,"installation.json")));if(config.ContainsKey("profileDir"))scoreProfileDir=Convert.ToString(config["profileDir"]);}catch(Exception){}
      if(scoreKeyTimer==null){scoreKeyTimer=new System.Windows.Forms.Timer();scoreKeyTimer.Interval=60;scoreKeyTimer.Tick+=(s,e)=>ScoreKeyTick();}
      if(!scoreKeyTimer.Enabled)scoreKeyTimer.Start();
    }
    else if(scoreKeyTimer!=null&&scoreKeyTimer.Enabled){scoreKeyTimer.Stop();scoreWasDown=false;scoreToggled=false;scoreDownSince=0;}
  }
  string ForegroundApp(out IntPtr window){
    window=GetForegroundWindow();int id;GetWindowThreadProcessId(window,out id);
    if(id<=0)return "";
    if(id!=scorePid){scorePid=id;scorePidName="";try{using(var p=Process.GetProcessById(id))scorePidName=p.ProcessName.ToLowerInvariant();}catch(Exception){}}
    return scorePidName;
  }
  void ScoreKeyTick(){
    if(capturingGameScore||scoreProfileDir.Length==0)return;
    IntPtr window;string app=ForegroundApp(out window);int[] game;
    if(app.Length==0||!scoreGames.TryGetValue(app,out game)){scoreWasDown=false;scoreToggled=false;scoreDownSince=0;return;}
    bool down=(GetAsyncKeyState(game[0])&0x8000)!=0;long t=scoreClock.ElapsedMilliseconds+1;
    bool toggle=game[1]==1;bool start=false;
    if(toggle){if(down&&!scoreWasDown){scoreToggled=!scoreToggled;start=scoreToggled;}}
    else if(down){if(scoreDownSince==0)scoreDownSince=t;else if(t-scoreDownSince>=scoreHold&&scoreDownSince>0){start=true;scoreDownSince=-1;}}
    else scoreDownSince=0;
    scoreWasDown=down;
    if(start&&t>=scoreNextAllowed){scoreNextAllowed=t+scoreCooldown*1000L;var ignored=CaptureGameScore(app,window,game[0],toggle);}
  }
  async Task CaptureGameScore(string app,IntPtr window,int vk,bool toggle){
    capturingGameScore=true;string work=null;
    try{
      /* Beim Umschalten erst die Einblendung abwarten. */
      if(toggle)await Task.Delay(scoreHold);
      var prepared=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/game-scoreboard/prepare",true,TecMon.Json.Serialize(new Dictionary<string,object>{{"app",app}})));
      string folder=Convert.ToString(prepared["folder"]);
      if(!System.Text.RegularExpressions.Regex.IsMatch(folder,"^foto-[0-9a-f-]{36}$"))return;
      work=Path.Combine(scoreProfileDir,"scoreboard",folder);
      var bounds=Screen.FromHandle(window).Bounds;int taken=0;
      for(int i=0;i<scoreShots;i++){
        if(i>0)await Task.Delay(450);
        /* Vor jedem Foto: Taste beim Halten noch gedrueckt und dasselbe Fenster vorn. */
        if(!toggle&&(GetAsyncKeyState(vk)&0x8000)==0)break;
        if(GetForegroundWindow()!=window)break;
        string file=Path.Combine(work,"foto"+(i+1).ToString("00")+".png");
        await Task.Run(()=>{using(var shot=new Bitmap(bounds.Width,bounds.Height)){using(var g=Graphics.FromImage(shot))g.CopyFromScreen(bounds.X,bounds.Y,0,0,bounds.Size);shot.Save(file,System.Drawing.Imaging.ImageFormat.Png);}});
        taken++;
      }
      if(taken==0)return;
      var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/game-scoreboard/read",true,TecMon.Json.Serialize(new Dictionary<string,object>{{"app",app},{"folder",folder}})));
      if(tray!=null)Balloon(4000,"TecMon Scoreboard",Convert.ToString(result["message"]),ToolTipIcon.Info);
    }
    catch(Exception){/* Kein Scoreboard erkannt oder Taste nur kurz: still bleiben, die Seite zeigt den letzten Fehler. */}
    finally{
      /* Der Dienst loescht den Ordner beim Lesen; bei Abbruch, Fehler oder ohne Fotos raeumt die Figur selbst auf. */
      if(work!=null)try{if(Directory.Exists(work))Directory.Delete(work,true);}catch(Exception){}
      capturingGameScore=false;
    }
  }
  async Task PickScoreGame(){
    if(pickingScoreGame)return;pickingScoreGame=true;
    try{
      if(tray!=null)Balloon(4000,"TecMon Scoreboard","Wechsle jetzt ins Spiel. In 5 Sekunden trägt TecMon es ein.",ToolTipIcon.Info);
      await Task.Delay(5000);
      IntPtr game=GetForegroundWindow();int id;GetWindowThreadProcessId(game,out id);string app="";
      if(id>0)try{using(var p=Process.GetProcessById(id))app=p.ProcessName;}catch(Exception){}
      if(id==Process.GetCurrentProcess().Id||app.Length==0||NotAGame(game,app)){if(tray!=null)Balloon(5000,"TecMon Scoreboard","Kein Spiel im Vordergrund erkannt. Erst ins Spiel klicken.",ToolTipIcon.Warning);return;}
      var title=new StringBuilder(128);GetWindowText(game,title,128);
      var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/game-scoreboard/game",true,TecMon.Json.Serialize(new Dictionary<string,object>{{"app",app},{"label",title.ToString().Trim()}})));
      if(tray!=null)Balloon(4000,"TecMon Scoreboard",Convert.ToString(result["message"]),ToolTipIcon.Info);
    }
    catch(Exception error){if(tray!=null)Balloon(6000,"TecMon Scoreboard",error.Message,ToolTipIcon.Warning);}
    finally{pickingScoreGame=false;}
  }
  void ShowClips(Dictionary<string,object> state){object raw;var clips=state.TryGetValue("clips",out raw)?raw as Dictionary<string,object>:null;if(clips==null)return;clipsEnabled=clips.ContainsKey("recording")&&Convert.ToBoolean(clips["recording"]);if(clipsOn!=null)clipsOn.Checked=clipsEnabled;}
  /* Highlight-Video nach dem Match: Frage erst, wenn CS2 geschlossen ist (der Companion prueft das), daher darf ein Dialog erscheinen. */
  bool autoEnabled,autoAsking;string autoOffer="",autoRun="",autoStatus="";ToolStripMenuItem autoOn;
  void ShowAuto(Dictionary<string,object> state){
    object raw;var auto=state.TryGetValue("auto",out raw)?raw as Dictionary<string,object>:null;if(auto==null)return;
    autoEnabled=auto.ContainsKey("enabled")&&Convert.ToBoolean(auto["enabled"]);if(autoOn!=null)autoOn.Checked=autoEnabled;
    var offer=auto.ContainsKey("offer")?auto["offer"] as Dictionary<string,object>:null;
    if(offer!=null&&!autoAsking&&Convert.ToString(offer["id"])!=autoOffer){autoOffer=Convert.ToString(offer["id"]);string id=autoOffer,map=Convert.ToString(offer["map"]);BeginInvoke(new Action(async()=>await AskAuto(id,map)));}
    var run=auto.ContainsKey("run")?auto["run"] as Dictionary<string,object>:null;if(run==null||tray==null)return;
    string runId=Convert.ToString(run["id"]),status=Convert.ToString(run["status"]);if(runId==autoRun&&status==autoStatus)return;autoRun=runId;autoStatus=status;
    if(status=="ready")Balloon(6000,"TecMon Highlights","Demo geladen. Die TecMon-Seite öffnet sich und erstellt das Video.",ToolTipIcon.Info);
    else if(status=="error")Balloon(8000,"TecMon Highlights",Convert.ToString(run["error"]),ToolTipIcon.Warning);
  }
  /* Eigenes TecMon-Fenster statt Windows-Dialog: nimmt CS2 keinen Fokus. */
  AutoPrompt autoPrompt;
  Task AskAuto(string id,string map){
    if(autoPrompt!=null&&!autoPrompt.IsDisposed)autoPrompt.Close();
    autoAsking=true;autoPrompt=new AutoPrompt(map);
    autoPrompt.Answered=async yes=>{
      try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/auto/answer",true,"{\"id\":\""+id+"\",\"yes\":"+(yes?"true":"false")+"}"));if(tray!=null)Balloon(5000,"TecMon Highlights",Convert.ToString(result["message"]),ToolTipIcon.Info);}
      catch(Exception error){if(tray!=null)Balloon(6000,"TecMon Highlights",error.Message,ToolTipIcon.Warning);}
    };
    autoPrompt.FormClosed+=(s,e)=>{autoAsking=false;};
    autoPrompt.Show();
    return Task.FromResult(0);
  }
  async Task ToggleAuto(){
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/auto/settings",true,autoEnabled?"{\"enabled\":false}":"{\"enabled\":true}"));autoEnabled=!autoEnabled;if(autoOn!=null)autoOn.Checked=autoEnabled;if(tray!=null)Balloon(6000,"TecMon Highlights",Convert.ToString(result["message"]),ToolTipIcon.Info);}
    catch(Exception error){MessageBox.Show(UiText.Lines("Automatisches Highlight-Video konnte nicht umgeschaltet werden.\n\n"+error.Message),"TecMon");}
  }
  /* „Stats hochladen?“ beim Schließen von CS2 (recent-matches-v1): der Companion fragt erst, wenn CS2 zu ist. */
  bool backlogAsk=true,backlogAsking;string backlogOffer="";ToolStripMenuItem backlogOn;AutoPrompt backlogPrompt;
  void ShowBacklog(Dictionary<string,object> state){
    object raw;var backlog=state.TryGetValue("backlog",out raw)?raw as Dictionary<string,object>:null;if(backlog==null)return;
    backlogAsk=backlog.ContainsKey("ask")&&Convert.ToBoolean(backlog["ask"]);if(backlogOn!=null)backlogOn.Checked=backlogAsk;
    var offer=backlog.ContainsKey("offer")?backlog["offer"] as Dictionary<string,object>:null;
    if(offer==null||backlogAsking||autoAsking||Convert.ToString(offer["id"])==backlogOffer)return;
    backlogOffer=Convert.ToString(offer["id"]);string id=backlogOffer;int count=Convert.ToInt32(offer["count"]);
    BeginInvoke(new Action(()=>AskBacklog(id,count)));
  }
  void AskBacklog(string id,int count){
    if(backlogPrompt!=null&&!backlogPrompt.IsDisposed)backlogPrompt.Close();
    string what=count==1?UiText.T("1 Match ist noch nicht ausgewertet. TecMon öffnet tecmon.online, wertet es im Browser aus und lädt nur die Zahlen hoch."):UiText.F("{0} Matches sind noch nicht ausgewertet. TecMon öffnet tecmon.online, wertet sie im Browser aus und lädt nur die Zahlen hoch.",count);
    backlogAsking=true;backlogPrompt=new AutoPrompt("","TECMON · STATS","Stats hochladen?",what,"Ja, hochladen");
    backlogPrompt.Answered=async yes=>{
      try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/backlog/answer",true,"{\"id\":\""+id+"\",\"yes\":"+(yes?"true":"false")+"}"));if(tray!=null)Balloon(5000,"TecMon Stats",Convert.ToString(result["message"]),ToolTipIcon.Info);}
      catch(Exception error){if(tray!=null)Balloon(6000,"TecMon Stats",error.Message,ToolTipIcon.Warning);}
    };
    backlogPrompt.FormClosed+=(s,e)=>{backlogAsking=false;};
    backlogPrompt.Show();
  }
  async Task OpenBacklog(){
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/backlog/open",true,"{}"));if(tray!=null)Balloon(5000,"TecMon Stats",Convert.ToString(result["message"]),ToolTipIcon.Info);}
    catch(Exception error){if(tray!=null)Balloon(6000,"TecMon Stats",error.Message,ToolTipIcon.Warning);}
  }
  async Task ToggleBacklog(){
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/backlog/settings",true,backlogAsk?"{\"ask\":false}":"{\"ask\":true}"));backlogAsk=!backlogAsk;if(backlogOn!=null)backlogOn.Checked=backlogAsk;if(tray!=null)Balloon(6000,"TecMon Stats",Convert.ToString(result["message"]),ToolTipIcon.Info);}
    catch(Exception error){if(tray!=null)Balloon(6000,"TecMon Stats",error.Message,ToolTipIcon.Warning);}
  }
  async Task ToggleClips(){
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/clips/settings",true,clipsEnabled?"{\"enabled\":false}":"{\"enabled\":true}"));clipsEnabled=!clipsEnabled;if(clipsOn!=null)clipsOn.Checked=clipsEnabled;if(tray!=null)Balloon(5000,"TecMon Clips",Convert.ToString(result["message"]),ToolTipIcon.Info);}
    catch(Exception error){MessageBox.Show(UiText.Lines("Clip-Puffer konnte nicht umgeschaltet werden.\n\n"+error.Message),"TecMon");}
  }
  /* Rueckmeldung nur als Windows-Hinweis: kein Fenster, kein Fokuswechsel im Spiel. */
  async Task SaveClip(){
    if(savingClip)return;savingClip=true;
    try{var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/clips/save",true));if(tray!=null)Balloon(3000,"TecMon Clips",Convert.ToString(result["message"]),ToolTipIcon.Info);}
    catch(Exception error){if(tray!=null)Balloon(4000,"TecMon Clips",error.Message,ToolTipIcon.Warning);}
    finally{savingClip=false;}
  }
  bool cs2Installed=true;ToolStripMenuItem cs2Item,cs2Install;
  /* Spiel-Pakete: entfernte Spiele verschwinden aus dem Menü. */
  void ShowGames(Dictionary<string,object> state){
    object raw;var list=state.TryGetValue("games",out raw)?raw as System.Collections.IList:null;if(list==null)return;
    foreach(object entry in list){var game=entry as Dictionary<string,object>;if(game!=null&&Convert.ToString(game["id"])=="cs2")cs2Installed=game.ContainsKey("installed")&&Convert.ToBoolean(game["installed"]);}
  }
  void ShowPet(Dictionary<string,object> state){
    object raw;var pet=state.TryGetValue("pet",out raw)?raw as Dictionary<string,object>:null;if(pet==null)return;
    petAsleep=pet.ContainsKey("asleep")&&Convert.ToBoolean(pet["asleep"]);
    string mode=pet.ContainsKey("mode")?Convert.ToString(pet["mode"]):"normal",label="TecMon";petMode=mode;
    if(personality!=null)foreach(ToolStripItem item in personality.DropDownItems){var entry=item as ToolStripMenuItem;if(entry==null)continue;entry.Checked=Convert.ToString(entry.Tag)==mode;if(entry.Checked)label="TecMon · "+UiText.T(entry.Text);}
    var ev=pet.ContainsKey("event")?pet["event"] as Dictionary<string,object>:null;if(ev==null)return;
    long id=Convert.ToInt64(ev["id"]);if(id==lastPetEvent)return;bool first=lastPetEvent<0;lastPetEvent=id;
    /* Beim Start keinen alten Spruch wiederholen; während einer Live-Runde schweigt TecMon. */
    if(first&&clock.Elapsed.TotalSeconds>5)first=false;if(first||watching||busy||studioSuspended)return;
    string text=Convert.ToString(ev["text"]);if(string.IsNullOrEmpty(text))return;
    int face;afterTalk=FaceNames.TryGetValue(Convert.ToString(ev.ContainsKey("face")?ev["face"]:""),out face)?face:Happy;
    if(ev.ContainsKey("spin")&&Convert.ToBoolean(ev["spin"]))spinLeft=360;
    activeAt=clock.Elapsed.TotalSeconds;mood=-1;
    /* Ist das Fenster offen, steht der Spruch dort; die Figur spricht dann nur mit Gesicht und Mund. */
    if(panel==null||panel.IsDisposed||!panel.Visible){if(tip==null||tip.IsDisposed)tip=CreateTip();var area=Screen.PrimaryScreen.WorkingArea;tip.Compact=false;liveShowing=false;liveKey="";tip.Present(label,text,Visible?Bounds:new Rectangle(area.Right-180,area.Bottom-205,144,164),null,-1,false);}
    double now=clock.Elapsed.TotalSeconds;talkUntil=now+Math.Min(4,1+text.Length*0.04);happyUntil=talkUntil+1.6;
  }
  /* Nicht gelieferte Funktionen gelten als an, wie im Companion. */
  static bool FeatureOn(Dictionary<string,object> gsi,string id){object raw;var list=gsi.TryGetValue("features",out raw)?raw as System.Collections.IList:null;if(list==null)return true;foreach(var entry in list){var feature=entry as Dictionary<string,object>;if(feature!=null&&Convert.ToString(feature["id"])==id)return Convert.ToBoolean(feature["enabled"]);}return true;}
  /* Optionen: jede Tipp-Art einzeln im Rechtsklick-Menü der Figur. */
  void SyncFeatures(Dictionary<string,object> gsi){
    object raw;var list=gsi.TryGetValue("features",out raw)?raw as System.Collections.IList:null;if(list==null||tipsItem==null)return;
    var signature=TecMon.Json.Serialize(list);if(signature==featureSignature)return;featureSignature=signature;
    while(tipsItem.DropDownItems.Count>2)tipsItem.DropDownItems.RemoveAt(2);
    foreach(var entry in list){var feature=entry as Dictionary<string,object>;if(feature==null)continue;string id=Convert.ToString(feature["id"]);bool on=Convert.ToBoolean(feature["enabled"]);
      var item=new ToolStripMenuItem(Convert.ToString(feature["label"])){Checked=on,Tag="toggle"};
      string featureNotice=feature.ContainsKey("notice")?Convert.ToString(feature["notice"]):"";
      item.Click+=async(s,e)=>{try{await Request("/api/gsi/features",true,"{\"features\":{\""+id+"\":"+(on?"false":"true")+"}}");
        /* Hinweis (z. B. FACEIT bei der Bomben-Anzeige) als Sprechblase, kein Windows-Dialog. */
        if(!on&&featureNotice!=""){if(tip==null||tip.IsDisposed)tip=CreateTip();var area=Screen.PrimaryScreen.WorkingArea;tip.Compact=false;liveShowing=false;liveKey="";tip.Present(UiText.T("Hinweis"),UiText.T(featureNotice),Visible?Bounds:new Rectangle(area.Right-180,area.Bottom-205,144,164),null,-3,false);}
      }catch(Exception error){MessageBox.Show(error.Message,"TecMon");}};
      tipsItem.DropDownItems.Add(item);}
  }
  async Task ToggleTips(){
    try{
      var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request(tipsEnabled?"/api/gsi/disable":"/api/gsi/enable",true,tipsEnabled?"{}":"{\"confirm\":true}"));
      tipsEnabled=!tipsEnabled;tipsOn.Checked=tipsEnabled;
      if(tray!=null)Balloon(5000,"TecMon Companion",Convert.ToString(result["message"]),ToolTipIcon.Info);
    }catch(Exception error){MessageBox.Show(UiText.Lines("Rundentipps konnten nicht umgeschaltet werden. Wird CS2 auf diesem PC gefunden?\n\n"+error.Message),"TecMon");}
  }
  protected override void WndProc(ref Message message){if(message.Msg==0x8001){Show();Toggle();return;}if(message.Msg==0x0312&&message.WParam.ToInt32()==MenuHotkey){Show();Toggle();return;}if(message.Msg==0x0312&&message.WParam.ToInt32()==ClipHotkey){var ignored=SaveClip();return;}if(message.Msg==0x0312&&message.WParam.ToInt32()==ChatPickHotkey){var ignoredPick=PickChatRegion(false);return;}base.WndProc(ref message);}
  public static Point Fit(Point point,Rectangle area,Size size){return new Point(Math.Max(area.Left,Math.Min(area.Right-size.Width,point.X)),Math.Max(area.Top,Math.Min(area.Bottom-size.Height,point.Y)));}
  /* Popup nahe der Figur, mit freiem Platz für ihre eigene Sprechblase. Danach unabhängig verschiebbar. */
  Point PanelSpot(){var area=Screen.FromRectangle(Bounds).WorkingArea;var avoid=new List<Rectangle>();if(tip!=null&&!tip.IsDisposed&&tip.Visible)avoid.Add(tip.Bounds);if(chatTip!=null&&!chatTip.IsDisposed&&chatTip.Visible)avoid.Add(chatTip.Bounds);var spot=DesktopMotion.BubbleSpot(Bounds,area,panel.Size,avoid.ToArray());panel.TailLeft=spot.X>=Right;return spot;}
  /* Kurz aus der Figur herausgleiten lassen statt hart aufzutauchen. */
  bool popping;
  void PopPanel(){
    var target=PanelSpot();int from=panel.TailLeft?-36:36;panel.Location=new Point(target.X+from,target.Y+14);popping=true;
    var watch=Stopwatch.StartNew();var timer=new System.Windows.Forms.Timer{Interval=15};
    timer.Tick+=(s,e)=>{double k=Math.Min(1,watch.Elapsed.TotalSeconds/0.18),ease=1-Math.Pow(1-k,3);var goal=PanelSpot();if(panel.IsDisposed){timer.Dispose();popping=false;return;}panel.Location=new Point(goal.X+(int)Math.Round(from*(1-ease)),goal.Y+(int)Math.Round(14*(1-ease)));if(k>=1){timer.Stop();timer.Dispose();popping=false;}};
    timer.Start();
  }
  /* Sparmodus (13.12.2026, PC-Messung: verstecktes Menüfenster hielt 262 MB WebView2): Liegt das Fenster beim Spielen
     im Sparmodus PanelReleaseSeconds lang versteckt, wird es ganz beendet; das nächste Öffnen baut es neu auf. */
  const double PanelReleaseSeconds=60;double panelHiddenAt=-1;
  void ReleaseHiddenPanel(){
    if(panel==null||panel.IsDisposed||panel.Visible||!(gameSession&&gameEconomy)){panelHiddenAt=-1;return;}
    double now=clock.Elapsed.TotalSeconds;if(panelHiddenAt<0){panelHiddenAt=now;return;}
    if(now-panelHiddenAt<PanelReleaseSeconds)return;
    panelHiddenAt=-1;var old=panel;panel=null;try{old.Dispose();}catch(Exception){}
  }
  public void Toggle(){
    if(panel==null||panel.IsDisposed)panel=new DesktopPanel();
    if(panel.Visible){panel.Hide();return;}
    panel.FitScreen(Screen.FromRectangle(Bounds).WorkingArea);panel.TopMost=OnTop();PopPanel();panel.Show(this);panel.Activate();if(tip!=null&&tip.Visible)tip.Raise();if(chatTip!=null&&chatTip.Visible)chatTip.Raise();
  }
  public Bitmap Frame(){if(model!=null)return Frame3D();var bitmap=new Bitmap(Width,Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb);using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);g.ScaleTransform(figureSize/100f,figureSize/100f);g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;int emotion=busy?3:new[]{0,1,2,0,6,9}[(int)(phase/12)%6];int row=emotion/3;var heights=new[]{390,340,324,411};var tops=new[]{0,390,730,1040};var target=new Rectangle(5,8+(animate&&motionMode!="still"?(int)Math.Round(Math.Sin(phase)*0.8):0),134,145);if(sheet!=null)g.DrawImage(sheet,target,new Rectangle((emotion%3)*361,tops[row],361,heights[row]),GraphicsUnit.Pixel);}return bitmap;}
  void Render(){
    if(studioSuspended||!IsHandleCreated||!Visible)return;
    /* 3D-Figur: ein wiederverwendetes Bild statt etwa 60 neuer Bitmaps pro Sekunde. */
    if(cells!=null){bool fresh=false;if(canvas==null||canvas.Size!=Size){if(canvas!=null)canvas.Dispose();canvas=new Bitmap(Width,Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb);fresh=true;}bool drew;using(var g=Graphics.FromImage(canvas))drew=Draw3D(g,fresh||drawnKey=="");if(drew)Layered.Push(this,canvas,Location);return;}
    using(var bitmap=Frame())Layered.Push(this,bitmap,Location);
  }
  async Task FetchToken(){string html=await RawRequest("/",false,"{}");token=System.Text.RegularExpressions.Regex.Match(html,"name=\"tecmon-token\" content=\"([^\"]+)\"").Groups[1].Value;if(token=="")throw new Exception("Lokale Sitzung fehlt.");}
  async Task<Dictionary<string,object>> State(){if(token=="")await FetchToken();return TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/state",false));}
  /* Startet der lokale Dienst neu (z. B. nach einem Update), gilt ein neuer Sitzungsschluessel: einmal neu holen und wiederholen. */
  async Task<string> Request(string route,bool post,string body="{}"){
    bool stale=false;
    try{return await RawRequest(route,post,body);}
    catch(System.Net.WebException error){var response=error.Response as System.Net.HttpWebResponse;if(route!="/"&&response!=null&&response.StatusCode==System.Net.HttpStatusCode.Unauthorized)stale=true;else throw ServerError(error);}
    if(!stale)throw new InvalidOperationException();
    token="";
    try{await FetchToken();return await RawRequest(route,post,body);}
    catch(System.Net.WebException error){throw ServerError(error);}
  }
  /* Der lokale Dienst schickt bei Fehlern {"error":"…"}; diesen Text zeigen statt „(400) Ungültige Anforderung“.
     Ohne Antwort (Dienst nicht erreichbar) bleibt die WebException erhalten, die Abfrage-Schleife prüft darauf. */
  static Exception ServerError(System.Net.WebException error){
    var response=error.Response as System.Net.HttpWebResponse;
    if(response==null)return error;
    try{
      using(var reader=new StreamReader(response.GetResponseStream())){
        var data=TecMon.Json.Deserialize<Dictionary<string,object>>(reader.ReadToEnd());
        object message;
        if(data!=null&&data.TryGetValue("error",out message)&&Convert.ToString(message).Trim()!="")return new Exception(Convert.ToString(message),error);
      }
    }catch{}
    return error;
  }
  async Task<string> RawRequest(string route,bool post,string body){var request=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:31977"+route);request.Proxy=null;int timeout=(route.StartsWith("/api/figure-packs/")||route.StartsWith("/api/figure-eyes/"))?130000:(route=="/api/figure-model/install"||route=="/api/figure-model/select")?200000:route=="/api/update/install"?960000:route=="/api/update/check"||route.StartsWith("/api/clips/")?45000:route=="/api/game-scoreboard/read"?90000:8000;request.Timeout=timeout;request.ReadWriteTimeout=timeout;if(token!="")request.Headers["x-tecmon-token"]=token;if(post){request.Method="POST";request.ContentType="application/json";byte[] bytes=Encoding.UTF8.GetBytes(body);using(var stream=await request.GetRequestStreamAsync())await stream.WriteAsync(bytes,0,bytes.Length);}var pending=request.GetResponseAsync();if(await Task.WhenAny(pending,Task.Delay(timeout))!=pending){request.Abort();throw new TimeoutException("Lokaler Dienst antwortet nicht.");}using(var response=await pending)using(var reader=new StreamReader(response.GetResponseStream()))return await reader.ReadToEndAsync();}
  static int Count(Dictionary<string,object> parent,string key){object value;return parent!=null&&parent.TryGetValue(key,out value)&&value is System.Collections.ICollection?((System.Collections.ICollection)value).Count:0;}
  // active reserves the tools for all jobs; only media work should hide the menu.
  void ApplyBusyState(Dictionary<string,object> state){
    object raw,value;var updates=state.TryGetValue("updates",out raw)?raw as Dictionary<string,object>:null;
    bool tools=updates!=null&&updates.TryGetValue("toolsBusy",out value)&&value is bool&&(bool)value;
    /* Companion-Update wird geladen (seit 0.65.1): reserviert den Dienst, ist aber keine Aufnahme. Früher schloss die
       Figur dabei das Menü und meldete „Aufnahme läuft …“; das wirkte wie ein hängender Updater. */
    bool app=updates!=null&&updates.TryGetValue("appBusy",out value)&&value is bool&&(bool)value;
    var progress=updates!=null&&updates.TryGetValue("progress",out value)?value as Dictionary<string,object>:null;
    appUpdateMessage=progress!=null&&progress.TryGetValue("message",out value)?Convert.ToString(value):"";
    if(app&&updateItem!=null)updateItem.Text=appUpdateMessage!=""?appUpdateMessage:"Update wird vorbereitet …";
    bool next=Convert.ToBoolean(state["active"]),maintenance=tools||app,changed=next!=busy||maintenance!=wasToolBusy||app!=wasAppBusy;
    if(next&&!maintenance&&(!busy||wasToolBusy)&&panel!=null)panel.Hide();
    busy=next;wasToolBusy=maintenance;wasAppBusy=app;
    if(changed){TrayText(busy?(app?"Update wird geladen …":tools?"Werkzeuge werden geprüft …":"Aufnahme läuft …"):"Klick für Einstellungen");Render();}
  }
  void ShowStatus(Dictionary<string,object> state){if(statusItem==null)return;object raw;var bridge=state.TryGetValue("bridge",out raw)?raw as Dictionary<string,object>:null;statusItem.Text=busy?(wasAppBusy?"● "+(appUpdateMessage!=""?appUpdateMessage:"Update wird vorbereitet …"):wasToolBusy?"● Werkzeuge werden geprüft …":"● Aufnahme läuft …"):appUpdateMessage!=""?"● "+appUpdateMessage:Count(bridge,"pending")>0?"● Verbindung bestätigen":Count(bridge,"devices")>0?"● Mit TecMon verbunden":"○ Noch nicht mit TecMon verbunden";}
  async Task CheckUpdate(bool silent){
    try{
      if(offeredUpdate!=""){
        if(MessageBox.Show(this,UiText.F("TecMon Companion auf {0} aktualisieren?",offeredUpdate)+"\n\n"+UiText.T("Nur Programmdateien werden ersetzt. Demos, Videos und Einstellungen bleiben erhalten."),"TecMon Update",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
        /* Rueckmeldung statt Stille: Laden kann je nach Leitung eine Weile dauern. */
        if(tray!=null)Balloon(8000,"TecMon Update",UiText.F("Update {0}: Laufende Programme und Paket werden geprüft …",offeredUpdate),ToolTipIcon.Info);
        updateItem.Enabled=false;updateItem.Text="Update "+offeredUpdate+" wird vorbereitet …";
        try{
          var installed=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/update/install",true,"{\"confirm\":true}"));
          object message;if(tray!=null&&installed.TryGetValue("message",out message))Balloon(8000,"TecMon Update",Convert.ToString(message),ToolTipIcon.Info);
        }catch(Exception error){updateItem.Enabled=true;updateItem.Text="Update "+offeredUpdate+" installieren";MessageBox.Show(this,UiText.F("Update fehlgeschlagen: {0}",UiText.T(error.Message))+"\n\n"+UiText.T("Alternativ die Update-Datei von der Release-Seite starten."),"TecMon Update",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
        return;
      }
      var result=TecMon.Json.Deserialize<Dictionary<string,object>>(await Request("/api/update/check",true));
      if(Convert.ToBoolean(result["available"])){offeredUpdate=Convert.ToString(result["latest"]);updateItem.Text="Update "+offeredUpdate+" installieren";if(tray!=null&&silent)Balloon(6000,"TecMon Companion",UiText.F("Update {0} verfügbar. Rechtsklick auf die Figur → Update installieren.",offeredUpdate),ToolTipIcon.Info);if(!silent)await CheckUpdate(false);}
      else if(!silent)MessageBox.Show(UiText.F("Der Companion ist aktuell ({0}).",Convert.ToString(result["current"])),"TecMon");
    }catch(Exception error){if(!silent)MessageBox.Show(error.Message,"TecMon");}
  }
  async Task Quit(){try{var state=await State();if(Convert.ToBoolean(state["active"])){MessageBox.Show(UiText.T("Ein lokaler Auftrag läuft noch. Warte bis Download oder Aufnahme abgeschlossen ist."),"TecMon");return;}await Request("/api/shutdown",true);Close();}catch(Exception error){MessageBox.Show(error.Message,"TecMon");}}
}


/* Moderne Farbwahl im Malstudio: Sättigung/Helligkeit als Feld, Farbton als Leiste daneben. Nur eigene Zeichnung. */
sealed class ColorField : Control {
  float hue,sat=1,val=1;Bitmap field;float fieldHue=-1;bool dragField,dragHue;const int Bar=18,Gap=8;
  public event Action<Color> Picked;
  public ColorField(){SetStyle(ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.UserPaint|ControlStyles.ResizeRedraw,true);Cursor=Cursors.Cross;}
  public Color Value{get{return FromHsv(hue,sat,val);}set{ToHsv(value,out hue,out sat,out val);Invalidate();}}
  Rectangle FieldRect{get{return new Rectangle(0,0,Width-Bar-Gap,Height);}}
  Rectangle HueRect{get{return new Rectangle(Width-Bar,0,Bar,Height);}}
  public static Color FromHsv(float h,float s,float v){
    float c=v*s,x=c*(1-Math.Abs(h/60f%2-1)),m=v-c,r=0,g=0,b=0;int k=(int)(h/60f)%6;
    if(k==0){r=c;g=x;}else if(k==1){r=x;g=c;}else if(k==2){g=c;b=x;}else if(k==3){g=x;b=c;}else if(k==4){r=x;b=c;}else{r=c;b=x;}
    return Color.FromArgb(255,(int)Math.Round((r+m)*255),(int)Math.Round((g+m)*255),(int)Math.Round((b+m)*255));
  }
  public static void ToHsv(Color c,out float h,out float s,out float v){
    float r=c.R/255f,g=c.G/255f,b=c.B/255f,max=Math.Max(r,Math.Max(g,b)),min=Math.Min(r,Math.Min(g,b)),d=max-min;
    h=d==0?0:max==r?60*(((g-b)/d)%6):max==g?60*((b-r)/d+2):60*((r-g)/d+4);if(h<0)h+=360;s=max==0?0:d/max;v=max;
  }
  protected override void OnPaint(PaintEventArgs e){
    var g=e.Graphics;var f=FieldRect;if(f.Width<4||f.Height<4)return;
    if(field==null||fieldHue!=hue||field.Width!=f.Width||field.Height!=f.Height){
      if(field!=null)field.Dispose();field=new Bitmap(f.Width,f.Height);fieldHue=hue;
      for(int y=0;y<f.Height;y++)for(int x=0;x<f.Width;x++)field.SetPixel(x,y,FromHsv(hue,x/(float)(f.Width-1),1-y/(float)(f.Height-1)));
    }
    g.DrawImageUnscaled(field,0,0);
    var hr=HueRect;for(int y=0;y<hr.Height;y++)using(var pen=new Pen(FromHsv(y*359f/Math.Max(1,hr.Height-1),1,1)))g.DrawLine(pen,hr.Left,y,hr.Right,y);
    g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    float px=sat*(f.Width-1),py=(1-val)*(f.Height-1);
    using(var dark=new Pen(Color.FromArgb(180,0,0,0),3))g.DrawEllipse(dark,px-6,py-6,12,12);using(var pen=new Pen(Color.White,1.6f))g.DrawEllipse(pen,px-6,py-6,12,12);
    float hy=hue/359f*(hr.Height-1);using(var pen=new Pen(Color.White,2))g.DrawRectangle(pen,hr.Left-1,hy-3,Bar+1,6);
    using(var edge=new Pen(Color.FromArgb(90,70,140)))g.DrawRectangle(edge,0,0,f.Width-1,f.Height-1);
  }
  protected override void OnMouseDown(MouseEventArgs e){if(e.Button!=MouseButtons.Left)return;Capture=true;if(e.X>=HueRect.Left-Gap/2)dragHue=true;else dragField=true;Track(e.Location);}
  protected override void OnMouseMove(MouseEventArgs e){if(dragHue||dragField)Track(e.Location);}
  protected override void OnMouseUp(MouseEventArgs e){dragHue=dragField=false;Capture=false;}
  void Track(Point p){
    var f=FieldRect;
    if(dragHue)hue=Math.Max(0,Math.Min(359,p.Y*359f/Math.Max(1,Height-1)));
    else{sat=Math.Max(0,Math.Min(1,p.X/(float)Math.Max(1,f.Width-1)));val=Math.Max(0,Math.Min(1,1-p.Y/(float)Math.Max(1,f.Height-1)));}
    Invalidate();if(Picked!=null)Picked(Value);
  }
  protected override void Dispose(bool disposing){if(disposing&&field!=null)field.Dispose();base.Dispose(disposing);}
}

/*
 * Eigenes Malstudio (seit 0.56 neu): drei Wege zu malen und eigene Augen. Keine Bildschirmaufnahme, keine Spieleingaben.
 * - Hülle bemalen: „Auf dem Modell“ (3D, drehen/neigen), „Flach“ (Vorlage der Hülle), „3D-Striche“ (freie Linien
 *   im Raum, etwa Schnurrhaare, die sich mit TecMon drehen).
 * - Augen entwerfen: 48×32-LED-Raster mit Spiegeln, Vorlagen und Live-Vorschau; ersetzt das Grundgesicht.
 * Gespeichert wird nur über /api/figure-paint (Bemalung 256×256, Augen 48×32, Striche als Zahlen).
 */
/*
 * Alles, was zur Gestaltung gehört (figure-paint.json und Design-Dateien): Bemalung samt Teilmaske, eigene Augen,
 * 3D-Striche und das Aussehen je Teil. Nur Zahlen, Base64 und feste Kennungen; die Grenzen prüft der lokale Dienst erneut.
 */
/* Globale, rein lokale Darstellung; additive Version-1-Felder, keine Dateien oder Shader aus Importen. */
sealed class FigureEffects {
  public int Brightness=100,Contrast=100,Saturation=100,Glow=100,Finish=0,Roughness=-1,Metal=-1,Rim=0;
  public FigureEffects Clone(){return (FigureEffects)MemberwiseClone();}
  public Dictionary<string,object> ToJson(){var d=new Dictionary<string,object>();if(Brightness!=100)d["brightness"]=Brightness;if(Contrast!=100)d["contrast"]=Contrast;if(Saturation!=100)d["saturation"]=Saturation;if(Glow!=100)d["glow"]=Glow;if(Finish!=0)d["finish"]=Finish;if(Roughness!=-1)d["roughness"]=Roughness;if(Metal!=-1)d["metal"]=Metal;if(Rim!=0)d["rim"]=Rim;return d;}
  public bool Plain{get{return ToJson().Count==0;}}
  static int Number(object value,int min,int max){if(value==null||value is string||value is bool)throw new InvalidDataException("Ungültiger Modelleffekt.");double d=Convert.ToDouble(value);if(double.IsNaN(d)||double.IsInfinity(d)||d<min||d>max||d!=Math.Floor(d))throw new InvalidDataException("Ungültiger Modelleffekt.");return (int)d;}
  public static FigureEffects Parse(object raw){var fx=new FigureEffects();if(raw==null)return fx;var d=raw as Dictionary<string,object>;if(d==null)throw new InvalidDataException("Ungültige Modelleffekte.");foreach(var item in d){switch(item.Key){case "brightness":fx.Brightness=Number(item.Value,0,250);break;case "contrast":fx.Contrast=Number(item.Value,0,200);break;case "saturation":fx.Saturation=Number(item.Value,0,200);break;case "glow":fx.Glow=Number(item.Value,0,300);break;case "finish":fx.Finish=Number(item.Value,0,FigureModel.Finishes.Length-1);break;case "roughness":fx.Roughness=Number(item.Value,-1,100);break;case "metal":fx.Metal=Number(item.Value,-1,100);break;case "rim":fx.Rim=Number(item.Value,0,100);break;default:throw new InvalidDataException("Unbekannter Modelleffekt.");}}return fx;}
}

/* Local editable layers. Source PNGs never enter profiles; only bounded RGBA pixels do. */
sealed class FigureFaceLayers {
  public const int Length=48*32*4,SplitRow=21;
  public byte[] Eyes=new byte[Length],Mouth=new byte[Length],Talk;
  public FigureFaceLayers Clone(){return new FigureFaceLayers{Eyes=(byte[])Eyes.Clone(),Mouth=(byte[])Mouth.Clone(),Talk=Talk==null?null:(byte[])Talk.Clone()};}
  public static byte[] Compose(byte[] eyes,byte[] mouth){
    var result=new byte[Length];
    for(int i=0;i<Length;i+=4){int ea=eyes[i+3],ma=mouth[i+3],den=ma*255+ea*(255-ma);if(den==0)continue;result[i+3]=(byte)((den+127)/255);for(int k=0;k<3;k++)result[i+k]=(byte)((mouth[i+k]*ma*255+eyes[i+k]*ea*(255-ma)+den/2)/den);}
    return result;
  }
  public byte[] Idle(){return Compose(Eyes,Mouth);}
  public byte[] Speaking(){return Compose(Eyes,Talk??Mouth);}
  public byte[] Blink(){
    var closed=new byte[Length];double sum=0,weight=0;
    for(int y=0;y<32;y++)for(int x=0;x<48;x++){int a=Eyes[(y*48+x)*4+3];sum+=a*(y+0.5);weight+=a;}
    if(weight>0){double center=sum/weight;for(int y=0;y<32;y++)for(int x=0;x<48;x++){int fromY=(int)(center+(y+0.5-center)*5);if(fromY>=0&&fromY<32)Array.Copy(Eyes,(fromY*48+x)*4,closed,(y*48+x)*4,4);}}
    return Compose(closed,Mouth);
  }
  public static FigureFaceLayers Split(byte[] face){var l=new FigureFaceLayers();if(face!=null){Array.Copy(face,0,l.Eyes,0,SplitRow*48*4);Array.Copy(face,SplitRow*48*4,l.Mouth,SplitRow*48*4,(32-SplitRow)*48*4);}return l;}
  public byte[] Layer(int slot){return slot==0?Eyes:slot==1?Mouth:Talk??new byte[Length];}
  public void Set(int slot,byte[] data){if(data==null||data.Length!=Length)throw new InvalidDataException("Ungültige Gesichtsebene.");if(slot==0)Eyes=(byte[])data.Clone();else if(slot==1)Mouth=(byte[])data.Clone();else if(slot==2)Talk=(byte[])data.Clone();else throw new InvalidDataException("Unbekannte Gesichtsebene.");}
  static byte[] Read(object value){string raw=value as string;if(raw==null||raw.Length!=8192)throw new InvalidDataException("Ungültige Gesichtsebene.");var data=Convert.FromBase64String(raw);if(data.Length!=Length||Convert.ToBase64String(data)!=raw)throw new InvalidDataException("Ungültige Gesichtsebene.");return data;}
  public static FigureFaceLayers Parse(object value){var d=value as Dictionary<string,object>;if(d==null||!d.ContainsKey("eyes")||!d.ContainsKey("mouth")||d.Keys.Any(k=>k!="eyes"&&k!="mouth"&&k!="talk"))throw new InvalidDataException("Ungültige Gesichtsebenen.");return new FigureFaceLayers{Eyes=Read(d["eyes"]),Mouth=Read(d["mouth"]),Talk=d.ContainsKey("talk")?Read(d["talk"]):null};}
  public Dictionary<string,object> ToJson(){var d=new Dictionary<string,object>{{"eyes",Convert.ToBase64String(Eyes)},{"mouth",Convert.ToBase64String(Mouth)}};if(Talk!=null)d["talk"]=Convert.ToBase64String(Talk);return d;}
  public static byte[] ReadPng(string file,int slot,bool aligned){
    if(slot<0||slot>2)throw new InvalidDataException("Unbekannte Gesichtsebene.");
    using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read)){
      if(stream.Length<33||stream.Length>32*1024*1024)throw new InvalidDataException("PNG höchstens 32 MB.");
      var header=new byte[24];if(stream.Read(header,0,24)!=24||!header.Take(8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10})||Encoding.ASCII.GetString(header,12,4)!="IHDR")throw new InvalidDataException("Bitte eine echte PNG-Datei wählen.");
      long w=0,h=0;for(int i=0;i<4;i++){w=w*256+header[16+i];h=h*256+header[20+i];}if(w<1||h<1||w>4096||h>4096)throw new InvalidDataException("PNG höchstens 4096 × 4096 Pixel.");
      stream.Position=0;using(var image=Image.FromStream(stream,true,true))using(var bitmap=new Bitmap(48,32,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
        RectangleF target=aligned?new RectangleF(0,0,48,32):slot==0?new RectangleF(2,2,44,18):new RectangleF(7,22,34,8);
        float scale=Math.Min(target.Width/image.Width,target.Height/image.Height),dw=image.Width*scale,dh=image.Height*scale;
        using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);g.CompositingMode=System.Drawing.Drawing2D.CompositingMode.SourceCopy;g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;g.PixelOffsetMode=System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;using(var attributes=new System.Drawing.Imaging.ImageAttributes()){attributes.SetWrapMode(System.Drawing.Drawing2D.WrapMode.TileFlipXY);g.DrawImage(image,new[]{new PointF(target.X+(target.Width-dw)/2,target.Y+(target.Height-dh)/2),new PointF(target.X+(target.Width+dw)/2,target.Y+(target.Height-dh)/2),new PointF(target.X+(target.Width-dw)/2,target.Y+(target.Height+dh)/2)},new RectangleF(0,0,image.Width,image.Height),GraphicsUnit.Pixel,attributes);}}
        var pixels=new byte[Length];for(int y=0;y<32;y++)for(int x=0;x<48;x++){var c=bitmap.GetPixel(x,y);int o=(y*48+x)*4;if(c.A==0)continue;pixels[o]=c.R;pixels[o+1]=c.G;pixels[o+2]=c.B;pixels[o+3]=c.A;}return pixels;
      }
    }
  }
}

sealed class FigureLook {
  public const string DesignFormat="tecmon-figure-design",DesignExtension=".tecmon-design";public const int MaxDesignBytes=2*1024*1024;
  public byte[] Paint=new byte[FigureModel.PaintSize*FigureModel.PaintSize*4],PaintParts,Face;
  public FigureFaceLayers FaceLayers;
  public List<FigureModel.Stroke3D> Strokes=new List<FigureModel.Stroke3D>();
  public List<FigureModel.PartStyle> Styles=new List<FigureModel.PartStyle>();
  public string Name="",BaseModel="tecmon-original";public FigureEffects Effects=new FigureEffects();
  public void ApplyTo(FigureModel m){if(BaseModel!=m.BaseModel)throw new InvalidDataException("Dieses Design gehört zu einem anderen Basismodell.");if(BaseModel!="tecmon-original"&&Styles.Any(style=>style.Atlas>=0))throw new InvalidDataException("UV-Skins gehören zum Original-TecMon.");m.Effects=Effects.Clone();m.SetPaint(Paint,PaintParts);try{if(FaceLayers==null)m.SetCustomFace(Face);else m.SetCustomFace(FaceLayers.Idle(),FaceLayers.Speaking(),FaceLayers.Blink());}catch{m.SetCustomFace(null);}m.SetStrokes(Strokes);m.SetStyles(Styles);}
  public static FigureLook From(FigureModel m,byte[] face){return new FigureLook{BaseModel=m.BaseModel,Effects=m.Effects.Clone(),Paint=m.PaintData,PaintParts=m.PaintParts,Face=face==null?null:(byte[])face.Clone(),Strokes=m.Strokes,Styles=m.Styles};}
  public FigureLook Clone(){return new FigureLook{BaseModel=BaseModel,Effects=Effects.Clone(),Paint=(byte[])Paint.Clone(),PaintParts=PaintParts==null?null:(byte[])PaintParts.Clone(),Face=Face==null?null:(byte[])Face.Clone(),FaceLayers=FaceLayers==null?null:FaceLayers.Clone(),Strokes=Strokes.Select(x=>x.Clone()).ToList(),Styles=Styles.Select(x=>x.Clone()).ToList(),Name=Name};}
  static int Int(object v,int min,int max,int fallback){try{int x=Convert.ToInt32(v);return x<min||x>max?fallback:x;}catch{return fallback;}}
  static bool Rgb(object raw,out Color c){c=Color.Empty;var l=raw as System.Collections.IList;if(l==null||l.Count!=3)return false;try{int r=Convert.ToInt32(l[0]),g=Convert.ToInt32(l[1]),b=Convert.ToInt32(l[2]);if(r<0||g<0||b<0||r>255||g>255||b>255)return false;c=Color.FromArgb(255,r,g,b);return true;}catch{return false;}}
  static int[] Rgb(Color c){return new[]{(int)c.R,(int)c.G,(int)c.B};}
  static byte[] Bytes(object raw,int length,string label){var data=Convert.FromBase64String(Convert.ToString(raw));if(data.Length!=length)throw new InvalidDataException("Ungültige "+label+".");return data;}
  public static List<FigureModel.Stroke3D> ParseStrokes(object raw){
    var list=new List<FigureModel.Stroke3D>();var items=raw as System.Collections.IList;if(items==null)return list;int total=0;
    foreach(var item in items){var d=item as Dictionary<string,object>;if(d==null)continue;
      try{Color c;if(!Rgb(d["c"],out c))continue;var p=(System.Collections.IList)d["p"];var s=new FigureModel.Stroke3D{Color=c,Width=Math.Max(1,Math.Min(12,Convert.ToInt32(d["w"])))};object v;
        if(d.TryGetValue("fx",out v)&&v!=null)s.Effect=Int(v,0,FigureModel.StrokeEffects.Length-1,0);
        if(d.TryGetValue("fs",out v)&&v!=null)s.Strength=Int(v,1,10,5);
        if(d.TryGetValue("sp",out v)&&v!=null)s.Speed=Int(v,1,10,5);
        if(d.TryGetValue("tp",out v)&&v!=null)s.Shape=Int(v,0,FigureModel.StrokeShapes.Length-1,0);
        if(d.TryGetValue("c2",out v)&&v!=null){Color c2;if(Rgb(v,out c2)){s.Color2=c2;s.HasColor2=true;}}
        foreach(var x in p)s.Points.Add(Math.Max(-FigureModel.StrokeRange,Math.Min(FigureModel.StrokeRange,Convert.ToSingle(x))));
        if(s.Points.Count>=6&&s.Points.Count%3==0&&s.Points.Count<=FigureModel.MaxStrokePoints*3&&list.Count<FigureModel.MaxStrokes&&total+s.Points.Count/3<=FigureModel.MaxTotalPoints){total+=s.Points.Count/3;list.Add(s);}}catch{}}
    return list;
  }
  public static List<FigureModel.PartStyle> ParseStyles(object raw){
    var list=new List<FigureModel.PartStyle>();var items=raw as System.Collections.IList;if(items==null)return list;
    foreach(var item in items){var d=item as Dictionary<string,object>;if(d==null)continue;object v;
      int id=d.TryGetValue("id",out v)?Int(v,1,FigureModel.PartNames.Length-1,0):0;if(id==0||list.Any(x=>x.Part==id))continue;
      var s=new FigureModel.PartStyle{Part=id};Color c;
      if(d.TryGetValue("c",out v)&&Rgb(v,out c)){s.Tinted=true;s.Color=c;}
      if(d.TryGetValue("f",out v))s.Finish=Int(v,0,FigureModel.Finishes.Length-1,0);
      if(d.TryGetValue("pt",out v)&&v!=null)s.Pattern=Array.IndexOf(FigureModel.PatternIds,Convert.ToString(v));
      if(d.TryGetValue("uv",out v)){s.Atlas=v is string?Array.IndexOf(FigureModel.AtlasIds,(string)v):-1;if(s.Atlas<0)throw new InvalidDataException("Unbekannter Design-Atlas.");}
      if(d.TryGetValue("ps",out v))s.Scale=Int(v,1,8,4);
      if(d.TryGetValue("gl",out v))s.Glow=Int(v,0,10,5);
      if(!s.Plain)list.Add(s);}
    return list;
  }
  /* requirePixels: figure-paint.json hat immer eine Bemalung; Design-Dateien dürfen ohne sein. */
  public static FigureLook Parse(Dictionary<string,object> d,bool requirePixels){
    var look=new FigureLook();object v;if(d.TryGetValue("baseModel",out v))look.BaseModel=Convert.ToString(v);
    if(d.TryGetValue("pixels",out v)&&v!=null)look.Paint=Bytes(v,FigureModel.PaintSize*FigureModel.PaintSize*4,"Bemalung");else if(requirePixels)throw new InvalidDataException("Ungültige Bemalung.");
    if(d.TryGetValue("pp",out v)&&v!=null){look.PaintParts=Bytes(v,FigureModel.PaintSize*FigureModel.PaintSize,"Teilmaske");for(int i=0;i<look.PaintParts.Length;i++)if(look.PaintParts[i]>=FigureModel.PartNames.Length)look.PaintParts[i]=0;}
    if(d.TryGetValue("face",out v)&&v!=null)look.Face=Bytes(v,FigureModel.FaceW*FigureModel.FaceH*4,"Augen");
    if(d.TryGetValue("faceLayers",out v)){look.FaceLayers=FigureFaceLayers.Parse(v);var flat=look.FaceLayers.Idle();if(look.Face!=null&&!look.Face.SequenceEqual(flat))throw new InvalidDataException("Gesicht passt nicht zu seinen Ebenen.");look.Face=flat;}
    if(d.TryGetValue("strokes",out v))look.Strokes=ParseStrokes(v);
    if(d.TryGetValue("model",out v))look.Effects=FigureEffects.Parse(v);
    if(d.TryGetValue("parts",out v))look.Styles=ParseStyles(v);
    if(d.TryGetValue("name",out v)&&v!=null)look.Name=CleanName(Convert.ToString(v));
    return look;
  }
  public static string CleanName(string name){var sb=new StringBuilder();foreach(char ch in name??"")if(!char.IsControl(ch)&&sb.Length<40)sb.Append(ch);return sb.ToString().Trim();}
  static Dictionary<string,object> StrokeJson(FigureModel.Stroke3D s){
    var d=new Dictionary<string,object>{{"c",Rgb(s.Color)},{"w",s.Width},{"p",s.Points.Select(x=>Math.Round((double)x,3)).ToArray()}};
    if(s.Effect>0)d["fx"]=s.Effect;if(s.Strength!=5)d["fs"]=s.Strength;if(s.Speed!=5)d["sp"]=s.Speed;if(s.Shape!=0)d["tp"]=s.Shape;if(s.HasColor2)d["c2"]=Rgb(s.Color2);return d;}
  static Dictionary<string,object> StyleJson(FigureModel.PartStyle s){
    var d=new Dictionary<string,object>{{"id",s.Part}};if(s.Tinted)d["c"]=Rgb(s.Color);if(s.Finish!=0)d["f"]=s.Finish;
    if(s.Atlas>=0&&s.Atlas<FigureModel.AtlasIds.Length)d["uv"]=FigureModel.AtlasIds[s.Atlas];
    if(s.Pattern>=0&&s.Pattern<FigureModel.PatternIds.Length){d["pt"]=FigureModel.PatternIds[s.Pattern];if(s.Scale!=4)d["ps"]=s.Scale;}if(s.Glow!=5)d["gl"]=s.Glow;return d;}
  /* Format für POST /api/figure-paint (Version 1, nur ergänzte Felder). */
  public Dictionary<string,object> ToJson(){
    if(FaceLayers!=null)Face=FaceLayers.Idle();
    bool anyFace=Face!=null&&Face.Where((x,i)=>i%4==3).Any(x=>x>0),anyParts=PaintParts!=null&&PaintParts.Any(x=>x!=0);
    var d=new Dictionary<string,object>{{"version",1},{"pixels",Convert.ToBase64String(Paint)},{"face",anyFace?Convert.ToBase64String(Face):null},{"strokes",Strokes.Select(StrokeJson).ToArray()}};
    if(FaceLayers!=null)d["faceLayers"]=FaceLayers.ToJson();
    if(BaseModel!="tecmon-original")d["baseModel"]=BaseModel;if(!Effects.Plain)d["model"]=Effects.ToJson();
    if(anyParts)d["pp"]=Convert.ToBase64String(PaintParts);
    var styles=Styles.Where(x=>!x.Plain).Select(StyleJson).ToArray();if(styles.Length>0)d["parts"]=styles;
    return d;
  }
  /* Design-Datei zum Teilen: gleiche Felder plus Formatkennung und Name; leere Bemalung fällt weg. */
  public Dictionary<string,object> ToDesign(){
    var d=ToJson();d.Remove("version");if(!Paint.Where((x,i)=>i%4==3).Any(x=>x>0)){d.Remove("pixels");d.Remove("pp");}if(d["face"]==null)d.Remove("face");
    var design=new Dictionary<string,object>{{"format",DesignFormat},{"version",1},{"name",CleanName(Name)}};foreach(var item in d)design[item.Key]=item.Value;return design;
  }
  public static FigureLook ReadDesign(string file){
    var info=new FileInfo(file);if(!info.Exists||info.Length>MaxDesignBytes)throw new InvalidDataException("Die Datei ist zu groß oder fehlt (höchstens 2 MB).");
    var json=new System.Web.Script.Serialization.JavaScriptSerializer{MaxJsonLength=MaxDesignBytes*2};
    var d=json.Deserialize<Dictionary<string,object>>(File.ReadAllText(file,Encoding.UTF8));object v;
    if(d==null||!d.TryGetValue("format",out v)||Convert.ToString(v)!=DesignFormat)throw new InvalidDataException("Keine TecMon-Design-Datei.");
    if(!d.TryGetValue("version",out v)||Convert.ToInt32(v)!=1)throw new InvalidDataException("Diese Design-Datei braucht eine neuere TecMon-Version.");
    var look=Parse(d,false);if(string.IsNullOrEmpty(look.Name))look.Name=CleanName(Path.GetFileNameWithoutExtension(file));return look;
  }
  public void WriteDesign(string file){var json=new System.Web.Script.Serialization.JavaScriptSerializer{MaxJsonLength=MaxDesignBytes*2};File.WriteAllText(file,json.Serialize(ToDesign()),new UTF8Encoding(false));}
}

/*
 * Fertige Designs (seit 0.57): Aussehen je Teil mit Mustern aus dem Modellpaket und passende Augen. Rein lokal; dieselben
 * Designs lassen sich als Datei exportieren und z. B. auf tecmon.online anbieten. Namen ohne fremde Marken.
 */
static class FigureSkinPackages {
  static readonly Dictionary<string,byte[]> images=new Dictionary<string,byte[]>();
  static readonly object gate=new object();
  public static void Set(string id,byte[] bytes){if(Array.IndexOf(FigureModel.AtlasIds,id)<15)throw new InvalidDataException("Unbekanntes Skin-Paket.");if(bytes!=null){if(bytes.Length<4||bytes.Length>1500000)throw new InvalidDataException("Ungültiges Skin-Paket.");using(var s=new MemoryStream(bytes))using(var image=Image.FromStream(s))if(image.Width!=1024||image.Height!=1024)throw new InvalidDataException("Skin muss 1024 × 1024 Pixel haben.");}lock(gate){if(bytes==null)images.Remove(id);else images[id]=bytes;}}
  public static void Apply(FigureModel model){if(model.BaseModel!="tecmon-original")return;lock(gate)for(int i=15;i<FigureModel.AtlasIds.Length;i++){string id=FigureModel.AtlasIds[i];byte[] bytes;model.SetPackAtlas(id,images.TryGetValue(id,out bytes)?bytes:null);}}
  public static async Task Ensure(FigureLook look,Func<string,Task<string>> request){foreach(string id in look.Styles.Where(s=>s.Atlas>=15).Select(s=>FigureModel.AtlasIds[s.Atlas]).Distinct()){lock(gate){if(images.ContainsKey(id))continue;}try{var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await request("/api/figure-packs/atlas?id="+id));Set(id,Convert.FromBase64String(Convert.ToString(data["image"])));}catch(Exception){/* Missing/corrupt packages fall back to the model surface; painting remains usable. */}}}
}

static class FigureDesigns {
  public const int PreviewYaw=35,PreviewPitch=0;
  static readonly int[] ClassicFinishes={3,2,2,5,7,5,2,2,3,3,3,2,3,2,1};
  public sealed class Design{public string Name,Hint;public Func<FigureModel,FigureLook> Build;}
  public static FigureLook PackLook(FigureModel model,string id,string name,string legacy,int finish){
    int atlas=Array.IndexOf(FigureModel.AtlasIds,id);if(atlas<15||!model.HasAtlas(atlas))throw new InvalidDataException("Skin-Paket zuerst herunterladen.");
    var source=All.FirstOrDefault(d=>d.Name==legacy);var look=source==null?new FigureLook{Name=name}:source.Build(model);look.Name=name;
    SkinSurface(look,id,atlas,finish);
    return look;
  }
  // One profile for embedded classics, downloaded skins and native gallery renders.
  static void SkinSurface(FigureLook look,string id,int atlas,int finish){
    for(int part=1;part<FigureModel.PartNames.Length;part++){if(!FigureModel.IsSurface(part)||FigureModel.PartMatches(FigureModel.PartGlow,part))continue;var style=look.Styles.FirstOrDefault(s=>s.Part==part);if(style==null){style=new FigureModel.PartStyle{Part=part,Finish=(part==11||part==12)?1:finish};look.Styles.Add(style);}if(part==2||part==13)style.Finish=finish;if((part==11||part==12)&&(id=="sakura-v2"||id=="porcelain-v2"||id=="opal-v2"))style.Finish=7;style.Atlas=atlas;style.Pattern=-1;style.Tinted=false;}
    if(id=="kaiju-v2"||id=="kaiju-v3"){look.Effects.Brightness=125;look.Effects.Saturation=115;}
  }
  static FigureModel.PartStyle P(int part,int r,int g,int b,int finish){return new FigureModel.PartStyle{Part=part,Tinted=r>=0,Color=r>=0?Color.FromArgb(255,r,g,b):Color.Empty,Finish=finish};}
  static FigureModel.PartStyle T(int part,string pattern,int scale,int glow,int finish){return new FigureModel.PartStyle{Part=part,Pattern=Array.IndexOf(FigureModel.PatternIds,pattern),Scale=scale,Glow=glow,Finish=finish};}
  static FigureModel.PartStyle G(int r,int g,int b,int glow){var s=P(FigureModel.PartGlow,r,g,b,0);s.Glow=glow;return s;}
  static FigureLook Look(string name,string eyes,Color eyeColor,params FigureModel.PartStyle[] styles){
    string[] names={"Cyberpunk","Kaiju","Schattenjäger","Anime","Sakura","Manga","Vulkan","Drache","Frost","Galaxie","Holo","Tiger","Carbon Racer","Tarnung","Waben-Mech"};
    int atlas=Array.IndexOf(names,name);var all=new List<FigureModel.PartStyle>();
    for(int k=1;k<FigureModel.PartNames.Length;k++){if(!FigureModel.IsSurface(k))continue;var source=styles.LastOrDefault(x=>FigureModel.PartMatches(x.Part,k));var st=source==null?new FigureModel.PartStyle{Finish=styles.First(x=>x.Part==2).Finish}:source.Clone();st.Part=k;
      if(!FigureModel.PartMatches(FigureModel.PartGlow,k)){st.Atlas=atlas;st.Pattern=-1;st.Tinted=false;}all.Add(st);}
    var look=new FigureLook{Name=name,Face=FigurePaintStudio.Template(eyes,eyeColor),Styles=all};
    SkinSurface(look,FigureModel.AtlasIds[atlas]+"-v2",atlas,ClassicFinishes[atlas]);return look;
  }
  /* Schnurrhaare wie im Selbsttest: in der Frontansicht abgetastet, dann im Modellraum gespeichert. */
  public static List<FigureModel.Stroke3D> Whiskers(FigureModel m,Color color,int effect){
    var list=new List<FigureModel.Stroke3D>();var previous=m.Strokes;m.SetStrokes(null);
    try{m.Render(0,0).Dispose();float s=m.OutW/(float)FigureModel.BaseW;
    foreach(int side in new[]{-1,1})for(int k=0;k<3;k++){
      float d=m.SurfaceDepth(100*s+side*25*s,74*s);if(float.IsNaN(d))d=5.2f;
      var w=new FigureModel.Stroke3D{Color=color,Width=2,Effect=effect,Shape=1};
      for(int i=0;i<=10;i++)w.Points.AddRange(m.Unproject(100*s+side*(25+i*7)*s,(70+k*5+i*(k-1)*0.8f)*s,d).Select(x=>(float)Math.Round(x,3)));list.Add(w);}
    return list;}finally{m.SetStrokes(previous);}
  }
  public static readonly Design[] All={
    new Design{Name="Original",Hint="Zurück zum Auslieferungszustand.",Build=m=>new FigureLook{Name="Original"}},
    new Design{Name="Cyberpunk",Hint="Neon-Schaltkreise, Chrom und Cyan.",Build=m=>Look("Cyberpunk","Cyber",Color.FromArgb(34,211,238),T(2,"cyber",2,3,3),P(1,236,72,153,4),P(3,34,211,238,3),P(4,34,211,238,4),T(5,"carbon",5,5,3),G(34,211,238,9),P(7,236,72,153,3),P(8,16,8,34,3))},
    new Design{Name="Kaiju",Hint="Monsterkiefer und LED-Zähne, matte Schuppen und Metallohren.",Build=m=>{var l=Look("Kaiju","Kaiju",Color.FromArgb(20,220,230),T(2,"kaiju",2,4,2),T(1,"kaiju",2,3,2),P(3,74,89,77,1),P(4,66,98,78,2),P(5,30,41,37,2),G(45,135,150,4),P(7,12,22,18,2),P(8,14,24,19,2));return l;}},
    new Design{Name="Schattenjäger",Hint="Dunkle Aura, blaue Flammen, kalter Blick.",Build=m=>{var l=Look("Schattenjäger","Schatten",Color.FromArgb(110,160,255),T(2,"shadow",2,3,2),P(1,26,26,38,4),P(3,20,20,30,3),P(4,80,120,255,3),T(5,"shadow",3,3,2),G(70,110,255,10),P(7,60,80,200,3),P(8,6,6,14,3));return l;}},
    new Design{Name="Anime",Hint="Pastell, Glitzer und Comic-Licht.",Build=m=>Look("Anime","Anime",Color.FromArgb(110,190,255),T(2,"anime",3,5,5),P(1,255,182,213,5),P(3,255,255,255,5),P(4,180,140,255,5),P(5,190,170,255,5),G(255,120,200,7),P(7,120,90,170,5),P(8,40,30,70,5))},
    new Design{Name="Sakura",Hint="Kirschblüten auf Creme, Gold bleibt.",Build=m=>Look("Sakura","Herz",Color.FromArgb(255,130,190),T(2,"sakura",3,5,5),P(1,255,214,120,4),P(3,255,160,200,5),G(255,140,200,8),P(7,200,120,160,5))},
    new Design{Name="Manga",Hint="Rasterpunkte, Tusche und ein roter Akzent.",Build=m=>Look("Manga","Böse",Color.FromArgb(255,60,60),T(2,"tone",4,5,5),P(1,245,245,245,5),P(3,20,20,20,5),P(4,20,20,20,5),P(5,245,245,245,5),G(255,50,50,8),P(7,10,10,10,5))},
    new Design{Name="Vulkan",Hint="Glühende Lava unter schwarzem Gestein.",Build=m=>Look("Vulkan","Flamme",Color.FromArgb(255,140,40),T(2,"lava",2,4,2),P(1,40,30,30,2),T(3,"lava",3,4,2),P(4,255,120,30,3),G(255,110,20,9))},
    new Design{Name="Drache",Hint="Rote Schuppen mit Goldrand.",Build=m=>Look("Drache","Schlitz",Color.FromArgb(255,200,60),T(2,"dragon",2,5,2),P(1,240,190,80,4),T(3,"dragon",3,5,2),P(4,240,190,80,4),G(255,170,40,8))},
    new Design{Name="Frost",Hint="Eis, Silber und kaltes Leuchten.",Build=m=>Look("Frost","Kristall",Color.FromArgb(150,230,255),T(2,"ice",2,5,3),P(1,-1,0,0,4),P(3,200,235,255,3),G(120,220,255,8))},
    new Design{Name="Galaxie",Hint="Nebel und Sterne auf der Hülle.",Build=m=>Look("Galaxie","Stern",Color.FromArgb(255,150,230),T(2,"galaxy",2,6,3),P(1,150,90,255,1),T(3,"galaxy",3,6,3),G(255,120,230,8))},
    new Design{Name="Holo",Hint="Schillernde Folie in Pastell.",Build=m=>Look("Holo","Herz",Color.FromArgb(255,130,200),T(2,"holo",2,5,3),P(1,250,250,255,3),G(120,255,230,8))},
    new Design{Name="Tiger",Hint="Streifen, schwarze Akzente, Schnurrhaare.",Build=m=>{var l=Look("Tiger","Katze",Color.FromArgb(255,210,60),T(2,"tiger",2,5,2),P(1,25,20,18,2),T(3,"tiger",2,5,2),P(4,25,20,18,2),G(255,170,40,8));l.Strokes=Whiskers(m,Color.White,2);return l;}},
    new Design{Name="Carbon Racer",Hint="Carbon mit Rennrot.",Build=m=>Look("Carbon Racer","Cyber",Color.FromArgb(255,60,60),T(2,"carbon",4,5,3),P(1,230,30,40,3),P(3,230,30,40,3),P(4,240,240,240,3),G(255,40,40,8))},
    new Design{Name="Tarnung",Hint="Feldgrau und mattes Oliv.",Build=m=>Look("Tarnung","Pixel",Color.FromArgb(130,255,90),T(2,"camo",3,5,2),P(1,85,95,60,2),P(3,85,95,60,2),G(130,255,90,7))},
    new Design{Name="Waben-Mech",Hint="Wabenpanzer und Goldchrom.",Build=m=>Look("Waben-Mech","Cyber",Color.FromArgb(255,200,80),T(2,"hex",3,5,1),P(1,245,200,90,4),P(4,245,200,90,4),G(255,200,80,8))},
  };
}

sealed class FigurePaintStudio : Form {
  public Func<string,bool,string,Task<string>> PackRequest;
  public Func<string,bool,Task> ModelSelection;
  bool skinGallery;
  bool packsBusy;
  public const int RenderScale=3,FlatSize=512;
  /* Augen-Vorlagen: einfache Formen, gespiegelt für beide Augen. Mund nur bei freundlichen Formen. */
  public static readonly string[] Templates={"Rund","Herz","Stern","Pixel","Katze","Anime","Cyber","Schlitz","Böse","Kristall","Flamme","Schatten","Kaiju"};
  public static byte[] Template(string name,Color color){
    var face=new byte[FigureModel.FaceW*FigureModel.FaceH*4];int W=FigureModel.FaceW,H=FigureModel.FaceH;
    Action<int,int,Color,int> set=(x,y,c,a)=>{if(x<0||y<0||x>=W/2||y>=H)return;foreach(int xx in new[]{x,W-1-x}){int o=(y*W+xx)*4;face[o]=c.R;face[o+1]=c.G;face[o+2]=c.B;face[o+3]=(byte)a;}};
    Func<Color,int,Color> lighter=(c,k)=>Color.FromArgb(255,Math.Min(255,c.R+k),Math.Min(255,c.G+k),Math.Min(255,c.B+k));
    Func<Color,float,Color> darker=(c,k)=>Color.FromArgb(255,(int)(c.R*k),(int)(c.G*k),(int)(c.B*k));
    Color hi=lighter(color,90);
    int cx=13,cy=13;
    for(int y=0;y<H;y++)for(int x=0;x<W/2;x++){
      float dx=x+0.5f-cx,dy=y+0.5f-cy;
      switch(name){
        case "Rund":if(dx*dx+dy*dy<=30)set(x,y,color,255);break;
        case "Herz":{float u=dx/6.5f,v=-(dy-0.5f)/6.5f;float q=u*u+v*v-1;if(q*q*q-u*u*v*v*v<=0)set(x,y,color,255);}break;
        case "Stern":{float a=(float)Math.Atan2(dy,dx),r=(float)Math.Sqrt(dx*dx+dy*dy);if(r<=3.2f+3.6f*(float)Math.Pow(Math.Abs(Math.Cos(a*2.5)),3))set(x,y,color,255);}break;
        case "Pixel":if(Math.Abs(dx)<=4&&Math.Abs(dy)<=4)set(x,y,color,255);break;
        case "Katze":if(Math.Abs(dy+Math.Abs(dx)*0.7f-1)<=1.2f&&Math.Abs(dx)<=5)set(x,y,color,255);break;
        case "Anime":{float e=(dx/6f)*(dx/6f)+(dy/7.5f)*(dy/7.5f);if(e>1)break;float p=(dx/2.6f)*(dx/2.6f)+((dy+0.5f)/3.6f)*(dy+0.5f)/3.6f;
          set(x,y,dy<-4.5f?darker(color,0.45f):p<=1?darker(color,0.35f):dy>2?lighter(color,60):color,255);}break;
        case "Cyber":if(Math.Abs(dy)<=1.6f&&dx>=-8&&dx<=8)set(x,y,dx>6?hi:color,255);else if(Math.Abs(dy)<=0.6f&&dx>8&&dx<=10)set(x,y,color,150);break;
        case "Schlitz":{float e=(dx/5.5f)*(dx/5.5f)+(dy/6.5f)*(dy/6.5f);if(e<=1&&Math.Abs(dx)>1.1f)set(x,y,e<0.45f?lighter(color,40):color,255);}break;
        case "Kaiju":
        case "Böse":if(Math.Abs(dx)<=6&&dy<=2.5f&&dy>=-3.5f+(dx+6)*0.45f)set(x,y,color,255);break;
        case "Fuchs":if(Math.Abs(dx)<=7&&Math.Abs(dy+dx*0.3f)<=2.5f)set(x,y,Math.Abs(dx)<1?Color.FromArgb(255,245,210):color,255);break;
        case "Roboter":if(Math.Abs(dx)<=7&&Math.Abs(dy)<=5&&(Math.Abs(dx)>=5||Math.Abs(dy)>=3||((int)dx%3==0&&Math.Abs(dy)<1)))set(x,y,color,255);break;
        case "Alien":if(dx*dx/45+dy*dy/64<=1&&Math.Abs(dx)>1.5f)set(x,y,Math.Abs(dx)>5?hi:color,255);break;
        case "Schlafend":if(Math.Abs(dx)<7&&Math.Abs(dy-3+dx*dx/16)<0.9f)set(x,y,color,255);break;
        case "Totenkopf":if(Math.Abs(dx-dy)<1.2f&&Math.Abs(dx)<5||Math.Abs(dx+dy)<1.2f&&Math.Abs(dx)<5)set(x,y,Color.FromArgb(255,110,110),255);break;
        case "Regenbogen":if(dx*dx+dy*dy<=38){float a=(x+y*0.5f)/8f;set(x,y,Color.FromArgb((int)(155+100*Math.Sin(a)),(int)(155+100*Math.Sin(a+2.1)),(int)(155+100*Math.Sin(a+4.2))),255);}break;
        case "Kristall":if(Math.Abs(dx)+Math.Abs(dy)*0.8f<=6)set(x,y,Math.Abs(dx)+Math.Abs(dy)*0.8f<=2.5f?hi:color,255);break;
        case "Flamme":{bool on=dy>=-1?(dx/4.5f)*(dx/4.5f)+((dy-1.5f)/4.5f)*((dy-1.5f)/4.5f)<=1:dy>=-9&&Math.Abs(dx)<=(dy+9)*0.55f;if(on)set(x,y,dy>2?lighter(color,70):color,255);}break;
        case "Schatten":{float line=dx*-0.3f;if(dx>=-6&&dx<=4&&Math.Abs(dy-line)<=1.4f-Math.Max(0,dx-1)*0.15f)set(x,y,dx>1?hi:color,255);else if(dx>4&&dx<=7&&Math.Abs(dy-line)<=0.6f)set(x,y,color,(int)(200-(dx-4)*45));}break;
      }
    }
    if(name=="Rund"||name=="Pixel"||name=="Anime"){set(cx+1,cy-3,Color.White,255);set(cx+2,cy-3,Color.White,255);set(cx+1,cy-2,Color.White,255);if(name=="Anime"){set(cx-2,cy+3,Color.White,255);}}
    /* Kleiner Mund in der Mitte, wie beim Original. */
    if(new[]{"Rund","Herz","Stern","Pixel","Anime","Kristall"}.Contains(name))for(int x=21;x<=26;x++){int y=x==21||x==26?23:24;int o=(y*W+x)*4;face[o]=color.R;face[o+1]=color.G;face[o+2]=color.B;face[o+3]=255;}
    if(name=="Katze"){for(int x=19;x<=28;x++){int y=24-(x==23||x==24?0:1);int o=(y*W+x)*4;face[o]=color.R;face[o+1]=color.G;face[o+2]=color.B;face[o+3]=255;}}
    // LED fangs stay inside the face canvas: no shell/back projection, and a clear eye band.
    if(name=="Kaiju")foreach(int centre in new[]{7,18})for(int x=centre-4;x<=centre+4;x++){
      int length=centre==7?7:5;
      for(int y=0;y<length;y++)if(Math.Abs(x-centre)<=4*(length-1-y)/(float)(length-1)){
        var ivory=Color.FromArgb(240,230,190);set(x,2+y,ivory,255);set(x,H-3-y,ivory,255);
      }
    }
    return face;
  }
  public static void ExportEyePacks(string dir){
    Directory.CreateDirectory(dir);
    var specs=new[]{new[]{"fuchs-v1","Fuchsblick","Fuchs","FFA83D"},new[]{"alien-v1","Alien","Alien","7AFF8E"},new[]{"roboter-v1","Scanner","Roboter","52E5FF"},new[]{"schlafend-v1","Traumzeit","Schlafend","BC9DFF"},new[]{"regenbogen-v1","Regenbogen","Regenbogen","FFFFFF"},new[]{"totenkopf-v1","Knochenblick","Totenkopf","FF6666"},new[]{"herz-v1","Herzchen","Herz","FF85BF"},new[]{"stern-v1","Sternenblick","Stern","FFDD72"},new[]{"kaiju-v1","Kaiju-LED","Kaiju","14DCE6"},new[]{"anime-v1","Anime","Anime","8AD7FF"}};
    foreach(var spec in specs){
      var c=ColorTranslator.FromHtml("#"+spec[3]);byte[] pixels=Template(spec[2],c);
      File.WriteAllText(Path.Combine(dir,spec[0]+".json"),TecMon.Json.Serialize(new Dictionary<string,object>{{"format","tecmon-eyes"},{"version",1},{"pixels",Convert.ToBase64String(pixels)}}),new UTF8Encoding(false));
      using(var image=new Bitmap(FigureModel.FaceW,FigureModel.FaceH)){
        for(int y=0;y<image.Height;y++)for(int x=0;x<image.Width;x++){int o=(y*image.Width+x)*4;image.SetPixel(x,y,Color.FromArgb(pixels[o+3],pixels[o],pixels[o+1],pixels[o+2]));}
        image.Save(Path.Combine(dir,spec[0]+".png"),System.Drawing.Imaging.ImageFormat.Png);
      }
    }
    File.WriteAllText(Path.Combine(dir,"names.json"),TecMon.Json.Serialize(specs),new UTF8Encoding(false));
  }
  public static void ModelGallerySelfTest(string dir,string root){
    Directory.CreateDirectory(dir);string previousRoot=TecMon.Root;TecMon.Root=Path.Combine(root,"tools","cs2-companion");
    try{
      var entries=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model-catalog.json")));
      var items=new List<Dictionary<string,object>>{new Dictionary<string,object>{{"id","tecmon-original"},{"name","TecMon Original"},{"facePack",null}}};
      var replaced=new HashSet<string>(entries.Cast<Dictionary<string,object>>().Where(item=>item.ContainsKey("supersedes")).Select(item=>Convert.ToString(item["supersedes"])));
      foreach(var item in entries.Cast<Dictionary<string,object>>().OrderBy(item=>replaced.Contains(Convert.ToString(item["id"]))?1:0)){
        var copy=new Dictionary<string,object>(item);if(replaced.Contains(Convert.ToString(item["id"])))copy["name"]=Convert.ToString(item["name"])+" · bisherige Version";items.Add(copy);
      }
      string selected="";bool selectedFace=true;
      using(var studio=new FigurePaintStudio(new FigureLook(),value=>Task.FromResult(0))){
        studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-16000,-16000);studio.ShowInTaskbar=false;
        studio.ModelSelection=(id,withFace)=>{selected=id;selectedFace=withFace;return Task.FromResult(0);};
        studio.PackRequest=(route,post,body)=>Task.FromResult(TecMon.Json.Serialize(new Dictionary<string,object>{{"items",items}}));
        studio.Show();studio.SetTab(0);Application.DoEvents();
        var buttons=studio.gallery.Controls.Cast<Control>().SelectMany(card=>card.Controls.OfType<Button>()).Where(b=>b.AccessibleName!=null&&b.AccessibleName.StartsWith("Basismodell ")).ToArray();
        if(buttons.Length!=items.Count)throw new Exception("Designs must contain all model revisions.");
        var kaiju=buttons.First(b=>b.AccessibleName=="Basismodell kaiju-v2");var option=kaiju.Parent.Controls.OfType<CheckBox>().Single();
        if(!option.Checked)throw new Exception("Matching face must be offered by default.");
        Shot(studio,Path.Combine(dir,"all-models.png"));option.Checked=false;kaiju.PerformClick();Application.DoEvents();
        if(selected!="kaiju-v2"||selectedFace)throw new Exception("Model card ignored the optional face choice.");
      }
      Dictionary<string,object> saved=null;
      var look=new FigureLook{Face=Template("Alien",Color.Lime),Effects=new FigureEffects{Saturation=115},Styles=new List<FigureModel.PartStyle>{new FigureModel.PartStyle{Part=2,Finish=2,Tinted=true,Color=Color.ForestGreen}}};
      using(var studio=new FigurePaintStudio(look,value=>{saved=value;return Task.FromResult(0);} )){
        studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-16000,-16000);studio.ShowInTaskbar=false;
        studio.PackRequest=(route,post,body)=>Task.FromResult("{\"items\":[]}");studio.Show();studio.SetTab(4);Application.DoEvents();
        Shot(studio,Path.Combine(dir,"original-eyes.png"));var shellBefore=TecMon.Json.Serialize(studio.Snapshot().ToJson()["parts"]);
        var button=studio.gallery.Controls.Cast<Control>().SelectMany(card=>card.Controls.OfType<Button>()).Single(b=>b.AccessibleName=="TecMon Originalaugen auswählen");button.PerformClick();Application.DoEvents();
        var original=studio.Snapshot();if(original.Face.Any(b=>b!=0)||original.FaceLayers!=null||original.Effects.Saturation!=115||TecMon.Json.Serialize(original.ToJson()["parts"])!=shellBefore)throw new Exception("Original eye choice: pixels="+original.Face.Count(b=>b!=0)+",layers="+(original.FaceLayers!=null)+",saturation="+original.Effects.Saturation+",styles="+original.Styles.Count);
        studio.Undo();if(!studio.Snapshot().Face.SequenceEqual(look.Face))throw new Exception("Original eye undo lost custom face.");
        studio.Redo();studio.SaveNow();Application.DoEvents();if(saved==null||(saved.ContainsKey("face")&&saved["face"]!=null)||saved.ContainsKey("faceLayers"))throw new Exception("Original eyes must save the native animated face.");studio.Close();
      }
    }finally{TecMon.Root=previousRoot;}
  }
  public static void EyeUiSelfTest(string dir,string root){
    Directory.CreateDirectory(dir);
    var catalog=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(root,"tools/cs2-companion/public/figure-eyes/catalog.json")));
    bool installed=false;int downloads=0,saves=0;Dictionary<string,object> saved=null;
    string id="alien-v1";var data=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(root,"assets/figure-eyes-v1/"+id+".json")));string pixels=Convert.ToString(data["pixels"]);
    using(var studio=new FigurePaintStudio(new FigureLook{Effects=new FigureEffects{Saturation=115},Styles=new List<FigureModel.PartStyle>{new FigureModel.PartStyle{Part=2,Finish=2,Tinted=true,Color=Color.ForestGreen}}},value=>{saved=value;saves++;return Task.FromResult(0);} )){
      studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-16000,-16000);studio.ShowInTaskbar=false;
      studio.PackRequest=(route,post,body)=>{
        object response;
        if(route=="/api/figure-eyes"){
          var item=new Dictionary<string,object>{{"id",id},{"name","Alien"},{"size",8260},{"installed",installed},{"preview",Convert.ToBase64String(File.ReadAllBytes(Path.Combine(root,"tools/cs2-companion/public/figure-eyes/"+id+".png")))}};
          response=new Dictionary<string,object>{{"items",new[]{item}}};
        }
        else if(route=="/api/figure-eyes/install"){installed=true;downloads++;response=new Dictionary<string,object>{{"installed",true}};}
        else if(route=="/api/figure-eyes/remove"){installed=false;response=new Dictionary<string,object>{{"installed",false}};}
        else if(route.StartsWith("/api/figure-eyes/face?"))response=new Dictionary<string,object>{{"face",pixels}};
        else throw new Exception("Unexpected eye request: "+route);
        return Task.FromResult(TecMon.Json.Serialize(response));
      };
      studio.Show();studio.SetTab(4);Application.DoEvents();var before=studio.Snapshot();
      Action<string> click=text=>{var button=studio.gallery.Controls.Cast<Control>().SelectMany(c=>c.Controls.OfType<Button>()).First(b=>b.Text==text&&b.AccessibleName!="TecMon Originalaugen auswählen");button.PerformClick();Application.DoEvents();};
      click("Download");if(downloads!=1||!installed||studio.dirty)throw new Exception("Augen-Download verändert den Entwurf.");
      click("Auswählen");var selected=studio.Snapshot();if(!selected.Face.SequenceEqual(Convert.FromBase64String(pixels)))throw new Exception("Augen-Auswahl fehlt.");
      var bodyOnly=selected.Clone();bodyOnly.Face=null;if(TecMon.Json.Serialize(bodyOnly.ToJson())!=TecMon.Json.Serialize(before.ToJson()))throw new Exception("Augen-Auswahl verändert die Hülle.");
      studio.Undo();if(TecMon.Json.Serialize(studio.Snapshot().ToJson())!=TecMon.Json.Serialize(before.ToJson()))throw new Exception("Augen-Undo fehlt.");studio.Redo();
      studio.saveButton.PerformClick();Application.DoEvents();if(saves!=1||Convert.ToString(saved["face"])!=pixels)throw new Exception("Augen-Speichern fehlt.");
      studio.SetTab(4);click("Entfernen");if(installed||!studio.Snapshot().Face.SequenceEqual(selected.Face))throw new Exception("Entfernen löscht aktive Augen.");
      // Switching galleries while a mutation is pending must rebuild the active tab on completion.
      var normalRequest=studio.PackRequest;var pendingDownload=new TaskCompletionSource<string>();int skinLists=0;
      studio.PackRequest=(route,post,body)=>{
        if(route=="/api/figure-eyes/install")return pendingDownload.Task;
        if(route=="/api/figure-packs"){skinLists++;return Task.FromResult("{\"items\":[]}");}
        return normalRequest(route,post,body);
      };
      click("Download");studio.SetTab(0);if(!studio.packsBusy||skinLists!=0)throw new Exception("Download did not stay pending.");
      pendingDownload.SetResult("{}");Application.DoEvents();
      if(studio.packsBusy||skinLists!=1||studio.gallery.Controls.Count!=0)throw new Exception("Skin tab retained eye cards after download.");
      studio.PackRequest=normalRequest;
      studio.SetTab(2);studio.DrawModel();Shot(studio,Path.Combine(dir,"eye-gallery-selected.png"));
      foreach(Dictionary<string,object> spec in catalog){
        string key=Convert.ToString(spec["id"]);var pack=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(root,"assets/figure-eyes-v1/"+key+".json")));
        studio.model.SetCustomFace(Convert.FromBase64String(Convert.ToString(pack["pixels"])));studio.model.SetFace("idle",0,0);
        using(var image=studio.model.Render(0,0))image.Save(Path.Combine(dir,key+"-front.png"));
      }
      studio.dirty=false;studio.Close();
    }
    File.WriteAllText(Path.Combine(dir,"result.txt"),"PASS: eye download, selection preserves body, undo/redo, save, uninstall preserves face; ten native faces rendered.");
  }
  public static void DesignPreview(string dir,string name){
    Directory.CreateDirectory(dir);
    using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,RenderScale)){
      var design=FigureDesigns.All.First(x=>string.Equals(x.Name,name,StringComparison.OrdinalIgnoreCase));var look=design.Build(model);look.ApplyTo(model);model.SetFace("idle",0,0);
      foreach(int angle in new[]{0,35,90,180})using(var b=model.Render(angle,0))b.Save(Path.Combine(dir,"view-"+angle+".png"));
      using(var b=model.Flat(1024))b.Save(Path.Combine(dir,"uv.png"));
      for(int k=1;k<FigureModel.PartNames.Length;k++)using(var b=model.Flat(1024,k))b.Save(Path.Combine(dir,"mask-"+k+".png"));
      if(name=="Kaiju"&&(model.Style(9).Finish!=2||model.Style(11).Finish!=1||model.Style(12).Finish!=1))throw new Exception("Kaiju-Materialtrennung falsch.");
    }
    File.WriteAllText(Path.Combine(dir,"result.json"),"{\"rendered\":true}");
  }
  public static void PackPreview(string dir,string assets){
    if(!Application.MessageLoop){
      Exception failure=null;using(var context=new ApplicationContext()){
        EventHandler run=null;run=(sender,e)=>{Application.Idle-=run;try{PackPreview(dir,assets);}catch(Exception error){failure=error;}finally{context.ExitThread();}};
        Application.Idle+=run;Application.Run(context);
      }if(failure!=null)throw failure;return;
    }
    Directory.CreateDirectory(dir);
    string catalogPath=Path.Combine(assets,"catalog.json");var catalog=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(catalogPath));
    using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,RenderScale)){
      foreach(Dictionary<string,object> spec in catalog){
        string id=Convert.ToString(spec["id"]),name=Convert.ToString(spec["name"]);object raw;string legacy=spec.TryGetValue("legacy",out raw)?Convert.ToString(raw):"";
        byte[] bytes=File.ReadAllBytes(Path.Combine(assets,id+".jpg"));FigureSkinPackages.Set(id,bytes);model.SetPackAtlas(id,bytes);
        var look=FigureDesigns.PackLook(model,id,name,legacy,Convert.ToInt32(spec["finish"]));look.ApplyTo(model);model.SetFace("idle",0,0);
        foreach(int angle in new[]{0,35,90,180})using(var image=model.Render(angle,0))image.Save(Path.Combine(dir,id+"-"+angle+".png"));
        using(var image=model.Flat(1024))image.Save(Path.Combine(dir,id+"-uv.png"));
        string design=Path.Combine(dir,id+FigureLook.DesignExtension);look.WriteDesign(design);var restored=FigureLook.ReadDesign(design);
        if(TecMon.Json.Serialize(restored.ToDesign())!=TecMon.Json.Serialize(look.ToDesign()))throw new Exception("Paket-Design verliert Daten: "+id);
        // A fresh instance, at the desktop's actual scale, must render the saved
        // profile exactly like the gallery profile (not merely retain its JSON).
        using(var desktopStream=FigureModelSource.Open())using(var desktop=FigureModel.Load(desktopStream,1)){
          desktop.SetPackAtlas(id,bytes);look.ApplyTo(desktop);desktop.SetFace("idle",0,0);
          using(var expected=desktop.Render(FigureDesigns.PreviewYaw,FigureDesigns.PreviewPitch)){
            FigureLook.Parse(restored.ToJson(),true).ApplyTo(desktop);desktop.SetFace("idle",0,0);
            using(var actual=desktop.Render(FigureDesigns.PreviewYaw,FigureDesigns.PreviewPitch))if(!ImageBytes(expected).SequenceEqual(ImageBytes(actual)))throw new Exception("Gespeicherter Skin sieht anders aus: "+id);
          }
        }
        if(!string.IsNullOrEmpty(legacy)){
          using(var expected=model.Render(35,0)){
            FigureDesigns.All.First(x=>x.Name==legacy).Build(model).ApplyTo(model);model.SetFace("idle",0,0);
            using(var actual=model.Render(35,0))if(!ImageBytes(expected).SequenceEqual(ImageBytes(actual)))throw new Exception("Klassiker und Paket weichen ab: "+id);
          }look.ApplyTo(model);
        }
        if(id=="kaiju-v2"&&(model.Style(9).Finish!=2||model.Style(11).Finish!=1||model.Style(12).Finish!=1))throw new Exception("Kaiju-Materialien falsch.");
        if(id=="cyber-v2"||id=="kaiju-v2")PackageReloadSelfTest(model,restored,id,bytes);
        if(id=="kaiju-v3")FaceIsolationSelfTest(model,look,dir);
      }
    }
    if(catalog.Count>0)PackUiSelfTest(dir,assets,catalog);
    string catalogHash;using(var hash=System.Security.Cryptography.SHA256.Create())catalogHash=BitConverter.ToString(hash.ComputeHash(File.ReadAllBytes(catalogPath))).Replace("-","").ToLowerInvariant();
    string modelHash;using(var input=FigureModelSource.Open())using(var hash=System.Security.Cryptography.SHA256.Create())modelHash=BitConverter.ToString(hash.ComputeHash(input)).Replace("-","").ToLowerInvariant();
    File.WriteAllText(Path.Combine(dir,"result.json"),"{\"rendered\":"+catalog.Count+",\"roundtrip\":true,\"pixelParity\":true,\"classicParity\":15,\"galleryControls\":"+(catalog.Count>0?"true":"false")+",\"modelSha256\":\""+modelHash+"\",\"catalogSha256\":\""+catalogHash+"\"}");
  }
  static void FaceIsolationSelfTest(FigureModel model,FigureLook look,string dir){
    look.ApplyTo(model);model.SetFace("idle",0,0);byte[] back;
    using(var image=model.Render(180,0))back=ImageBytes(image);
    foreach(var expression in new[]{"idle","blink","lookL","lookR"}){
      model.SetFace(expression,expression=="lookL"?-4:expression=="lookR"?4:0,0);
      using(var image=model.Render(0,0))image.Save(Path.Combine(dir,"kaiju-led-"+expression+".png"));
      using(var image=model.Render(180,0))if(!back.SequenceEqual(ImageBytes(image)))throw new Exception("LED-Ausdruck verändert Ohr oder Rückseite: "+expression);
    }
    model.SetCustomFace(null);model.SetFace("idle",0,0);
    using(var image=model.Render(180,0))if(!back.SequenceEqual(ImageBytes(image)))throw new Exception("LED-Gesicht verändert Ohr oder Rückseite.");
    look.ApplyTo(model);model.SetFace("idle",0,0);
    foreach(int angle in new[]{45,135,225,270,315})using(var image=model.Render(angle,0))image.Save(Path.Combine(dir,"kaiju-detail-"+angle+".png"));
  }
  static void PackageReloadSelfTest(FigureModel expectedModel,FigureLook look,string id,byte[] bytes){
    int atlas=Array.IndexOf(FigureModel.AtlasIds,id);
    // Simulate the asynchronous startup race: model loading finishes before
    // Ensure has supplied the skin bytes, then the saved look is applied.
    FigureSkinPackages.Set(id,null);
    using(var pet=new DesktopPet(true))using(var stream=FigureModelSource.Open())using(var desktop=FigureModel.Load(stream,RenderScale)){
      if(desktop.HasAtlas(atlas))throw new Exception("Ladetest braucht ein frisches Modell.");
      FigureSkinPackages.Set(id,bytes);
      typeof(DesktopPet).GetField("paintLook",BindingFlags.Instance|BindingFlags.NonPublic).SetValue(pet,look);
      pet.ApplyLook(desktop);desktop.SetFace("idle",0,0);
      if(!desktop.HasAtlas(atlas))throw new Exception("Desktop-Neuladen verliert die Pakettextur: "+id);
      using(var expected=expectedModel.Render(35,0))using(var actual=desktop.Render(35,0))
        if(!ImageBytes(expected).SequenceEqual(ImageBytes(actual)))throw new Exception("Desktop-Neuladen ändert den Skin: "+id);
    }
    using(var studio=new FigurePaintStudio(look,value=>Task.FromResult(0))){
      if(!studio.model.HasAtlas(atlas))throw new Exception("Studio-Neuladen verliert die Pakettextur: "+id);
      using(var expected=expectedModel.Render(35,0))using(var actual=studio.model.Render(35,0))
        if(!ImageBytes(expected).SequenceEqual(ImageBytes(actual)))throw new Exception("Studio-Neuladen ändert den Skin: "+id);
    }
  }
  static void PackUiSelfTest(string dir,string assets,System.Collections.ArrayList catalog){
    var installed=new HashSet<string>(catalog.Cast<Dictionary<string,object>>().Select(x=>Convert.ToString(x["id"])));string first=Convert.ToString(((Dictionary<string,object>)catalog[0])["id"]);installed.Remove(first);int downloads=0;Dictionary<string,object> saved=null;
    using(var studio=new FigurePaintStudio(new FigureLook(),value=>{saved=value;return Task.FromResult(0);})){
      studio.StartPosition=FormStartPosition.Manual;studio.ShowInTaskbar=false;studio.Location=new Point(-30000,-30000);
      studio.PackRequest=(route,post,body)=>{
        string id=post?Convert.ToString(TecMon.Json.Deserialize<Dictionary<string,object>>(body)["id"]):route.Split('=').Last();
        if(route=="/api/figure-packs"){
          var items=new List<Dictionary<string,object>>();foreach(Dictionary<string,object> spec in catalog){string k=Convert.ToString(spec["id"]);var item=new Dictionary<string,object>(spec);item["installed"]=installed.Contains(k);if(!item.ContainsKey("legacy"))item["legacy"]="";using(var source=Image.FromFile(Path.Combine(dir,k+"-35.png")))using(var thumb=new Bitmap(source,new Size(200,130)))using(var memory=new MemoryStream()){thumb.Save(memory,System.Drawing.Imaging.ImageFormat.Jpeg);item["preview"]=Convert.ToBase64String(memory.ToArray());}items.Add(item);}return Task.FromResult(TecMon.Json.Serialize(new Dictionary<string,object>{{"items",items}}));
        }
        if(route=="/api/figure-packs/install"){downloads++;installed.Add(id);return Task.FromResult("{}");}
        if(route=="/api/figure-packs/remove"){installed.Remove(id);return Task.FromResult("{}");}
        if(route.StartsWith("/api/figure-packs/atlas?id=")&&installed.Contains(id))return Task.FromResult(TecMon.Json.Serialize(new Dictionary<string,object>{{"image",Convert.ToBase64String(File.ReadAllBytes(Path.Combine(assets,id+".jpg")))}}));
        throw new Exception("Unerwartete Paket-Anfrage.");
      };
      studio.Show();studio.SetTab(0);Application.DoEvents();if(downloads!=0)throw new Exception("Galerie lädt ungefragt Pakete.");
      Func<Panel> card=()=>studio.gallery.Controls.OfType<Panel>().First();
      card().Controls.OfType<Button>().First(b=>b.Text=="Download").PerformClick();Application.DoEvents();
      if(downloads!=1||studio.Snapshot().Styles.Any())throw new Exception("Download ändert den Entwurf.");
      Shot(studio,Path.Combine(dir,"studio-pack-gallery.png"));
      card().Controls.OfType<Button>().First(b=>b.Text=="Auswählen").PerformClick();Application.DoEvents();
      if(studio.tab!=1||studio.mode!=Mode.Model||studio.turn.Value!=FigureDesigns.PreviewYaw||studio.tilt.Value!=FigureDesigns.PreviewPitch)throw new Exception("Skin-Auswahl zeigt keine passende beleuchtete 3D-Vorschau.");
      int atlas=Array.IndexOf(FigureModel.AtlasIds,first);if(!studio.Snapshot().Styles.Any(s=>s.Atlas==atlas))throw new Exception("Paket wird nicht ausgewählt.");
      studio.Undo();if(studio.Snapshot().Styles.Any(s=>s.Atlas==atlas))throw new Exception("Paket-Undo falsch.");studio.Redo();studio.SaveNow();Application.DoEvents();
      if(saved==null||!FigureLook.Parse(saved,true).Styles.Any(s=>s.Atlas==atlas))throw new Exception("Paket wird nicht gespeichert.");
      studio.SetTab(0);card().Controls.OfType<Button>().First(b=>b.Text=="Entfernen").PerformClick();Application.DoEvents();
      if(installed.Contains(first)||studio.model.HasAtlas(atlas)||studio.Snapshot().Styles.Any(s=>s.Atlas==atlas))throw new Exception("Paket wird nicht entfernt.");
      Shot(studio,Path.Combine(dir,"studio-pack-removed.png"));studio.dirty=false;studio.Close();
    }
  }
  public static void SelfTest(string dir){
    // The CLI self-test also needs normal WinForms/OLE teardown after native menu tests.
    if(!Application.MessageLoop){
      Exception failure=null;
      using(var context=new ApplicationContext()){
        EventHandler run=null;run=(sender,e)=>{Application.Idle-=run;try{SelfTest(dir);}catch(Exception error){failure=error;}finally{context.ExitThread();}};
        Application.Idle+=run;Application.Run(context);
      }
      if(failure!=null)throw new InvalidOperationException("Malstudio-Selbsttest fehlgeschlagen.",failure);
      return;
    }
    Directory.CreateDirectory(dir);
    SideSelfTest(dir);
    ReliefSelfTest(dir);EffectsSelfTest(dir);
    byte[] data;
    using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,RenderScale)){
      using(var before=model.Render(0,0))before.Save(Path.Combine(dir,"before.png"));
      model.BeginStroke();int hits=0;for(int y=40*RenderScale;y<110*RenderScale;y+=8*RenderScale)for(int x=60*RenderScale;x<140*RenderScale;x+=8*RenderScale)hits+=model.PaintAt(x,y,3*RenderScale,Color.FromArgb(210,45,170),false);
      if(hits==0)throw new Exception("Keine bemalbare Fläche getroffen.");data=model.PaintData;
      AssertRenderCache(model,"Pinselzug");
      model.SetPaint(new byte[256*256*4]);AssertRenderCache(model,"Bemalung zurücksetzen");
      model.SetPaint(data);AssertRenderCache(model,"Bemalung wiederherstellen");
      using(var after=model.Render(0,0))after.Save(Path.Combine(dir,"painted.png"));
      using(var rotated=model.Render(40,0))rotated.Save(Path.Combine(dir,"rotated.png"));
      model.SetFace("happy");using(var happy=model.Render(0,0))happy.Save(Path.Combine(dir,"happy.png"));
      model.SetFace("idle",model.GazeRangeX,0);using(var right=model.Render(0,0))right.Save(Path.Combine(dir,"gaze-right.png"));
      model.SetFace("idle",0,0);
      using(var flat=model.Flat(FlatSize))flat.Save(Path.Combine(dir,"flat.png"));
      using(var flat=model.Flat(FlatSize,3))flat.Save(Path.Combine(dir,"flat-ears.png"));
      if(model.PaintFlat(128,128,200,Color.Red,false)==0)throw new Exception("Flaches Malen trifft nichts.");
      /* Teile: jedes Teil muss vorkommen; Pinsel mit Teilwahl trifft nur sein Teil. */
      if(!FigureModel.PartMatches(14,9)||!FigureModel.PartMatches(14,10)||FigureModel.PartMatches(14,11)||!FigureModel.PartMatches(3,12)||!FigureModel.PartMatches(6,17)||FigureModel.PartMatches(15,9))throw new Exception("Teilgruppen überlappen falsch.");
      var legacy=new FigureModel.PartStyle{Part=3,Finish=1};model.SetStyles(new[]{legacy});if(model.Style(11).Finish!=1||model.Style(12).Finish!=1)throw new Exception("Alte Ohr-Materialien gehen verloren.");
      model.SetStyle(new FigureModel.PartStyle{Part=11,Finish=2});if(model.Style(12).Finish!=1)throw new Exception("Ohr-Material greift auf anderes Ohr über.");
      model.SetStyle(new FigureModel.PartStyle{Part=11});if(model.Style(11).Finish!=0)throw new Exception("Altes Gruppenmaterial erscheint erneut.");model.SetStyles(null);
      var map=model.PartMap;var counts=new int[FigureModel.PartNames.Length];foreach(var k in map)counts[k]++;
      for(int k=1;k<counts.Length;k++)if(FigureModel.IsSurface(k)&&counts[k]==0)throw new Exception("Teil fehlt: "+FigureModel.PartNames[k]);
      model.SetPaint(new byte[256*256*4]);model.Render(0,0).Dispose();model.BeginStroke();
      for(int y=20*RenderScale;y<120*RenderScale;y+=4*RenderScale)for(int x=10*RenderScale;x<190*RenderScale;x+=4*RenderScale)model.PaintAt(x,y,3*RenderScale,Color.FromArgb(40,220,120),false,3,1);
      if(model.PaintParts.Any(k=>k!=0&&!FigureModel.PartMatches(3,k)))throw new Exception("Teilmaske falsch.");
      using(var ears=model.Render(25,0))ears.Save(Path.Combine(dir,"parts-ears-painted.png"));
      model.SetPaint(new byte[256*256*4]);
      var colors=new[]{Color.Empty,Color.FromArgb(255,200,40),Color.FromArgb(90,90,110),Color.FromArgb(40,220,120),Color.FromArgb(60,120,255),Color.FromArgb(255,80,80),Color.FromArgb(200,60,255),Color.FromArgb(30,30,30),Color.FromArgb(0,160,160)};
      model.SetStyles(Enumerable.Range(1,FigureModel.PartNames.Length-1).Select(k=>new FigureModel.PartStyle{Part=k,Tinted=true,Color=colors[k<9?k:k==9||k==10||k==19?1:k==11||k==12?3:k==13?2:6],Finish=2}));
      using(var parts=model.Render(0,0))parts.Save(Path.Combine(dir,"parts.png"));using(var parts=model.Render(70,-10))parts.Save(Path.Combine(dir,"parts-side.png"));using(var parts=model.Render(180,0))parts.Save(Path.Combine(dir,"parts-back.png"));
      model.SetStyles(null);
      for(int k=0;k<15;k++)if(!model.HasAtlas(k))throw new Exception("Design-Atlas fehlt: "+FigureModel.AtlasIds[k]);
      for(int k=0;k<FigureModel.PatternIds.Length;k++)if(!model.HasPattern(k))throw new Exception("Muster fehlt: "+FigureModel.PatternIds[k]);
      /* Alle fertigen Designs vorn und gedreht, dazu als Datei hin und zurück. */
      foreach(var design in FigureDesigns.All){
        var look=design.Build(model);look.ApplyTo(model);model.SetFace("",0,0);model.SetFace("idle",0,0);model.Time=0.4;
        string slug=new string(design.Name.ToLowerInvariant().Select(ch=>char.IsLetterOrDigit(ch)?ch:'-').ToArray()).Replace("ä","ae");
        using(var a=model.Render(0,0))a.Save(Path.Combine(dir,"design-"+slug+".png"));using(var b=model.Render(35,-8))b.Save(Path.Combine(dir,"design-"+slug+"-side.png"));
        using(var b=model.Render(180,0))b.Save(Path.Combine(dir,"design-"+slug+"-back.png"));using(var b=model.Flat(1024))b.Save(Path.Combine(dir,"design-"+slug+"-uv.png"));
        string file=Path.Combine(dir,slug+FigureLook.DesignExtension);look.WriteDesign(file);var back=FigureLook.ReadDesign(file);
        if(TecMon.Json.Serialize(back.ToDesign())!=TecMon.Json.Serialize(look.ToDesign()))throw new Exception("Design-Datei verändert: "+design.Name);
      }
      new FigureLook().ApplyTo(model);model.SetFace("",0,0);model.SetFace("idle",0,0);
      /* Eigene Augen und 3D-Striche mit allen Effekten. */
      model.SetCustomFace(Template("Katze",Color.FromArgb(120,230,255)));model.SetFace("",0,0);model.SetFace("idle",0,0);
      using(var eyes=model.Render(0,0))eyes.Save(Path.Combine(dir,"eyes-cat.png"));
      foreach(var t in Templates){model.SetCustomFace(Template(t,Color.FromArgb(255,120,200)));model.SetFace("",0,0);model.SetFace("idle",0,0);using(var e=model.Render(0,0))e.Save(Path.Combine(dir,"eyes-"+t.ToLowerInvariant().Replace("ö","oe")+".png"));}
      var whiskers=FigureDesigns.Whiskers(model,Color.White,1);for(int i=0;i<whiskers.Count;i++){whiskers[i].Effect=1+i%(FigureModel.StrokeEffects.Length-1);whiskers[i].Shape=i%3;whiskers[i].Strength=3+i;whiskers[i].HasColor2=true;whiskers[i].Color2=Color.FromArgb(255,80,200);if(!model.AddStroke(whiskers[i]))throw new Exception("3D-Strich abgelehnt.");}
      if(!model.Animated)throw new Exception("Strich-Effekte fehlen.");
      using(var cat=model.Render(0,0))cat.Save(Path.Combine(dir,"whiskers.png"));model.Time=0.7;using(var later=model.Render(35,-10))later.Save(Path.Combine(dir,"whiskers-effects.png"));model.Time=0;
      model.SetFace("blink",0,0);using(var blink=model.Render(0,0))blink.Save(Path.Combine(dir,"blink.png"));
      var json=FigureLook.From(model,Template("Katze",Color.White)).ToJson();var again=FigureLook.Parse(TecMon.Json.Deserialize<Dictionary<string,object>>(TecMon.Json.Serialize(json)),true);
      if(TecMon.Json.Serialize(again.ToJson())!=TecMon.Json.Serialize(json))throw new Exception("Speicherformat verändert.");
      new FigureLook().ApplyTo(model);model.SetFace("idle",0,0);
      model.Effects.Brightness=35;double dark=0,light=0;using(var b=model.Render(0,0)){b.Save(Path.Combine(dir,"effect-dark.png"));for(int y=0;y<b.Height;y+=3)for(int x=0;x<b.Width;x+=3){var c=b.GetPixel(x,y);dark+=c.R+c.G+c.B;}}
      model.Effects.Brightness=200;using(var b=model.Render(0,0)){b.Save(Path.Combine(dir,"effect-bright.png"));for(int y=0;y<b.Height;y+=3)for(int x=0;x<b.Width;x+=3){var c=b.GetPixel(x,y);light+=c.R+c.G+c.B;}}
      if(light<=dark*1.2)throw new Exception("Globale Helligkeit wirkt nicht.");
      if(!FigureModel.LightsReady)throw new Exception("3D-Lichter sind aus (Farbtabelle zu spät gefüllt).");
      if(model.MendedSlivers<1)throw new Exception("Splitter unter dem Visier nicht repariert (pinker Punkt).");
      double sideDark=0,sideLight=0;model.Effects.Brightness=35;using(var b=model.SideImage(0,256,0)){b.Save(Path.Combine(dir,"effect-dark-2d.png"));for(int y=0;y<b.Height;y+=3)for(int x=0;x<b.Width;x+=3){var c=b.GetPixel(x,y);sideDark+=c.R+c.G+c.B;}}
      model.Effects.Brightness=200;using(var b=model.SideImage(0,256,0)){b.Save(Path.Combine(dir,"effect-bright-2d.png"));for(int y=0;y<b.Height;y+=3)for(int x=0;x<b.Width;x+=3){var c=b.GetPixel(x,y);sideLight+=c.R+c.G+c.B;}}
      if(sideLight<=sideDark*1.2)throw new Exception("Helligkeit wirkt nicht in der 2D-Ansicht.");
      var materialSums=new long[FigureModel.Finishes.Length];
      for(int finish=0;finish<FigureModel.Finishes.Length;finish++){model.Effects=new FigureEffects{Finish=finish};using(var b=model.Render(20,0)){b.Save(Path.Combine(dir,"effect-material-"+finish+".png"));for(int y=0;y<b.Height;y+=2)for(int x=0;x<b.Width;x+=2){var c=b.GetPixel(x,y);materialSums[finish]+=c.R*3+c.G*5+c.B*7;}}
        if(finish>0&&Math.Abs(materialSums[finish]-materialSums[0])<materialSums[0]/200)throw new Exception("Material wirkt nicht sichtbar: "+FigureModel.Finishes[finish]);
        using(var swatch=FigureModel.MaterialSwatch(finish,48))swatch.Save(Path.Combine(dir,"material-swatch-"+finish+".png"));}
      model.Effects=new FigureEffects{Brightness=135,Contrast=115,Saturation=70,Glow=80,Finish=6,Roughness=35,Metal=12,Rim=50};
      using(var b=model.Render(20,0))b.Save(Path.Combine(dir,"effect-combined.png"));
      var fxLook=FigureLook.From(model,null);string fxFile=Path.Combine(dir,"effects"+FigureLook.DesignExtension);fxLook.WriteDesign(fxFile);var fxBack=FigureLook.ReadDesign(fxFile);
      if(TecMon.Json.Serialize(fxLook.ToJson())!=TecMon.Json.Serialize(fxBack.ToJson()))throw new Exception("Modelleffekte gehen beim Export verloren.");
      fxBack.ApplyTo(model);if(!model.HasStyles||model.Effects.Brightness!=135||model.Effects.Finish!=6)throw new Exception("Modelleffekte nach Laden fehlen.");
    }
    var start=FigureLook.Parse(new Dictionary<string,object>{{"pixels",Convert.ToBase64String(data)}},true);start.Face=Template("Herz",Color.FromArgb(255,80,170));
    using(var studio=new FigurePaintStudio(start,d=>Task.FromResult(0))){studio.StartPosition=FormStartPosition.Manual;studio.ShowInTaskbar=false;studio.Location=new Point(-30000,-30000);studio.Show();Application.DoEvents();
      studio.SetTab(1);var groups=studio.paintRows.Where(c=>Convert.ToString(c.Tag)=="part-details").ToArray();
      if(groups.Length!=3||groups.Any(c=>c.Visible))throw new Exception("Teilgruppen sind nicht eingeklappt.");
      var expand=studio.paintRows.SelectMany(c=>c.Controls.Cast<Control>()).OfType<Button>().First(c=>c.AccessibleName=="Gruppe aufklappen");expand.PerformClick();studio.SetMode(Mode.Flat);
      if(!groups[0].Visible||groups.Skip(1).Any(c=>c.Visible))throw new Exception("Teilgruppen verlieren ihren Zustand.");
      studio.SetPart(14);studio.SetFinish(2);if(studio.model.Style(9).Finish!=2||studio.model.Style(10).Finish!=2||studio.model.Style(11).Finish!=0)throw new Exception("Gesichtsmaterial verändert andere Gruppen.");
      studio.ApplyLook(FigureDesigns.All.First(x=>x.Name=="Kaiju").Build(studio.model),"Kaiju: Gesicht und Ohren getrennt gestalten.");studio.SetMode(Mode.Model);studio.SetPart(14);studio.DrawModel();Shot(studio,Path.Combine(dir,"studio-parts.png"));
      expand.PerformClick();studio.SetPart(0);
      /* Ab 0.67: Effekte-Menü zu, Mehrfachauswahl, ein Klick färbt alle gewählten Bereiche, „Nur Farbton“ behält das Material. */
      if(studio.partEffectButtons.Count!=PartEffects.Length||studio.partEffectButtons.Any(x=>x.Parent.Visible)||studio.finishButtons.Any(x=>x.Parent.Visible))throw new Exception("Effekte-Menü ist nicht eingeklappt.");
      studio.folds["EFFEKTE"].PerformClick();if(studio.partEffectButtons.Any(x=>!x.Parent.Visible))throw new Exception("Effekte-Menü öffnet nicht.");
      var fxBefore=studio.Snapshot();studio.SetPart(0);studio.TogglePart(11);studio.TogglePart(12);
      if(studio.picked.Count!=2)throw new Exception("Mehrfachauswahl fehlt.");
      int glut=Array.FindIndex(PartEffects,x=>x.Name=="Glut");studio.partEffectButtons[glut].PerformClick();
      if(studio.model.Style(11).Finish!=16||studio.model.Style(12).Finish!=16||!studio.model.Style(11).Tinted||studio.model.Style(12).Color.ToArgb()!=PartEffects[glut].Color.ToArgb())throw new Exception("Effekt färbt nicht alle gewählten Bereiche.");
      if(studio.model.Style(13).Finish==16||studio.model.Style(9).Finish==16)throw new Exception("Effekt verändert nicht gewählte Bereiche.");
      studio.SetColor(Color.FromArgb(40,200,90),true);studio.partEffectButtons[0].PerformClick();
      if(studio.model.Style(11).Finish!=16||studio.model.Style(11).Color.ToArgb()!=Color.FromArgb(40,200,90).ToArgb())throw new Exception("„Nur Farbton“ verliert das Material oder die Farbe.");
      studio.SetMode(Mode.Model);studio.DrawModel();Shot(studio,Path.Combine(dir,"studio-effects-menu.png"));
      studio.Undo();studio.Undo();if(TecMon.Json.Serialize(studio.Snapshot().ToJson())!=TecMon.Json.Serialize(fxBefore.ToJson()))throw new Exception("Effekt-Rückgängig fehlerhaft.");
      studio.TogglePart(3);if(studio.picked.Count!=1||studio.picked[0]!=3)throw new Exception("Gruppe ersetzt ihre Flächen nicht.");
      studio.TogglePart(11);if(studio.picked.Count!=1||studio.picked[0]!=11)throw new Exception("Fläche löst ihre Gruppe nicht auf.");
      studio.TogglePart(12);studio.FillPart();var fillParts=studio.model.PaintParts;var fillPixels=studio.model.PaintData;
      bool hit11=false,hit12=false;for(int q=0;q<fillParts.Length;q++){if(fillPixels[q*4+3]==0)continue;if(fillParts[q]==11)hit11=true;else if(fillParts[q]==12)hit12=true;else throw new Exception("Pinselfarbe verlässt die gewählten Bereiche.");}
      if(!hit11||!hit12)throw new Exception("Pinselfarbe trifft nicht alle gewählten Bereiche.");
      studio.Undo();studio.TogglePart(11);studio.TogglePart(12);if(studio.picked.Count!=0)throw new Exception("Abwählen führt nicht zu „Alles“.");
      studio.folds["EFFEKTE"].PerformClick();studio.SetPart(0);
      if(PartEffects.Count(x=>x.Pattern>=0)!=9)throw new Exception("Effektmuster fehlt im Katalog.");
      foreach(int tab in new[]{0,1,2,3}){studio.SetTab(tab);if(tab==1)studio.SetMode(Mode.Model);Application.DoEvents();studio.DrawModel();Application.DoEvents();Shot(studio,Path.Combine(dir,"studio-"+tab+".png"));}
      studio.SetMode(Mode.Strokes);Application.DoEvents();Shot(studio,Path.Combine(dir,"studio-strokes.png"));
      int designBrightness=studio.model.Effects.Brightness;studio.SetTab(3);studio.modelFxSliders["brightness"].Value=145;studio.modelFinish.SelectedIndex=6;
      if(studio.Snapshot().Effects.Brightness!=145||studio.Snapshot().Effects.Finish!=6||!studio.materialHint.Text.StartsWith("Kunststoff")||studio.modelFinishButtons[6].FlatAppearance.BorderColor!=TecMon.Gold)throw new Exception("Effekte-Regler verändern den Entwurf nicht.");
      studio.DrawModel();Shot(studio,Path.Combine(dir,"studio-effects-custom.png"));
      studio.Undo();if(studio.model.Effects.Finish!=0||studio.model.Effects.Brightness!=145)throw new Exception("Material-Rückgängig fehlerhaft.");
      studio.Undo();if(studio.model.Effects.Brightness!=designBrightness)throw new Exception("Helligkeit-Rückgängig fehlerhaft.");
      studio.Redo();studio.Redo();if(studio.model.Effects.Finish!=6||studio.model.Effects.Brightness!=145)throw new Exception("Modelleffekte wiederholen fehlerhaft.");
      studio.dirty=false;studio.Hide();}
    File.WriteAllText(Path.Combine(dir,"result.json"),"{\"paintHit\":true,\"parts\":true,\"designs\":"+FigureDesigns.All.Length+",\"patterns\":"+FigureModel.PatternIds.Length+",\"rgbaBytes\":"+data.Length+"}");
  }
  public static void SideSelfTest(string dir){
    Directory.CreateDirectory(dir);var timing=new StringBuilder();
    using(var stream=FigureModelSource.Open())using(var m=FigureModel.Load(stream,RenderScale)){
      for(int side=0;side<6;side++){
        m.SetPaint(new byte[256*256*4]);using(var image=m.SideImage(side,FlatSize,0))image.Save(Path.Combine(dir,"side-"+side+".png"));
        m.BeginStroke();int hits=0;for(int y=10;y<FlatSize;y+=18)for(int x=10;x<FlatSize;x+=18)hits+=m.PaintSide(side,FlatSize,x,y,4,Color.Magenta,false,0,0.5f);
        if(hits==0||!m.PaintData.Where((v,i)=>i%4==3&&v>0).Any())throw new Exception("2D-Ansicht trifft keine Hülle: "+side);
        var look=FigureLook.From(m,null);var again=FigureLook.Parse(TecMon.Json.Deserialize<Dictionary<string,object>>(TecMon.Json.Serialize(look.ToJson())),true);again.ApplyTo(m);
        if(!m.PaintData.SequenceEqual(look.Paint))throw new Exception("2D-Bemalung übersteht Speichern nicht.");
        using(var image=m.SideImage(side,FlatSize,0))image.Save(Path.Combine(dir,"side-"+side+"-paint.png"));
        using(var image=m.Render(side==0?0:side==1?-90:side==2?180:90,side==4?-40:side==5?40:0))image.Save(Path.Combine(dir,"side-"+side+"-model.png"));
        m.BeginStroke();for(int y=10;y<FlatSize;y+=18)for(int x=10;x<FlatSize;x+=18)m.PaintSide(side,FlatSize,x,y,4,Color.Magenta,true,0,1);
        if(m.PaintData.Where((v,i)=>i%4==3&&v>0).Any())throw new Exception("2D-Radierer hinterlässt bemalte Texel.");
        m.SetPaint(new byte[256*256*4]);m.BeginStroke();for(int y=8;y<FlatSize;y+=12)for(int x=8;x<FlatSize;x+=12)m.PaintSide(side,FlatSize,x,y,4,Color.Lime,false,11,1);
        var parts=m.PaintParts;var pixels=m.PaintData;for(int q=0;q<parts.Length;q++)if(pixels[q*4+3]!=0&&parts[q]!=11)throw new Exception("2D-Pinsel verlässt das gewählte Ohr.");
        using(var image=m.SideImage(side,FlatSize,0)){}var watch=Stopwatch.StartNew();
        for(int i=0;i<20;i++){m.BeginStroke();m.PaintSide(side,FlatSize,180+i*5,200,12,Color.Cyan,false,0,1);using(var image=m.SideImage(side,FlatSize,0)){}}
        timing.AppendLine("2D "+side+": "+(watch.Elapsed.TotalMilliseconds/20).ToString("F2",System.Globalization.CultureInfo.InvariantCulture)+" ms / brush + image");
      }
      m.SetPaint(new byte[256*256*4]);using(var image=m.Flat(FlatSize,0)){}var flatWatch=Stopwatch.StartNew();for(int i=0;i<20;i++){m.BeginStroke();m.PaintFlat(120+i,120,8,Color.Red,false);using(var image=m.Flat(FlatSize,0)){}}timing.AppendLine("UV: "+(flatWatch.Elapsed.TotalMilliseconds/20).ToString("F2",System.Globalization.CultureInfo.InvariantCulture)+" ms / brush + image");
      using(var image=m.Render(0,0)){}Point target=Point.Empty;for(int y=30;y<m.OutH-30&&target.IsEmpty;y+=8)for(int x=30;x<m.OutW-30;x+=8)if(m.PartAt(x,y)>0){target=new Point(x,y);break;}
      var modelWatch=Stopwatch.StartNew();for(int i=0;i<10;i++){m.BeginStroke();if(m.PaintAt(target.X,target.Y,12,i%2==0?Color.Red:Color.Blue,false)==0)throw new Exception("3D-Zeitmessung trifft keine Hülle.");using(var image=m.Render(0,0)){}}timing.AppendLine("3D: "+(modelWatch.Elapsed.TotalMilliseconds/10).ToString("F2",System.Globalization.CultureInfo.InvariantCulture)+" ms / brush + image");
    }
    Dictionary<string,object> saved=null;int saveCalls=0;
    using(var studio=new FigurePaintStudio(new FigureLook(),d=>{saved=d;saveCalls++;return Task.FromResult(0);})){studio.StartPosition=FormStartPosition.Manual;studio.ShowInTaskbar=false;studio.Location=new Point(-30000,-30000);studio.Show();Application.DoEvents();
      if(studio.mode!=Mode.Model||studio.modeButtons[0].Text!="3D-Modell"||studio.modeButtons[1].Text!="2D-Seitenansichten"||studio.modeButtons[2].Text!="Bilder auftragen"||studio.modeButtons[3].Text!="3D-Striche")throw new Exception("Ansichten sind nicht von 3D bis zu den Profi-Werkzeugen sortiert.");
      studio.modeButtons[1].PerformClick();for(int side=0;side<6;side++){studio.sideButtons[side].PerformClick();studio.DrawModel();Shot(studio,Path.Combine(dir,"studio-side-"+side+".png"));}
      var before=studio.Snapshot();studio.BeginGesture();studio.Stroke(new PointF(80,256),new PointF(430,256));studio.EndGesture();var after=studio.Snapshot();
      if(before.Paint.SequenceEqual(after.Paint))throw new Exception("2D-Studio-Pinsel verändert keinen Entwurf.");studio.Undo();if(!studio.Snapshot().Paint.SequenceEqual(before.Paint))throw new Exception("2D Undo fehlerhaft.");studio.Redo();if(!studio.Snapshot().Paint.SequenceEqual(after.Paint))throw new Exception("2D Redo fehlerhaft.");
      studio.SetMode(Mode.Model);studio.DrawModel();Shot(studio,Path.Combine(dir,"studio-side-transfer.png"));
      studio.SetTab(3);var materialWatch=Stopwatch.StartNew();
      for(int pass=0;pass<2;pass++)for(int finish=0;finish<FigureModel.Finishes.Length;finish++){
        studio.modelFinishButtons[finish].PerformClick();Application.DoEvents();studio.DrawModel();
        if(studio.Snapshot().Effects.Finish!=finish)throw new Exception("Materialkachel übernimmt die Auswahl nicht.");
        for(int i=0;i<studio.modelFinishButtons.Count;i++)if((studio.modelFinishButtons[i].FlatAppearance.BorderColor==TecMon.Gold)!=(i==finish))throw new Exception("Materialkachel zeigt die Auswahl nicht.");
      }
      timing.AppendLine("Material tiles: "+(materialWatch.Elapsed.TotalMilliseconds/(2*FigureModel.Finishes.Length)).ToString("F2",System.Globalization.CultureInfo.InvariantCulture)+" ms / select + image");
      int lastFinish=FigureModel.Finishes.Length-1;
      studio.Undo();if(studio.Snapshot().Effects.Finish!=lastFinish-1)throw new Exception("Material Undo fehlerhaft.");studio.Redo();if(studio.Snapshot().Effects.Finish!=lastFinish)throw new Exception("Material Redo fehlerhaft.");
      if(saveCalls!=0)throw new Exception("Entwurf wird ohne Speichern übernommen.");studio.saveButton.PerformClick();if(saveCalls!=1||saved==null||studio.dirty)throw new Exception("Speicherknopf übernimmt den Entwurf nicht.");
      if(!FigureLook.Parse(saved,true).Paint.SequenceEqual(after.Paint))throw new Exception("2D-Bemalung fehlt beim Speichern.");
      Shot(studio,Path.Combine(dir,"studio-material-fixed.png"));studio.Close();
    }
    File.WriteAllText(Path.Combine(dir,"side-timing.txt"),timing.ToString());
  }
  static void AssertRenderCache(FigureModel model,string step){
    byte[] cached,fresh;
    using(var image=model.Render(0,0))using(var stream=new MemoryStream()){image.Save(stream,System.Drawing.Imaging.ImageFormat.Png);cached=stream.ToArray();}
    model.InvalidateRender();
    using(var image=model.Render(0,0))using(var stream=new MemoryStream()){image.Save(stream,System.Drawing.Imaging.ImageFormat.Png);fresh=stream.ToArray();}
    if(!cached.SequenceEqual(fresh))throw new Exception("Render-Cache weicht nach "+step+" vom vollständigen Bild ab.");
  }
  static byte[] ImageBytes(Bitmap image){using(var stream=new MemoryStream()){image.Save(stream,System.Drawing.Imaging.ImageFormat.Png);return stream.ToArray();}}
  /* Wie unruhig das Bild von Pixel zu Pixel ist: glatte Flächen fast 0, ein Relief im Glanz deutlich mehr. */
  static double Grain(FigureModel m,int pattern){
    m.SetStyle(new FigureModel.PartStyle{Pattern=pattern,Scale=4,Tinted=true,Color=Color.FromArgb(0,0,0),Finish=3});
    using(var image=m.Render(0,0)){long sum=0,n=0;for(int y=0;y<image.Height;y+=2)for(int x=1;x<image.Width;x++){Color a=image.GetPixel(x-1,y),b=image.GetPixel(x,y);if(a.A<255||b.A<255)continue;sum+=Math.Abs(a.G-b.G);n++;}return sum/(double)n;}
  }
  static void ReliefSelfTest(string dir){
    using(var stream=FigureModelSource.Open())using(var m=FigureModel.Load(stream,RenderScale)){
      /* Schwarz eingefärbt bleibt nur der Glanz übrig: Nur ein echtes Relief zeichnet dort noch das Gewebe. */
      int weave=Array.IndexOf(FigureModel.PatternIds,"carbon-weave");double flat=Grain(m,Array.IndexOf(FigureModel.PatternIds,"carbon")),relief=Grain(m,weave);
      if(relief<flat*1.3)throw new Exception("Carbon-Relief fängt kein Licht: "+relief.ToString("0.00")+" gegen "+flat.ToString("0.00"));
      foreach(int yaw in new[]{0,35,150}){m.SetStyle(new FigureModel.PartStyle{Pattern=weave,Scale=4,Finish=3});using(var image=m.Render(yaw,0))image.Save(Path.Combine(dir,"carbon-weave-"+yaw+".png"));}
      m.SetStyle(new FigureModel.PartStyle{Pattern=weave,Scale=4,Finish=3,Tinted=true,Color=Color.FromArgb(200,30,40)});using(var image=m.Render(35,0))image.Save(Path.Combine(dir,"carbon-weave-red.png"));
      using(var image=m.SideImage(0,FlatSize,0))image.Save(Path.Combine(dir,"carbon-weave-2d.png"));using(var image=m.PatternPreview(weave,96))image.Save(Path.Combine(dir,"carbon-weave-tile.png"));
    }
  }
  static void EffectsSelfTest(string dir){
    using(var stream=FigureModelSource.Open())using(var m=FigureModel.Load(stream,RenderScale)){
      byte[] originalSide,originalFlat;using(var image=m.SideImage(0,FlatSize,0))originalSide=ImageBytes(image);using(var image=m.Flat(FlatSize))originalFlat=ImageBytes(image);
      for(int pattern=0;pattern<FigureModel.PatternIds.Length;pattern++){
        m.SetStyle(new FigureModel.PartStyle{Pattern=pattern,Scale=1});byte[] small,large;
        using(var image=m.SideImage(0,FlatSize,0)){small=ImageBytes(image);if(pattern<3)image.Save(Path.Combine(dir,"pattern-"+pattern+"-2d.png"));}
        if(small.SequenceEqual(originalSide))throw new Exception("Muster fehlt in 2D: "+pattern);
        using(var image=m.Flat(FlatSize))if(ImageBytes(image).SequenceEqual(originalFlat))throw new Exception("Muster fehlt in UV: "+pattern);
        m.SetStyle(new FigureModel.PartStyle{Pattern=pattern,Scale=8});using(var image=m.SideImage(0,FlatSize,0)){large=ImageBytes(image);if(pattern<3)image.Save(Path.Combine(dir,"pattern-"+pattern+"-2d.png"));}
        if(small.SequenceEqual(large))throw new Exception("Mustergröße wirkt nicht in 2D: "+pattern);
        m.InvalidateRender();using(var image=m.SideImage(0,FlatSize,0))if(!large.SequenceEqual(ImageBytes(image)))throw new Exception("2D-Mustercache weicht ab.");
        if(pattern<3)using(var image=m.Render(0,0))image.Save(Path.Combine(dir,"pattern-"+pattern+"-3d.png"));
      }
      m.SetStyles(null);using(var image=m.SideImage(0,FlatSize,0))if(!originalSide.SequenceEqual(ImageBytes(image)))throw new Exception("2D-Muster bleibt nach Zurücksetzen sichtbar.");
      byte[] matte,chrome;m.SetStyle(new FigureModel.PartStyle{Finish=2});using(var image=m.Render(0,0))matte=ImageBytes(image);
      m.SetStyle(new FigureModel.PartStyle{Finish=4});using(var image=m.Render(0,0))chrome=ImageBytes(image);
      if(matte.SequenceEqual(chrome))throw new Exception("Lokales Material wirkt nicht.");AssertRenderCache(m,"lokaler Materialwechsel");
      m.SetStyles(null);byte[] baseline;using(var image=m.Render(0,0))baseline=ImageBytes(image);
      Action<FigureEffects>[] adjustments={fx=>fx.Brightness=40,fx=>fx.Contrast=50,fx=>fx.Saturation=0,fx=>fx.Glow=0,fx=>fx.Roughness=95,fx=>fx.Metal=0,fx=>fx.Rim=100};
      for(int i=0;i<adjustments.Length;i++){m.Effects=new FigureEffects();adjustments[i](m.Effects);using(var image=m.Render(0,0))if(ImageBytes(image).SequenceEqual(baseline))throw new Exception("Modellregler hat keine Bildwirkung: "+i);}
    }
    using(var studio=new FigurePaintStudio(new FigureLook(),d=>Task.FromResult(0))){studio.StartPosition=FormStartPosition.Manual;studio.ShowInTaskbar=false;studio.Location=new Point(-30000,-30000);studio.Show();Application.DoEvents();
      studio.SetTab(3);var original=studio.Snapshot();
      for(int i=0;i<FxPresets.Length;i++){
        var button=studio.modelFxRows.SelectMany(c=>c.Controls.Cast<Control>()).OfType<Button>().First(b=>b.AccessibleName=="Effektvorlage "+FxPresets[i]);button.PerformClick();studio.DrawModel();
        var chosen=studio.Snapshot();FigureLook.Parse(TecMon.Json.Deserialize<Dictionary<string,object>>(TecMon.Json.Serialize(chosen.ToJson())),true);
        if(!chosen.Paint.SequenceEqual(original.Paint)||chosen.Styles.Count!=original.Styles.Count)throw new Exception("Effektvorlage verändert Bemalung.");
        studio.Undo();studio.Redo();if(TecMon.Json.Serialize(studio.Snapshot().Effects.ToJson())!=TecMon.Json.Serialize(chosen.Effects.ToJson()))throw new Exception("Effektvorlage verliert Undo/Redo.");
        if(i==2||i==5)Shot(studio,Path.Combine(dir,"studio-effects-preset-"+i+".png"));
      }
      studio.RandomEffects();var random=TecMon.Json.Serialize(studio.Snapshot().Effects.ToJson());studio.Undo();studio.Redo();if(random!=TecMon.Json.Serialize(studio.Snapshot().Effects.ToJson()))throw new Exception("Zufallsmix wird bei Redo neu gewürfelt.");
      studio.SetMode(Mode.Sides);studio.brush.Value=48;studio.SetMode(Mode.Strokes);if(studio.brush.Maximum!=12||studio.brush.Value>12)throw new Exception("3D-Strichbreite verlässt das Speicherformat.");
      studio.model.SetStrokes(FigureDesigns.Whiskers(studio.model,Color.White,1));var points=studio.model.Strokes.Select(s=>s.Points.ToArray()).ToArray();
      for(int i=0;i<6;i++){studio.ApplyStrokePreset(i);studio.ApplyToStrokes(false);studio.ApplyToStrokes(true);var list=studio.model.Strokes;
        if(list.Any(s=>s.Effect!=studio.effect||s.Strength!=studio.strength.Value||s.Speed!=studio.speed.Value||s.Color!=studio.color))throw new Exception("Bestehende Striche übernehmen Effekt nicht.");
        for(int j=0;j<list.Count;j++)if(!list[j].Points.SequenceEqual(points[j]))throw new Exception("Effekt verändert Strichgeometrie.");
        var saved=TecMon.Json.Serialize(studio.Snapshot().ToJson());studio.Undo();studio.Redo();if(saved!=TecMon.Json.Serialize(studio.Snapshot().ToJson()))throw new Exception("Stricheffekt verliert Undo/Redo.");
      }
      studio.ToggleAnimation();studio.DrawModel();double frozen=studio.model.Time;byte[] a=ImageBytes((Bitmap)studio.view.Image);System.Threading.Thread.Sleep(40);studio.DrawModel();
      if(studio.model.Time!=frozen||!a.SequenceEqual(ImageBytes((Bitmap)studio.view.Image)))throw new Exception("Pausierte Effektvorschau läuft weiter.");
      Shot(studio,Path.Combine(dir,"studio-stroke-playground.png"));studio.ToggleAnimation();studio.dirty=false;studio.Close();
    }
    File.WriteAllText(Path.Combine(dir,"effects-check.json"),"{\"patterns2DAndUV\":16,\"materialCache\":true,\"presets\":8,\"strokePresets\":6,\"existingStrokes\":true,\"pause\":true,\"undoRedo\":true}");
  }
  /* Windows: nur eigene Controls zeichnen, keine fremden Fenster oder Desktop-Inhalte aufnehmen.
     Xvfb: DrawToBitmap liefert dort leere Bilder, deshalb der bisherige Bildschirmweg im isolierten Testdisplay. */
  static void Shot(Form f,string file){for(int i=0;i<5;i++){Application.DoEvents();System.Threading.Thread.Sleep(60);}
    if(Environment.OSVersion.Platform==PlatformID.Win32NT){using(var shot=new Bitmap(f.Width,f.Height)){f.DrawToBitmap(shot,new Rectangle(0,0,f.Width,f.Height));shot.Save(file);}return;}
    var r=f.RectangleToScreen(f.ClientRectangle);using(var shot=new Bitmap(r.Width,r.Height)){using(var g=Graphics.FromImage(shot))g.CopyFromScreen(r.Location,Point.Empty,r.Size);shot.Save(file);}}
  /* Feste Palette: TecMon-Farben zuerst, dann kräftige Grundtöne. */
  static readonly Color[] Palette={TecMon.Gold,TecMon.Violet,Color.FromArgb(124,58,237),Color.FromArgb(236,72,153),Color.FromArgb(239,68,68),Color.FromArgb(249,115,22),Color.FromArgb(250,204,21),Color.FromArgb(34,197,94),Color.FromArgb(20,184,166),Color.FromArgb(59,130,246),Color.FromArgb(243,241,247),Color.FromArgb(24,22,32)};
  static readonly Color Surface=Color.FromArgb(21,19,34),Raised=Color.FromArgb(35,27,53),Muted=Color.FromArgb(160,150,190);
  public enum Mode{Model,Sides,Flat,Strokes,Images}
  enum Tool{Brush,Eraser,Picker}
  const int SideW=272,RowW=250;
  readonly FigureModel model;readonly Func<Dictionary<string,object>,Task> save;
  readonly FigureImageProjection.Placement[] imagePlacements=new FigureImageProjection.Placement[6];
  readonly List<Control> imageRows=new List<Control>();readonly Dictionary<string,TrackBar> imageSliders=new Dictionary<string,TrackBar>();
  readonly Label imageInfo=new Label();readonly CheckBox imageMirror=new CheckBox();bool syncingImage,imageDragging;Point imageDragStart;int imageDragX,imageDragY;
  bool ImagesPending{get{return imagePlacements.Any(p=>p!=null);}}
  int imageRevision,projectionRevision=-1,projectionSide=-2;byte[] projectionPaint,projectionParts;
  void ProjectionChanged(){imageRevision++;needRender=true;}
  readonly PictureBox view=new PictureBox(),eyes=new PictureBox(),eyePreview=new PictureBox(),brand=new PictureBox();
  readonly FlowLayoutPanel side=new FlowLayoutPanel(),gallery=new FlowLayoutPanel();
  readonly Label note=new Label(),brushLabel=new Label(),opacityLabel=new Label(),toolHelp=new Label(),partInfo=new Label(),scaleLabel=new Label(),glowLabel=new Label(),strengthLabel=new Label(),speedLabel=new Label();
  readonly TrackBar turn=new TrackBar(),tilt=new TrackBar(),brush=new TrackBar(),opacity=new TrackBar(),patternScale=new TrackBar(),glow=new TrackBar(),strength=new TrackBar(),speed=new TrackBar();
  readonly Label galleryBaseModel=new Label();
  readonly TextBox hex=new TextBox(),designName=new TextBox();readonly ColorField picker=new ColorField();readonly Panel swatch=new Panel(),swatch2=new Panel();
  readonly Stack<FigureLook> undo=new Stack<FigureLook>(),redo=new Stack<FigureLook>();readonly List<Color> recent=new List<Color>();readonly List<Button> recentButtons=new List<Button>();
  /* Sichtbarkeit je Reiter/Malweg: Zeilen im rechten Bereich und Elemente in der Mitte. */
  readonly List<Control> hullRows=new List<Control>(),paintRows=new List<Control>(),strokeRows=new List<Control>(),eyeRows=new List<Control>(),designRows=new List<Control>(),colorRows=new List<Control>(),rotateOnly=new List<Control>(),modeOnly=new List<Control>();
  readonly List<Button> tabButtons=new List<Button>(),modeButtons=new List<Button>(),toolButtons=new List<Button>(),effectButtons=new List<Button>(),partButtons=new List<Button>(),finishButtons=new List<Button>(),patternButtons=new List<Button>(),shapeButtons=new List<Button>();
  readonly Stopwatch clock=Stopwatch.StartNew();
  readonly Random experiment=new Random();readonly List<Button> animationButtons=new List<Button>();bool animatePreview=true;double pausedTime,previewOffset;
  static readonly string[] FxPresets={"Matt","Chrom","Neon","Keramik","Comic","Pastell","Dunkel","Holo-Folie","Gold","Candy-Lack","Perlmutt","Keine Effekte"};
  readonly System.Windows.Forms.Timer renderTimer=new System.Windows.Forms.Timer{Interval=33};
  readonly CheckBox mirror=new CheckBox(),faceAligned=new CheckBox();
  FigureFaceLayers faceLayers;int faceSlot;readonly List<Button> faceSlotButtons=new List<Button>();
  readonly List<Control> modelFxRows=new List<Control>();readonly Dictionary<string,TrackBar> modelFxSliders=new Dictionary<string,TrackBar>();readonly Dictionary<string,Label> modelFxLabels=new Dictionary<string,Label>();
  readonly List<Button> sideButtons=new List<Button>();int sideIndex,renderedSide=-1;
  bool Is2D{get{return mode==Mode.Flat||mode==Mode.Sides||mode==Mode.Images;}}
  readonly ComboBox modelFinish=new ComboBox();readonly List<Button> modelFinishButtons=new List<Button>();readonly Label materialHint=new Label();readonly ToolTip tips=new ToolTip();
  Button saveButton,undoButton,redoButton;byte[] face=new byte[FigureModel.FaceW*FigureModel.FaceH*4];
  Color color=TecMon.Gold,color2=Color.Empty;bool drawing,rotating,dirty,saving,needRender,changedInGesture,galleryBuilt;Mode mode=Mode.Model;Tool tool=Tool.Brush;
  int tab=1,effect,shape,hoverPart;
  /* Gewählte Bereiche (ab 0.67 mehrere): leer = ganze Figur. Klick schaltet einen Bereich dazu oder weg. */
  readonly List<int> picked=new List<int>();
  int[] Selection{get{return picked.Count==0?new[]{0}:picked.ToArray();}}
  bool Selected(int k){return FigureModel.PartMatches(Selection,k);}
  PointF previous;Point rotateFrom,hoverAt=new Point(-1,-1);int rotateYaw,rotatePitch,renderedYaw=int.MinValue,renderedPitch=int.MinValue;Mode renderedMode=Mode.Model;FigureLook gestureStart;
  FigureModel.Stroke3D current;List<FigureModel.Stroke3D> committed;float strokeDepth;
  bool eraser{get{return tool==Tool.Eraser;}}
  public FigurePaintStudio(FigureLook look,Func<Dictionary<string,object>,Task> saveAction){
    save=saveAction;using(var stream=FigureModelSource.Open()){if(stream==null)throw new Exception("3D-Modell fehlt.");model=FigureModel.Load(stream,RenderScale);}
    look=look==null?new FigureLook{BaseModel=model.BaseModel}:look.Clone();look.ApplyTo(model);if(look.Face!=null&&look.Face.Length==face.Length)face=(byte[])look.Face.Clone();faceLayers=look.FaceLayers==null?null:look.FaceLayers.Clone();RefreshFaceModel();designName.Text=look.Name;
    Text="TecMon · Malstudio";BackColor=TecMon.Background;ForeColor=Color.White;Font=new Font("Segoe UI",10);ClientSize=new Size(1220,820);MinimumSize=new Size(1040,720);StartPosition=FormStartPosition.CenterScreen;KeyPreview=true;
    int W=ClientSize.Width,H=ClientSize.Height,sx=W-18-SideW,centerW=W-36-SideW-18;
    Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    brand.Location=new Point(18,9);brand.Size=new Size(36,36);brand.SizeMode=PictureBoxSizeMode.Zoom;brand.AccessibleName="TecMon Logo";brand.TabStop=false;
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("TecMonLogo"))if(stream!=null)using(var logo=Image.FromStream(stream))brand.Image=new Bitmap(logo);
    if(brand.Image==null&&Icon!=null)brand.Image=Icon.ToBitmap();Controls.Add(brand);
    Controls.Add(new Label{Text="TECMON\nMALSTUDIO",ForeColor=TecMon.Gold,AutoSize=true,Location=new Point(62,10),Font=new Font("Segoe UI",9,FontStyle.Bold)});
    Paint+=(s,e)=>{using(var pen=new Pen(TecMon.Violet))e.Graphics.DrawLine(pen,18,52,ClientSize.Width-18,52);using(var pen=new Pen(TecMon.Gold,2)){e.Graphics.DrawLine(pen,18,52,130,52);e.Graphics.DrawLine(pen,ClientSize.Width-38,52,ClientSize.Width-18,32);}};
    /* Reiter: fertige Designs, Hülle oder Augen. */
    var tabs=new[]{"Designs","Hülle bemalen","Gesicht entwerfen","Modell-Effekte","Augen && Münder"};
    for(int i=0;i<tabs.Length;i++){int k=i;var b=Chip(this,tabs[i],200+i*158,12,150,36,()=>SetTab(k));tabButtons.Add(b);}
    /* Malweg der Hülle. */
    var modes=new[]{"3D-Modell","2D-Seitenansichten","Bilder auftragen","3D-Striche"};
    var modeKinds=new[]{Mode.Model,Mode.Sides,Mode.Images,Mode.Strokes};
    for(int i=0;i<modes.Length;i++){int k=i;var b=Chip(this,modes[i],18+i*150,58,142,32,()=>SetMode(modeKinds[k]));modeButtons.Add(b);modeOnly.Add(b);}
    view.Location=new Point(18,100);view.Size=new Size(centerW,H-100-176);view.Anchor=AnchorStyles.Top|AnchorStyles.Left|AnchorStyles.Right|AnchorStyles.Bottom;view.BackColor=Surface;view.SizeMode=PictureBoxSizeMode.Zoom;view.Cursor=Cursors.Cross;Controls.Add(view);
    var directions=new[]{"Vorn","Links","Hinten","Rechts","Oben","Unten"};for(int i=0;i<directions.Length;i++){int k=i;var b=Chip(this,directions[i],18+i*106,H-160,100,40,()=>SetSide(k));b.Anchor=AnchorStyles.Bottom|AnchorStyles.Left;b.AccessibleName="2D-Ansicht "+directions[i];sideButtons.Add(b);}SetSide(0);
    int eyeW=(int)(centerW*0.6);
    eyes.Location=new Point(18,60);eyes.Size=new Size(eyeW-10,H-60-176+40);eyes.Anchor=AnchorStyles.Top|AnchorStyles.Left|AnchorStyles.Bottom|AnchorStyles.Right;eyes.BackColor=Surface;eyes.Cursor=Cursors.Cross;eyes.Paint+=(s,e)=>PaintEyes(e.Graphics);Controls.Add(eyes);
    eyePreview.Location=new Point(18+eyeW,60);eyePreview.Size=new Size(centerW-eyeW,H-60-176+40);eyePreview.Anchor=AnchorStyles.Top|AnchorStyles.Right|AnchorStyles.Bottom;eyePreview.BackColor=Surface;eyePreview.SizeMode=PictureBoxSizeMode.Zoom;Controls.Add(eyePreview);
    galleryBaseModel.Text="BASISMODELL · TECMON ORIGINAL\nBisheriges Basismodell · alle bisherigen Skins bleiben hier erhalten.";
    if(model.BaseModel!="tecmon-original")galleryBaseModel.Text="BASISMODELL · "+FigureModelSource.Name.ToUpperInvariant()+"\nEigene Bemalung und Bildprojektion · getrennt vom Original-TecMon.";
    galleryBaseModel.Location=new Point(28,66);galleryBaseModel.Size=new Size(centerW-20,54);galleryBaseModel.Anchor=AnchorStyles.Top|AnchorStyles.Left|AnchorStyles.Right;
    galleryBaseModel.ForeColor=TecMon.Gold;galleryBaseModel.Font=new Font("Segoe UI",10,FontStyle.Bold);galleryBaseModel.AccessibleName="TecMon Original · bisheriges Basismodell";galleryBaseModel.Visible=false;Controls.Add(galleryBaseModel);
    gallery.Location=new Point(18,60);gallery.Size=new Size(centerW,H-60-96);gallery.Anchor=AnchorStyles.Top|AnchorStyles.Left|AnchorStyles.Right|AnchorStyles.Bottom;gallery.BackColor=Surface;gallery.AutoScroll=true;gallery.Padding=new Padding(10);Controls.Add(gallery);
    /* Rechte Spalte: scrollbare Liste von Zeilen; ausgeblendete Zeilen rücken von selbst nach. */
    side.Location=new Point(sx,58);side.Size=new Size(SideW,H-58-96);side.Anchor=AnchorStyles.Top|AnchorStyles.Right|AnchorStyles.Bottom;side.FlowDirection=FlowDirection.TopDown;side.WrapContents=false;side.AutoScroll=true;side.BackColor=TecMon.Background;Controls.Add(side);
    BuildModelEffects();BuildImageTools();BuildParts();BuildFaceControls();BuildColor();BuildTools();BuildPartAppearance();BuildStrokes();BuildEyes();BuildDesigns();
    toolHelp.Size=new Size(RowW,110);toolHelp.ForeColor=Muted;toolHelp.Font=new Font("Segoe UI",9);toolHelp.Margin=new Padding(0,6,0,0);side.Controls.Add(toolHelp);
    /* Unter der Vorschau: Drehen und Neigen (nur auf dem Modell und bei 3D-Strichen). */
    int by=H-170;
    var turnLabel=Caption(this,"DREHEN",18,by+8);turnLabel.Anchor=AnchorStyles.Bottom|AnchorStyles.Left;rotateOnly.Add(turnLabel);
    turn.Minimum=-180;turn.Maximum=180;turn.TickStyle=TickStyle.None;turn.Location=new Point(90,by);turn.Size=new Size(centerW-90-150,32);turn.Anchor=AnchorStyles.Bottom|AnchorStyles.Left|AnchorStyles.Right;turn.AccessibleName="Figur drehen";turn.ValueChanged+=(s,e)=>ViewChanged();Controls.Add(turn);rotateOnly.Add(turn);
    var front=ToolButton(this,"Nach vorn",18+centerW-130,by+6,130,()=>{turn.Value=0;tilt.Value=0;});front.Anchor=AnchorStyles.Bottom|AnchorStyles.Right;rotateOnly.Add(front);
    var tiltLabel=Caption(this,"NEIGEN",18,by+48);tiltLabel.Anchor=AnchorStyles.Bottom|AnchorStyles.Left;rotateOnly.Add(tiltLabel);
    tilt.Minimum=-40;tilt.Maximum=40;tilt.TickStyle=TickStyle.None;tilt.Location=new Point(90,by+40);tilt.Size=new Size(centerW-90-150,32);tilt.Anchor=AnchorStyles.Bottom|AnchorStyles.Left|AnchorStyles.Right;tilt.AccessibleName="Figur neigen";tilt.ValueChanged+=(s,e)=>ViewChanged();Controls.Add(tilt);rotateOnly.Add(tilt);
    /* Unterste Zeile: Verlauf links, Speichern rechts (Gold). */
    int ry=H-82;
    undoButton=ToolButton(this,"↶ Rückgängig",18,ry,140,Undo);undoButton.Anchor=AnchorStyles.Bottom|AnchorStyles.Left;
    redoButton=ToolButton(this,"↷ Wiederholen",166,ry,140,Redo);redoButton.Anchor=AnchorStyles.Bottom|AnchorStyles.Left;
    var reset=ToolButton(this,"Alles entfernen",314,ry,150,ClearAll);reset.ForeColor=Color.FromArgb(251,113,133);reset.FlatAppearance.BorderColor=Color.FromArgb(251,113,133);reset.Anchor=AnchorStyles.Bottom|AnchorStyles.Left;
    saveButton=ToolButton(this,"Speichern",sx,ry,SideW,SaveNow);saveButton.BackColor=TecMon.Gold;saveButton.ForeColor=Color.FromArgb(20,16,30);saveButton.FlatAppearance.BorderColor=TecMon.Gold;saveButton.FlatAppearance.MouseOverBackColor=Color.FromArgb(244,214,140);saveButton.Font=new Font("Segoe UI",10.5f,FontStyle.Bold);saveButton.Anchor=AnchorStyles.Bottom|AnchorStyles.Right;
    note.Location=new Point(18,H-32);note.Size=new Size(W-36,24);note.Anchor=AnchorStyles.Bottom|AnchorStyles.Left|AnchorStyles.Right;note.ForeColor=TecMon.Violet;Controls.Add(note);
    view.MouseDown+=(s,e)=>ViewDown(e);view.MouseMove+=(s,e)=>ViewMove(e);
    view.MouseUp+=(s,e)=>{if(e.Button==MouseButtons.Right)EndRotate();else EndGesture();};
    view.MouseCaptureChanged+=(s,e)=>{if(!view.Capture){EndGesture();EndRotate();}};
    view.MouseLeave+=(s,e)=>{hoverAt=new Point(-1,-1);hoverPart=0;view.Invalidate();};
    view.MouseWheel+=(s,e)=>{if(tab==3||mode==Mode.Images)return;brush.Value=Math.Max(brush.Minimum,Math.Min(brush.Maximum,brush.Value+(e.Delta>0?1:-1)));};
    view.MouseEnter+=(s,e)=>view.Focus();view.Paint+=(s,e)=>PaintCursor(e.Graphics);
    eyes.MouseDown+=(s,e)=>{if(e.Button!=MouseButtons.Left)return;BeginGesture();drawing=true;eyes.Capture=true;EyePixel(e.Location);};
    eyes.MouseMove+=(s,e)=>{if(drawing&&(Control.MouseButtons&MouseButtons.Left)!=0)EyePixel(e.Location);};
    eyes.MouseUp+=(s,e)=>EndGesture();eyes.MouseCaptureChanged+=(s,e)=>{if(!eyes.Capture)EndGesture();};
    eyes.Resize+=(s,e)=>eyes.Invalidate();
    /* Mit Effekten läuft die Vorschau mit etwa 15 Bildern je Sekunde weiter, sonst nur bei Änderungen. */
    int animTick=0;renderTimer.Tick+=(s,e)=>{bool anim=animatePreview&&model.Animated&&tab!=0&&tab!=4&&!Is2D&&!drawing&&!rotating&&WindowState!=FormWindowState.Minimized;if(needRender||(anim&&++animTick%2==0))DrawModel();};renderTimer.Start();
    KeyDown+=(s,e)=>Shortcut(e);
    FormClosing+=(s,e)=>{if(saving){e.Cancel=true;return;}if((dirty||ImagesPending)&&MessageBox.Show(this,"Ungespeicherte Änderungen und Bild-Vorschauen verwerfen?","TecMon",MessageBoxButtons.YesNo)!=DialogResult.Yes)e.Cancel=true;};
    SetColor(color,false);ShowSliders();SetEffect(0);SetShape(0);SetTool(Tool.Brush);SetPart(0);SetMode(Mode.Model);SetTab(1);UpdateHistory();DrawModel();
  }
  /* ---------- Aufbau der rechten Spalte ---------- */
  Panel Row(int height,List<Control> group){var row=new Panel{Size=new Size(RowW,height),Margin=new Padding(0,0,0,6),BackColor=TecMon.Background};side.Controls.Add(row);if(group!=null)group.Add(row);return row;}
  Label Caption(Control host,string text,int x,int y){var l=new Label{Text=text,Location=new Point(x,y),AutoSize=true,ForeColor=TecMon.Gold,Font=new Font("Segoe UI",8.5f,FontStyle.Bold)};host.Controls.Add(l);return l;}
  Panel Header(string text,List<Control> group){var row=Row(24,group);Caption(row,text,0,6);return row;}
  TrackBar Slider(Panel row,TrackBar bar,Label value,string name,int min,int max,int start,int y){
    Caption(row,name,0,y);value.Location=new Point(120,y);value.Size=new Size(RowW-120,18);value.TextAlign=ContentAlignment.MiddleRight;value.ForeColor=Muted;row.Controls.Add(value);
    bar.Minimum=min;bar.Maximum=max;bar.Value=start;bar.TickStyle=TickStyle.None;bar.Location=new Point(-4,y+18);bar.Size=new Size(RowW+8,30);bar.AccessibleName=name;row.Controls.Add(bar);return bar;}
  void BuildColor(){
    Header("FARBE",colorRows);
    var row=Row(150,colorRows);picker.Location=new Point(0,0);picker.Size=new Size(RowW,150);picker.Value=color;picker.Picked+=c=>SetColor(c,false);row.Controls.Add(picker);
    row=Row(32,colorRows);
    swatch.Location=new Point(0,0);swatch.Size=new Size(62,30);swatch.Paint+=(s,e)=>PaintSwatch(e.Graphics,swatch,color,eraser);row.Controls.Add(swatch);
    hex.Location=new Point(68,2);hex.Size=new Size(96,26);hex.BackColor=Surface;hex.ForeColor=Color.White;hex.BorderStyle=BorderStyle.FixedSingle;hex.Font=new Font("Consolas",11);hex.MaxLength=7;hex.AccessibleName="Farbe als Hex-Code";
    hex.KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Enter){ApplyHex();e.SuppressKeyPress=true;}};hex.Leave+=(s,e)=>ApplyHex();row.Controls.Add(hex);
    var pick=ToolButton(row,"Pipette",170,0,80,()=>SetTool(Tool.Picker));pick.Height=30;CutCorners(pick,6);toolButtons.Add(pick);
    row=Row(70,colorRows);
    for(int i=0;i<Palette.Length;i++){var c=Palette[i];var b=ColorButton(row,c,(i%6)*42,(i/6)*36,"Farbe "+(i+1));b.Click+=(s,e)=>SetColor(c,true);}
    row=Row(30,colorRows);
    for(int i=0;i<8;i++){var b=ColorButton(row,Surface,i*31,2,"Zuletzt benutzt "+(i+1));b.Size=new Size(26,26);CutCorners(b,5);b.Visible=false;int k=i;b.Click+=(s,e)=>{if(k<recent.Count)SetColor(recent[k],true);};recentButtons.Add(b);}
  }
  void ModelFxSlider(string key,string label,int min,int max,int value){
    var row=Row(50,modelFxRows);var bar=new TrackBar();var text=new Label();Slider(row,bar,text,label,min,max,value,0);bar.AccessibleName=label;modelFxSliders[key]=bar;modelFxLabels[key]=text;
    bar.ValueChanged+=(s,e)=>{text.Text=(key=="roughness"||key=="metal"?(bar.Value==0?"Original":(bar.Value-1)+" %"):bar.Value+" %");if(syncing)return;UpdateModelEffects(fx=>{switch(key){case "brightness":fx.Brightness=bar.Value;break;case "contrast":fx.Contrast=bar.Value;break;case "saturation":fx.Saturation=bar.Value;break;case "glow":fx.Glow=bar.Value;break;case "roughness":fx.Roughness=bar.Value-1;break;case "metal":fx.Metal=bar.Value-1;break;case "rim":fx.Rim=bar.Value;break;}});};
  }
  /* Materialkacheln (seit 0.64): Kugelvorschau je Material, Name darunter, Erklärung als Tooltip und unter dem Raster.
     Ersetzt das frühere Ausklappmenü; Gold = gewählt. Dieselben Kacheln gibt es je Teil unter „Hülle bemalen“. */
  const int TileCols=4,TileH=66;
  static int TileRows(){return (FigureModel.Finishes.Length+TileCols-1)/TileCols;}
  Button MaterialTile(Control host,int k,Action pick,string prefix){
    int cell=RowW/TileCols,w=cell-4,h=TileH-4;
    var b=new Button{Location=new Point((k%TileCols)*cell,(k/TileCols)*TileH),Size=new Size(w,h),FlatStyle=FlatStyle.Flat,BackColor=Raised,ForeColor=Color.White,Cursor=Cursors.Hand,Font=new Font("Segoe UI",7.5f,FontStyle.Bold),Text="",Tag=FigureModel.Finishes[k],AccessibleName=prefix+FigureModel.Finishes[k],AccessibleDescription=FigureModel.FinishHints[k]};
    b.FlatAppearance.BorderColor=TecMon.Violet;b.FlatAppearance.BorderSize=2;
    var image=new Bitmap(w,h,System.Drawing.Imaging.PixelFormat.Format32bppArgb);int ball=h-18;
    using(var g=Graphics.FromImage(image))using(var sphere=FigureModel.MaterialSwatch(k,ball)){g.Clear(Raised);g.DrawImageUnscaled(sphere,(w-ball)/2,2);}
    b.BackgroundImage=image;b.BackgroundImageLayout=ImageLayout.None;
    /* Name in einem Streifen unten; gewählte Kachel bekommt zusätzlich einen goldenen Rahmen (auch wo FlatStyle ihn nicht zeichnet). */
    b.Paint+=(s,e)=>{var me=(Button)s;bool on=me.FlatAppearance.BorderColor==TecMon.Gold;var r=new Rectangle(0,me.Height-16,me.Width,16);using(var shade=new SolidBrush(on?Color.FromArgb(220,232,190,92):Color.FromArgb(170,10,8,18)))e.Graphics.FillRectangle(shade,r);TextRenderer.DrawText(e.Graphics,Convert.ToString(me.Tag),me.Font,r,on?Color.FromArgb(20,16,30):Color.White,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis);if(on)using(var pen=new Pen(TecMon.Gold,3))e.Graphics.DrawRectangle(pen,1,1,me.Width-3,me.Height-3);};
    CutCorners(b,6);b.Click+=(s,e)=>pick();tips.SetToolTip(b,FigureModel.Finishes[k]+": "+FigureModel.FinishHints[k]);host.Controls.Add(b);return b;
  }
  void ShowModelFinish(){
    int k=Math.Max(0,Math.Min(FigureModel.Finishes.Length-1,model.Effects.Finish));
    for(int i=0;i<modelFinishButtons.Count;i++)Mark(modelFinishButtons[i],i==k);
    materialHint.Text=FigureModel.Finishes[k]+": "+FigureModel.FinishHints[k]+(k==0?"":" Gilt für alle Teile.");
  }
  void BuildModelEffects(){
    Header("MATERIAL FÜR DAS GANZE MODELL",modelFxRows);
    modelFinish.Items.AddRange(FigureModel.Finishes);
    var grid=Row(TileRows()*TileH,modelFxRows);
    for(int i=0;i<FigureModel.Finishes.Length;i++){int k=i;modelFinishButtons.Add(MaterialTile(grid,k,()=>modelFinish.SelectedIndex=k,"Material für das ganze Modell: "));}
    var hintRow=Row(54,modelFxRows);materialHint.Location=new Point(0,0);materialHint.Size=new Size(RowW,54);materialHint.ForeColor=Muted;materialHint.Font=new Font("Segoe UI",9);hintRow.Controls.Add(materialHint);
    modelFinish.SelectedIndexChanged+=(sender,args)=>{if(!syncing)UpdateModelEffects(fx=>fx.Finish=modelFinish.SelectedIndex);ShowModelFinish();};
    Header("FERTIGE LOOKS",modelFxRows);var presets=Row(((FxPresets.Length+1)/2)*44,modelFxRows);
    for(int i=0;i<FxPresets.Length;i++){int k=i;var b=Chip(presets,FxPresets[i],(i%2)*128,(i/2)*44,122,40,()=>ApplyFxPreset(k));b.AccessibleName="Effektvorlage "+FxPresets[i];}
    var play=Row(44,modelFxRows);ToolButton(play,"Zufälliger Effektmix",0,0,RowW,RandomEffects).Height=40;AnimationButton(modelFxRows);
    Header("LICHT UND FARBE",modelFxRows);
    ModelFxSlider("brightness","HELLIGKEIT",0,250,100);ModelFxSlider("glow","LEUCHTSTÄRKE",0,300,100);ModelFxSlider("saturation","FARBSÄTTIGUNG",0,200,100);ModelFxSlider("contrast","KONTRAST",0,200,100);
    var more=Row(42,modelFxRows);var extra=new List<Control>();
    int first=modelFxRows.Count;ModelFxSlider("roughness","RAUHEIT",0,101,0);ModelFxSlider("metal","METALLANTEIL",0,101,0);ModelFxSlider("rim","KANTENLICHT",0,100,0);
    extra.AddRange(modelFxRows.Skip(first));foreach(var c in extra){c.Tag="fx-details";c.AccessibleDescription="closed";c.Visible=false;}
    Button toggle=null;toggle=ToolButton(more,"Feinabstimmung  +",0,0,RowW,()=>{bool open=extra[0].AccessibleDescription!="open";foreach(var c in extra){c.AccessibleDescription=open?"open":"closed";c.Visible=open;}toggle.Text=open?"Feinabstimmung  −":"Feinabstimmung  +";});
    tips.SetToolTip(toggle,"Rauheit, Metallanteil und violettes Kantenlicht unabhängig vom Material einstellen.");
    var row=Row(42,modelFxRows);ToolButton(row,"Modelleffekte zurücksetzen",0,0,RowW,()=>{Remember();model.Effects=new FigureEffects();SyncModelEffects();Changed();});
  }
  void UpdateModelEffects(Action<FigureEffects> change){Remember();var fx=model.Effects.Clone();change(fx);model.Effects=fx;Changed();}
  void AnimationButton(List<Control> rows){var row=Row(44,rows);var b=ToolButton(row,"Vorschau pausieren",0,0,RowW,ToggleAnimation);b.Height=40;animationButtons.Add(b);}
  void ToggleAnimation(){
    if(animatePreview)pausedTime=clock.Elapsed.TotalSeconds-previewOffset;else previewOffset=clock.Elapsed.TotalSeconds-pausedTime;
    animatePreview=!animatePreview;foreach(var b in animationButtons)b.Text=animatePreview?"Vorschau pausieren":"Vorschau fortsetzen";needRender=true;
  }
  void ApplyFxPreset(int k){
    Remember();var fx=new FigureEffects();
    switch(k){
      case 0:fx.Finish=2;fx.Roughness=85;fx.Metal=5;fx.Glow=80;break;
      case 1:fx.Finish=4;fx.Roughness=8;fx.Metal=100;fx.Contrast=115;break;
      case 2:fx.Finish=9;fx.Glow=200;fx.Saturation=140;fx.Rim=65;fx.Contrast=110;break;
      case 3:fx.Finish=7;fx.Roughness=38;fx.Metal=0;fx.Brightness=115;break;
      case 4:fx.Finish=5;fx.Saturation=145;fx.Contrast=125;fx.Rim=25;break;
      case 5:fx.Finish=6;fx.Roughness=60;fx.Metal=0;fx.Saturation=55;fx.Brightness=130;break;
      case 6:fx.Brightness=65;fx.Contrast=140;fx.Glow=150;fx.Rim=40;break;
      case 7:fx.Finish=8;fx.Saturation=130;fx.Rim=30;break;
      case 8:fx.Finish=10;fx.Contrast=110;fx.Brightness=105;break;
      case 9:fx.Finish=12;fx.Saturation=150;fx.Contrast=110;break;
      case 10:fx.Finish=13;fx.Brightness=115;fx.Saturation=85;break;
    }
    model.Effects=fx;SyncModelEffects();Changed();note.Text="Effektmix „"+FxPresets[k]+"“ · alle Regler bleiben anpassbar · Rückgängig bringt den vorherigen Mix zurück.";
  }
  void RandomEffects(){
    Remember();model.Effects=new FigureEffects{Finish=experiment.Next(FigureModel.Finishes.Length),Brightness=experiment.Next(70,151),Contrast=experiment.Next(80,146),Saturation=experiment.Next(45,171),Glow=experiment.Next(60,241),Roughness=experiment.Next(5,91),Metal=experiment.Next(101),Rim=experiment.Next(76)};
    SyncModelEffects();Changed();note.Text="Neuer Effektmix · feinjustieren oder mit Rückgängig den vorherigen Mix zurückholen.";
  }
  void ApplyStrokePreset(int k){
    int[] effects={1,5,3,7,9,10};Color[] colors={Color.Cyan,Color.Magenta,Color.Lime,Color.Orange,Color.FromArgb(100,190,255),TecMon.Violet};
    SetEffect(effects[k]);SetShape(k==3?2:k==5?1:0);strength.Value=k==5?6:8;speed.Value=k==3?8:k==5?3:5;
    SetColor(colors[k],true);color2=k==1?Color.Cyan:k==3?Color.Red:k==4?Color.White:Color.Empty;swatch2.Invalidate();brush.Value=4;
    note.Text="Strich-Vorlage gewählt · neu zeichnen oder unten auf vorhandene Striche anwenden.";
  }
  void ApplyToStrokes(bool all){
    EndGesture();var list=model.Strokes;if(list.Count==0){note.Text="Zeichne zuerst einen 3D-Strich.";return;}
    var before=Snapshot();for(int i=all?0:list.Count-1;i<list.Count;i++)Configure(list[i],true);
    model.SetStrokes(list);Remember(before);Changed();note.Text=all?"Einstellungen auf alle 3D-Striche angewendet.":"Letzten 3D-Strich angepasst.";
  }
  void SyncModelEffects(){
    if(modelFxSliders.Count==0)return;syncing=true;var fx=model.Effects;
    var values=new Dictionary<string,int>{{"brightness",fx.Brightness},{"contrast",fx.Contrast},{"saturation",fx.Saturation},{"glow",fx.Glow},{"roughness",fx.Roughness+1},{"metal",fx.Metal+1},{"rim",fx.Rim}};
    foreach(var pair in values){var bar=modelFxSliders[pair.Key];bar.Value=pair.Value;string label=bar.AccessibleName;modelFxLabels[pair.Key].Text=(pair.Key=="roughness"||pair.Key=="metal"?(bar.Value==0?"Original":(bar.Value-1)+" %"):bar.Value+" %");}modelFinish.SelectedIndex=fx.Finish;syncing=false;ShowModelFinish();
  }
  static readonly string[] ImageSides={"Vorn","Links","Hinten","Rechts","Oben","Unten"};
  void BuildImageTools(){
    Header("BILD AUF DIESE SEITE",imageRows);var row=Row(54,imageRows);
    imageInfo.Location=new Point(0,0);imageInfo.Size=new Size(RowW,54);imageInfo.ForeColor=Muted;imageInfo.Font=new Font("Segoe UI",9);row.Controls.Add(imageInfo);
    row=Row(44,imageRows);ToolButton(row,"PNG / JPEG laden …",0,0,RowW,LoadProjectionImage).Height=40;
    row=Row(38,imageRows);ToolButton(row,"Ladebild entfernen",0,0,RowW,()=>{imagePlacements[sideIndex]=null;SyncImageTools();ProjectionChanged();Hint();});
    foreach(var key in new[]{"scale","angle","x","y","opacity"}){
      var bar=new TrackBar();var label=new Label();imageSliders[key]=bar;row=Row(50,imageRows);
      string title=key=="scale"?"GRÖSSE":key=="angle"?"DREHEN":key=="x"?"LINKS / RECHTS":key=="y"?"HOCH / RUNTER":"DECKKRAFT";
      Slider(row,bar,label,title,key=="scale"?10:key=="opacity"?0:key=="angle"?-180:-100,key=="scale"?300:key=="angle"?180:100,key=="scale"||key=="opacity"?100:0,0);
      string field=key;bar.ValueChanged+=(a,b)=>{label.Text=bar.Value+(field=="angle"?"°":" %");if(syncingImage)return;var placement=imagePlacements[sideIndex];if(placement==null)return;switch(field){case "scale":placement.Scale=bar.Value;break;case "angle":placement.Angle=bar.Value;break;case "x":placement.X=bar.Value;break;case "y":placement.Y=bar.Value;break;case "opacity":placement.Opacity=bar.Value;break;}ProjectionChanged();};
      label.Text=bar.Value+(key=="angle"?"°":" %");
    }
    row=Row(32,imageRows);imageMirror.Text="Bild spiegeln";imageMirror.AutoSize=true;imageMirror.CheckedChanged+=(a,b)=>{if(syncingImage||imagePlacements[sideIndex]==null)return;imagePlacements[sideIndex].Mirror=imageMirror.Checked;ProjectionChanged();};row.Controls.Add(imageMirror);
    row=Row(46,imageRows);ToolButton(row,"Alle Bilder übernehmen",0,0,RowW,()=>{if(ApplyImages())SetMode(Mode.Model);}).Height=42;
    row=Row(135,imageRows);row.Controls.Add(new Label{Text="Vorn, links, hinten und rechts getrennt laden; oben/unten sind optional. Ziehen verschiebt das Bild. Transparente PNGs eignen sich als Sticker. Nur sichtbare Hülle; das LED-Gesicht bleibt frei. Bei Überlappungen zählt die am direktesten sichtbare Seite. Erst Speichern ändert die Desktopfigur.",Size=new Size(RowW,135),ForeColor=Muted,Font=new Font("Segoe UI",9)});
  }
  void SyncImageTools(){
    var p=imagePlacements[sideIndex];imageInfo.Text=ImageSides[sideIndex]+" · "+(p==null?"noch kein Bild":p.Name)+"\n"+imagePlacements.Count(x=>x!=null)+" Seiten vorbereitet";
    syncingImage=true;try{foreach(var pair in imageSliders){int value=pair.Key=="scale"?(p==null?100:p.Scale):pair.Key=="angle"?(p==null?0:p.Angle):pair.Key=="x"?(p==null?0:p.X):pair.Key=="y"?(p==null?0:p.Y):(p==null?100:p.Opacity);pair.Value.Value=value;pair.Value.Enabled=p!=null;}imageMirror.Checked=p!=null&&p.Mirror;imageMirror.Enabled=p!=null;}finally{syncingImage=false;}
  }
  void LoadProjectionImage(){
    using(var dialog=new OpenFileDialog{Title="Bild für "+ImageSides[sideIndex]+" laden",Filter="PNG / JPEG|*.png;*.jpg;*.jpeg",CheckFileExists=true}){
      if(dialog.ShowDialog(this)!=DialogResult.OK)return;
      try{var data=FigureImageProjection.ImageData.Read(dialog.FileName);imagePlacements[sideIndex]=new FigureImageProjection.Placement{Image=data,Name=Path.GetFileName(dialog.FileName)};SyncImageTools();ProjectionChanged();note.Text="Bildvorschau · ziehen, skalieren und drehen · noch nicht übernommen.";}catch(Exception error){note.Text="Bild konnte nicht geladen werden: "+error.Message;}
    }
  }
  Bitmap ImageProjectionPreview(bool all){
    int which=all?-1:sideIndex;var before=model.PaintData;var parts=model.PaintParts;
    try{
      if(projectionRevision!=imageRevision||projectionSide!=which){
        if(all){FigureImageProjection.ApplyBatch(model,FlatSize,imagePlacements,new[]{0});}
        else FigureImageProjection.Apply(model,sideIndex,FlatSize,imagePlacements[sideIndex],new[]{0});
        projectionPaint=model.PaintData;projectionParts=model.PaintParts;projectionRevision=imageRevision;projectionSide=which;
      }
      model.SetPaint(projectionPaint,projectionParts);
      return all?model.Render(turn.Value,tilt.Value):model.SideImage(sideIndex,FlatSize,0);
    }finally{model.SetPaint(before,parts);}
  }
  bool ApplyImages(){
    if(!ImagesPending)return false;EndGesture();var before=Snapshot();
    try{FigureImageProjection.ApplyBatch(model,FlatSize,imagePlacements,new[]{0});}
    catch{Restore(before);throw;}
    bool changed=!before.Paint.SequenceEqual(model.PaintData)||!before.PaintParts.SequenceEqual(model.PaintParts);
    if(changed){Remember(before);Changed();for(int side=0;side<6;side++)imagePlacements[side]=null;SyncImageTools();ProjectionChanged();}
    note.Text=changed?"Bilder als Bemalung übernommen · Rückgängig bleibt möglich · Speichern ändert deine Figur.":"Bild transparent oder außerhalb der Hülle · bitte anpassen oder Ladebild entfernen.";return changed;
  }
  void BuildTools(){
    Header("WERKZEUG",hullRows);
    var row=Row(34,hullRows);var names=new[]{"Pinsel","Radierer (E)"};
    for(int i=0;i<2;i++){Tool k=(Tool)i;var b=Chip(row,names[i],i*(RowW/2+2),0,RowW/2-2,32,()=>SetTool(k));toolButtons.Insert(i,b);}
    row=Row(50,hullRows);Slider(row,brush,brushLabel,"PINSEL",1,48,4,0);brush.ValueChanged+=(s,e)=>{ShowSliders();view.Invalidate();};
    row=Row(50,paintRows);Slider(row,opacity,opacityLabel,"DECKKRAFT",1,10,10,0);opacity.ValueChanged+=(s,e)=>ShowSliders();
  }
  void BuildParts(){
    Header("BEREICH WÄHLEN",paintRows);
    var row=Row(40,paintRows);AddPart(row,0,0,RowW,0);
    if(model.BaseModel=="tecmon-original"){
      BuildPartGroup("Gesicht",14,new[]{9,10,8,16},true);
      BuildPartGroup("Ohren",3,new[]{11,12,17,18},false);
      BuildPartGroup("Gehäuse",15,new[]{19,2,13,4,5,20,7},false);
    }else{
      foreach(int id in new[]{2,13,20}){row=Row(40,paintRows);AddPart(row,id,0,RowW,0);}
      row=Row(40,paintRows);ToolButton(row,"Augen separat entwerfen →",0,0,RowW,()=>SetTab(2));
    }
    row=Row(66,paintRows);partInfo.Location=new Point(0,0);partInfo.Size=new Size(RowW,64);partInfo.ForeColor=Muted;partInfo.Font=new Font("Segoe UI",8.5f);row.Controls.Add(partInfo);
  }
  /* Effekte für die gewählten Bereiche (ab 0.67): ein Klick färbt alle gewählten Flächen mit Farbe, Material und
     Leuchten auf einmal; ersetzt den früheren Extra-Schritt „Teil einfärben“. Leere Farbe = aktuelle Pinselfarbe. */
  public sealed class PartEffect{public string Name,Hint;public Color Color;public int Finish,Glow=5,Pattern=-1,Scale=4;public bool KeepFinish;}
  static PartEffect Fx(string name,string hint,Color c,int finish){return new PartEffect{Name=name,Hint=hint,Color=c,Finish=finish};}
  static PartEffect Fx(string name,string hint,Color c,int finish,string pattern,int glow){var e=Fx(name,hint,c,finish);e.Pattern=pattern==null?-1:Array.IndexOf(FigureModel.PatternIds,pattern);e.Glow=glow;return e;}
  public static readonly PartEffect[] PartEffects={
    new PartEffect{Name="Nur Farbton",Hint="Pinselfarbe, Material und Kanten bleiben",KeepFinish=true},
    Fx("Metallic","glänzendes Metall in deiner Farbe",Color.Empty,1),Fx("Glanzlack","satte Farbe unter Klarlack",Color.Empty,12),
    Fx("Neon-Glühen","leuchtet selbst, Kanten glühen",Color.Empty,9,null,9),Fx("Chamäleon","Farbe kippt mit dem Blickwinkel",Color.Empty,14),
    Fx("Glitzer","funkelnde Flocken",Color.Empty,15),Fx("Eloxiert","buntes Alu",Color.Empty,19),
    Fx("Samt","weich mit hellem Flaum",Color.Empty,18),Fx("Comic","Licht in harten Stufen",Color.Empty,5),
    Fx("Matt","stumpf, kaum Glanz",Color.Empty,2),Fx("Satin","seidenmatt",Color.Empty,11),
    Fx("Gold poliert","warme Reflexe",Color.FromArgb(232,190,92),10),Fx("Chrom","spiegelt scharf",Color.FromArgb(200,205,215),4),
    Fx("Glut","glühende Risse unter dunkler Kruste",Color.FromArgb(255,90,20),16,null,8),Fx("Frost","eisig mit weißen Kanten",Color.FromArgb(170,220,255),17),
    Fx("Holo-Folie","Regenbogen je Blickwinkel",Color.FromArgb(235,235,245),8),Fx("Perlmutt","zarter Schimmer",Color.FromArgb(245,225,235),13),
    Fx("Carbon","Kohlefaser mit Glanz",Color.FromArgb(70,70,82),3,"carbon",5),Fx("Galaxie","Sternennebel, leuchtet",Color.FromArgb(124,58,237),3,"galaxy",8),
    Fx("Tarnung","Camouflage, matt",Color.FromArgb(96,116,64),2,"camo",5),Fx("Drachenhaut","Schuppen mit Glanz",Color.FromArgb(30,150,96),3,"dragon",5),
    Fx("Eiskristall","Eismuster mit Frost",Color.FromArgb(150,210,255),17,"ice",5),Fx("Tiger","Streifen, Kunststoff",Color.FromArgb(249,115,22),6,"tiger",5),
    Fx("Cyber-Raster","leuchtende Linien",Color.FromArgb(34,211,238),9,"cyber",8),Fx("Lava","Lavamuster, glüht",Color.FromArgb(255,110,30),16,"lava",8),
    Fx("Carbon Gewebe","Kohlefaser, Glanz wandert über die Fäden",Color.FromArgb(120,120,135),3,"carbon-weave",5)};
  public readonly List<Button> partEffectButtons=new List<Button>();
  public readonly Dictionary<string,Button> folds=new Dictionary<string,Button>();
  /* Aufklappbarer Bereich in der rechten Spalte: Kopf mit +/−, Inhalt standardmäßig zu (Tag "menu-details"). */
  void Fold(string title,List<Control> group,string tip,Action build){
    var head=Row(40,group);int first=group.Count;build();var rows=group.Skip(first).ToList();
    foreach(var c in rows){c.Tag="menu-details";c.AccessibleDescription="closed";c.Visible=false;}
    Button b=null;b=ToolButton(head,title+"  +",0,0,RowW,()=>{bool open=rows.Count>0&&rows[0].AccessibleDescription!="open";side.SuspendLayout();foreach(var c in rows){c.AccessibleDescription=open?"open":"closed";c.Visible=open;}side.ResumeLayout();b.Text=title+(open?"  −":"  +");});
    b.TextAlign=ContentAlignment.MiddleLeft;b.Font=new Font("Segoe UI",9.5f,FontStyle.Bold);b.AccessibleName="Menü "+title;tips.SetToolTip(b,tip);folds[title]=b;
  }
  void EffectGrid(int from,int to){
    int n=to-from;var row=Row(((n+1)/2)*44,paintRows);
    for(int i=0;i<n;i++){int k=from+i;var fx=PartEffects[k];var b=Chip(row,fx.Name,(i%2)*(RowW/2+2),(i/2)*44,RowW/2-2,40,()=>ApplyPartEffect(k));b.Font=new Font("Segoe UI",8.5f);b.AccessibleName="Effekt "+fx.Name;b.AccessibleDescription=fx.Hint;tips.SetToolTip(b,fx.Name+": "+fx.Hint);
      if(fx.Color.IsEmpty)b.Paint+=(s,e)=>{using(var dot=new SolidBrush(color))e.Graphics.FillPolygon(dot,new[]{new Point(8,20),new Point(13,15),new Point(18,20),new Point(13,25)});};
      else{var c=fx.Color;b.Paint+=(s,e)=>{using(var dot=new SolidBrush(c))e.Graphics.FillPolygon(dot,new[]{new Point(8,20),new Point(13,15),new Point(18,20),new Point(13,25)});};}
      b.Padding=new Padding(14,0,0,0);partEffectButtons.Add(b);}
  }
  void BuildPartAppearance(){
    var row=Row(36,paintRows);
    ToolButton(row,"Pinselfarbe drauf",0,0,RowW/2-2,FillPart).Height=34;
    ToolButton(row,"Zurücksetzen",RowW/2+2,0,RowW/2-2,ResetPart).Height=34;
    int own=PartEffects.Count(x=>x.Color.IsEmpty);
    Fold("EFFEKTE",paintRows,"Ein Klick färbt alle oben gewählten Bereiche auf einmal um: Farbe, Material und Leuchten.",()=>{
      var info=Row(34,paintRows);info.Controls.Add(new Label{Text="Ein Klick färbt alle oben gewählten Bereiche sofort um. Rauten zeigen die Farbe.",Location=new Point(0,0),Size=new Size(RowW,34),ForeColor=Muted,Font=new Font("Segoe UI",8.5f)});
      Header("IN DEINER PINSELFARBE",paintRows);EffectGrid(0,own);
      Header("FERTIGE EFFEKTE",paintRows);EffectGrid(own,PartEffects.Length);
    });
    Fold("OBERFLÄCHE",paintRows,"Nur das Material der gewählten Bereiche ändern, Farbe bleibt.",()=>{
      var tiles=Row(TileRows()*TileH,paintRows);
      for(int i=0;i<FigureModel.Finishes.Length;i++){int k=i;finishButtons.Add(MaterialTile(tiles,k,()=>SetFinish(k),"Oberfläche: "));}
    });
    Fold("MUSTER",paintRows,"Muster, Mustergröße und Leuchtstärke der gewählten Bereiche.",()=>{
    int count=FigureModel.PatternIds.Length+1,cols=4,cell=RowW/cols;var grid=Row(((count+cols-1)/cols)*(cell-4)+4,paintRows);
    for(int i=0;i<count;i++){int k=i-1;var b=new Button{Location=new Point((i%cols)*cell,(i/cols)*(cell-4)),Size=new Size(cell-4,cell-8),FlatStyle=FlatStyle.Flat,BackColor=Raised,ForeColor=Color.White,Cursor=Cursors.Hand,Font=new Font("Segoe UI",7.5f,FontStyle.Bold),TextAlign=ContentAlignment.BottomCenter,AccessibleName=k<0?"Kein Muster":"Muster "+FigureModel.PatternNames[k]};
      b.Text=k<0?"Kein":FigureModel.PatternNames[k];b.FlatAppearance.BorderColor=TecMon.Violet;b.FlatAppearance.BorderSize=2;
      if(k>=0){var preview=model.PatternPreview(k,cell-8);b.BackgroundImage=preview;b.BackgroundImageLayout=ImageLayout.Stretch;}
      b.Paint+=(s,e)=>{var me=(Button)s;var r=new Rectangle(0,me.Height-16,me.Width,16);using(var shade=new SolidBrush(Color.FromArgb(170,10,8,18)))e.Graphics.FillRectangle(shade,r);TextRenderer.DrawText(e.Graphics,me.Text,me.Font,r,Color.White,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);};
      CutCorners(b,6);b.Click+=(s,e)=>SetPattern(k);grid.Controls.Add(b);patternButtons.Add(b);}
    var r1=Row(50,paintRows);Slider(r1,patternScale,scaleLabel,"MUSTERGRÖSSE",1,8,4,0);patternScale.ValueChanged+=(s,e)=>{ShowSliders();if(!syncing)UpdateStyle(x=>x.Scale=patternScale.Value);};
    var r2=Row(50,paintRows);Slider(r2,glow,glowLabel,"LEUCHTSTÄRKE",0,10,5,0);glow.ValueChanged+=(s,e)=>{ShowSliders();if(!syncing)UpdateStyle(x=>x.Glow=glow.Value);};
    });
  }
  void BuildStrokes(){
    Header("STRICH-VORLAGEN",strokeRows);var templates=Row(3*44,strokeRows);var names=new[]{"Neon","Plasma","Regenbogen","Feuer","Eis","Schweben"};
    for(int i=0;i<names.Length;i++){int k=i;Chip(templates,names[i],(i%2)*128,(i/2)*44,122,40,()=>ApplyStrokePreset(k));}
    Header("EFFEKT",strokeRows);
    var row=Row(((FigureModel.StrokeEffects.Length+2)/3)*34,strokeRows);
    for(int i=0;i<FigureModel.StrokeEffects.Length;i++){int k=i;var b=Chip(row,FigureModel.StrokeEffects[i],(i%3)*(RowW/3+1),(i/3)*34,RowW/3-2,30,()=>SetEffect(k));b.Font=new Font("Segoe UI",8.5f);effectButtons.Add(b);}
    Header("FORM",strokeRows);
    row=Row(34,strokeRows);
    for(int i=0;i<FigureModel.StrokeShapes.Length;i++){int k=i;var b=Chip(row,FigureModel.StrokeShapes[i],(i%3)*(RowW/3+1),0,RowW/3-2,30,()=>SetShape(k));b.Font=new Font("Segoe UI",8.5f);shapeButtons.Add(b);}
    row=Row(50,strokeRows);Slider(row,strength,strengthLabel,"STÄRKE",1,10,5,0);strength.ValueChanged+=(s,e)=>ShowSliders();
    row=Row(50,strokeRows);Slider(row,speed,speedLabel,"TEMPO",1,10,5,0);speed.ValueChanged+=(s,e)=>ShowSliders();
    Header("ZWEITE FARBE (VERLAUF, FEUER, LAUFLICHT)",strokeRows);
    row=Row(32,strokeRows);
    swatch2.Location=new Point(0,0);swatch2.Size=new Size(62,30);swatch2.Paint+=(s,e)=>PaintSwatch(e.Graphics,swatch2,color2,color2.IsEmpty);row.Controls.Add(swatch2);
    var take=ToolButton(row,"Aktuelle Farbe",68,0,110,()=>{color2=color;swatch2.Invalidate();note.Text="Zweite Farbe gesetzt · gilt für neue Striche.";});take.Height=30;CutCorners(take,6);
    var none=ToolButton(row,"Ohne",184,0,66,()=>{color2=Color.Empty;swatch2.Invalidate();});none.Height=30;CutCorners(none,6);
    Header("VORHANDENE STRICHE ÄNDERN",strokeRows);row=Row(88,strokeRows);
    ToolButton(row,"Auf letzten Strich anwenden",0,0,RowW,()=>ApplyToStrokes(false)).Height=40;
    ToolButton(row,"Auf alle Striche anwenden",0,44,RowW,()=>ApplyToStrokes(true)).Height=40;AnimationButton(strokeRows);
  }
  void BuildFaceControls(){
    Header("GETRENNTE GESICHTSEBENEN",eyeRows);
    var select=Row(126,eyeRows);string[] labels={"Augen malen / laden","Mund in Ruhe","Mund beim Sprechen"};
    for(int k=0;k<3;k++){int slot=k;var b=ToolButton(select,labels[k],0,k*42,RowW,()=>SelectFaceSlot(slot));b.Height=40;faceSlotButtons.Add(b);}Mark(faceSlotButtons[0],true);
    var files=Row(80,eyeRows);ToolButton(files,"PNG hochladen …",0,0,RowW,LoadFacePng);ToolButton(files,"Diese Ebene leeren",0,42,RowW,ClearFaceLayer);
    var alignment=Row(50,eyeRows);faceAligned.Text="PNG enthält die ganze Gesichtsfläche\n(Position beibehalten, ideal 3:2)";faceAligned.Checked=true;faceAligned.Size=new Size(RowW,48);alignment.Controls.Add(faceAligned);
    var help=Row(105,eyeRows);help.Controls.Add(new Label{Text="Augen und Münder unabhängig malen oder als PNG laden. Ruhe: geschlossener Mund. Sprechen: offene Variante; ohne sie bleibt der Ruhemund. PNG bleibt lokal, maximal 32 MB / 4096². Gespeichert werden 48 × 32 Pixel je Ebene.",Size=new Size(RowW,105),ForeColor=Muted,Font=new Font("Segoe UI",9)});
    var mouths=Row(84,eyeRows);string[] mouthNames={"Lächeln","Neutral","Offen","Fänge"};for(int k=0;k<4;k++){int kind=k;ToolButton(mouths,mouthNames[k],(k%2)*(RowW/2+2),(k/2)*42,RowW/2-3,()=>ApplyMouthTemplate(kind));}
    var tools=Row(42,eyeRows);ToolButton(tools,"Pinsel",0,0,RowW/2-3,()=>SetTool(Tool.Brush));ToolButton(tools,"Radierer",RowW/2+3,0,RowW/2-3,()=>SetTool(Tool.Eraser));
    var size=Row(52,eyeRows);var label=new Label();var faceBrush=new TrackBar();Slider(size,faceBrush,label,"PINSELGRÖSSE",1,12,Math.Max(1,(brush.Value+2)/4),0);label.Text=faceBrush.Value+" px";faceBrush.ValueChanged+=(a,b)=>{brush.Value=Math.Min(brush.Maximum,faceBrush.Value*4-2);label.Text=faceBrush.Value+" px";};brush.ValueChanged+=(a,b)=>{faceBrush.Value=Math.Min(faceBrush.Maximum,Math.Max(1,(brush.Value+2)/4));};
  }
  void BuildEyes(){
    var row=Row(28,eyeRows);mirror.Text="Spiegeln (beide Augen)";mirror.Checked=true;mirror.AutoSize=false;mirror.Size=new Size(RowW,26);mirror.Location=new Point(0,0);mirror.CheckedChanged+=(s,e)=>eyes.Invalidate();row.Controls.Add(mirror);
    var sizeRow=Row(50,eyeRows);var eyeSize=new Label();Slider(sizeRow,new TrackBar(),eyeSize,"",1,1,1,0).Visible=false;sizeRow.Height=0;
    Header("VORLAGEN (IN DER AKTUELLEN FARBE)",eyeRows);
    int n=Templates.Length+1;row=Row(((n+2)/3)*38,eyeRows);
    for(int i=0;i<Templates.Length;i++){string name=Templates[i];var b=ToolButton(row,name,(i%3)*(RowW/3+1),(i/3)*38,RowW/3-2,()=>ApplyTemplate(name));b.Height=34;CutCorners(b,6);}
    var original=ToolButton(row,"Original",(Templates.Length%3)*(RowW/3+1),(Templates.Length/3)*38,RowW/3-2,ApplyOriginalEyes);original.Height=34;CutCorners(original,6);
  }
  void SelectFaceSlot(int slot){EndGesture();faceSlot=slot;for(int k=0;k<faceSlotButtons.Count;k++)Mark(faceSlotButtons[k],k==slot);mirror.Text=slot==0?"Spiegeln (beide Augen)":"Symmetrisch malen";RefreshFaceModel();eyes.Invalidate();needRender=true;note.Text=slot==2?"Sprechmund-Vorschau · erscheint nur beim Sprechen. Ohne eigene Variante gilt der Ruhemund.":slot==1?"Ruhemund · hier einen geschlossenen Mund malen oder laden.":"Augen-Ebene · PNG laden oder ins Raster malen.";}
  void EnsureFaceLayers(){if(faceLayers!=null)return;faceLayers=FigureFaceLayers.Split(face.Any((value)=>value!=0)?face:model.DefaultFacePixels());}
  void RefreshFaceModel(){
    if(faceLayers==null)model.SetCustomFace(face);else{face=faceLayers.Idle();model.SetCustomFace(face,faceLayers.Speaking(),faceLayers.Blink());}
    model.SetFace("",0,0);model.SetFace(faceSlot==2&&faceLayers!=null?"talkA":"idle",0,0);
  }
  void ImportFacePng(string file,bool aligned){var data=FigureFaceLayers.ReadPng(file,faceSlot,aligned);EndGesture();Remember();EnsureFaceLayers();faceLayers.Set(faceSlot,data);FaceChanged();note.Text="PNG als "+(faceSlot==0?"Augen":faceSlot==1?"Ruhemund":"Sprechmund")+" übernommen · lokal auf 48 × 32 verkleinert · weiter malen oder speichern.";}
  void LoadFacePng(){using(var dialog=new OpenFileDialog{Title="PNG für "+(faceSlot==0?"Augen":faceSlot==1?"Ruhemund":"Sprechmund")+" laden",Filter="PNG (*.png)|*.png",CheckFileExists=true}){if(dialog.ShowDialog(this)!=DialogResult.OK)return;try{ImportFacePng(dialog.FileName,faceAligned.Checked);}catch(Exception error){note.Text="PNG konnte nicht geladen werden: "+error.Message;}}}
  void ClearFaceLayer(){EndGesture();Remember();EnsureFaceLayers();if(faceSlot==2)faceLayers.Talk=null;else faceLayers.Set(faceSlot,new byte[FigureFaceLayers.Length]);FaceChanged();note.Text=faceSlot==2?"Sprechmund entfernt · beim Sprechen gilt jetzt der Ruhemund.":"Ebene geleert · andere Gesichtsebenen bleiben erhalten.";}
  void ApplyMouthTemplate(int kind){
    EndGesture();Remember();EnsureFaceLayers();var data=new byte[FigureFaceLayers.Length];
    Action<int,int> dot=(x,y)=>{int o=(y*48+x)*4;data[o]=color.R;data[o+1]=color.G;data[o+2]=color.B;data[o+3]=255;};
    for(int x=17;x<=30;x++){int y=kind==1?25:kind==2?23:25+(int)Math.Round(2*(1-Math.Pow((x-23.5)/6.5,2)));dot(x,y);if(kind==2){dot(x,28);if(x==17||x==30)for(int j=24;j<28;j++)dot(x,j);}}
    if(kind==3)foreach(int x in new[]{18,29})for(int y=24;y<=27;y++)dot(x,y);
    int slot=faceSlot==2?2:1;faceLayers.Set(slot,data);SelectFaceSlot(slot);FaceChanged();
  }
  void BuildDesigns(){
    var resetRow=Row(48,designRows);
    ToolButton(resetRow,"Original wiederherstellen",0,0,RowW,()=>ApplyLook(new FigureLook{Name="Original",BaseModel=model.BaseModel},"Original als Entwurf gewählt · Speichern übernimmt es."));
    Header("DESIGN-NAME",designRows);
    var row=Row(30,designRows);designName.Location=new Point(0,0);designName.Size=new Size(RowW,28);designName.BackColor=Surface;designName.ForeColor=Color.White;designName.BorderStyle=BorderStyle.FixedSingle;designName.MaxLength=40;designName.AccessibleName="Name des Designs";row.Controls.Add(designName);
    Header("TEILEN",designRows);
    row=Row(84,designRows);
    ToolButton(row,"Als Datei speichern …",0,0,RowW,ExportDesign).Height=38;
    ToolButton(row,"Design-Datei laden …",0,44,RowW,ImportDesign).Height=38;
    row=Row(120,designRows);row.Controls.Add(new Label{Text="Eine Design-Datei ("+FigureLook.DesignExtension+") enthält Bemalung, Teile, Muster, Augen und 3D-Striche, aber keine Programme oder Pfade. Wer sie lädt, sieht sie hier als Entwurf und übernimmt sie mit Speichern.",Location=new Point(0,0),Size=new Size(RowW,120),ForeColor=Muted,Font=new Font("Segoe UI",9)});
  }
  string PartTitle(int id){return model.BaseModel=="tecmon-original"?FigureModel.PartNames[id]:id==2?"Hülle · vorn & Seiten":id==13?"Hülle · Rückseite":id==20?"Leuchten":FigureModel.PartNames[id];}
  void AddPart(Control row,int id,int x,int width,int y){
    var b=Chip(row,PartTitle(id),x,y,width,40,()=>TogglePart(id));b.Tag=id;b.Font=new Font("Segoe UI",9);partButtons.Add(b);
  }
  void BuildPartGroup(string name,int selection,int[] children,bool eyesLink){
    var head=Row(42,paintRows);AddPart(head,selection,0,RowW-46,0);
    var detail=Row(((children.Length+1)/2)*42+(eyesLink?42:0),paintRows);detail.Visible=false;
    for(int i=0;i<children.Length;i++)AddPart(detail,children[i],(i%2)*126,122,(i/2)*42);
    if(eyesLink)ToolButton(detail,"Augen separat entwerfen →",0,((children.Length+1)/2)*42,RowW,()=>SetTab(2));
    // SetTab/SetMode respektieren den aufgeklappten Zustand statt alles einzublenden.
    detail.Tag="part-details";
    var expand=Chip(head,"+",RowW-42,0,42,40,()=>{detail.Visible=!detail.Visible;detail.AccessibleDescription=detail.Visible?"open":"closed";foreach(Control c in head.Controls)if(c.AccessibleName=="Gruppe aufklappen")c.Text=detail.Visible?"−":"+";});
    expand.AccessibleName="Gruppe aufklappen";detail.AccessibleDescription="closed";
  }
  bool syncing;
  /* ---------- Bauteile im TecMon-Stil ---------- */
  static System.Drawing.Drawing2D.GraphicsPath CutPath(RectangleF r,float c){var p=new System.Drawing.Drawing2D.GraphicsPath();p.AddPolygon(new[]{new PointF(r.Left+c,r.Top),new PointF(r.Right,r.Top),new PointF(r.Right,r.Bottom-c),new PointF(r.Right-c,r.Bottom),new PointF(r.Left,r.Bottom),new PointF(r.Left,r.Top+c)});return p;}
  static void CutCorners(Control b,float c){using(var path=CutPath(new RectangleF(0,0,b.Width,b.Height),c))b.Region=new Region(path);}
  /* Knöpfe: zwei abgeschnittene Ecken, lila Rahmen, Gold-Schrift. */
  Button ToolButton(Control host,string text,int x,int y,int width,Action action){
    var b=new Button{Text=text,Location=new Point(x,y),Size=new Size(width,40),BackColor=Raised,ForeColor=TecMon.Gold,FlatStyle=FlatStyle.Flat,Cursor=Cursors.Hand};
    b.FlatAppearance.BorderColor=TecMon.Violet;b.FlatAppearance.MouseOverBackColor=Color.FromArgb(52,40,78);b.SizeChanged+=(s,e)=>CutCorners(b,7);CutCorners(b,7);b.Click+=(s,e)=>action();host.Controls.Add(b);return b;}
  /* Auswahl: aktive Wahl gold gefüllt, sonst lila Rahmen. */
  Button Chip(Control host,string text,int x,int y,int width,int height,Action action){var b=ToolButton(host,text,x,y,width,action);b.Height=height;return b;}
  static void Mark(Button b,bool on){if(b.BackgroundImage!=null){b.FlatAppearance.BorderColor=on?TecMon.Gold:TecMon.Violet;b.FlatAppearance.BorderSize=on?3:2;b.Invalidate();return;}b.BackColor=on?TecMon.Gold:Raised;b.ForeColor=on?Color.FromArgb(20,16,30):TecMon.Gold;b.FlatAppearance.BorderColor=on?TecMon.Gold:TecMon.Violet;b.FlatAppearance.MouseOverBackColor=on?Color.FromArgb(244,214,140):Color.FromArgb(52,40,78);b.Font=new Font(b.Font.FontFamily,b.Font.Size,on?FontStyle.Bold:FontStyle.Regular);}
  Button ColorButton(Control host,Color c,int x,int y,string name){
    var b=new Button{Location=new Point(x,y),Size=new Size(38,32),BackColor=c,FlatStyle=FlatStyle.Flat,AccessibleName=name,Cursor=Cursors.Hand};
    b.FlatAppearance.BorderSize=0;b.FlatAppearance.MouseOverBackColor=c;b.FlatAppearance.MouseDownBackColor=c;CutCorners(b,6);
    b.Paint+=(s,e)=>{var me=(Button)s;if(me.BackColor.ToArgb()==color.ToArgb()&&!eraser){e.Graphics.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;using(var pen=new Pen(Color.White,2))using(var path=CutPath(new RectangleF(2,2,me.Width-5,me.Height-5),5))e.Graphics.DrawPath(pen,path);}};
    host.Controls.Add(b);return b;}
  /* ---------- Zustand ---------- */
  public void SetTab(int next){
    if((next==4)!=(tab==4))galleryBuilt=false;
    EndGesture();EndRotate();tab=next;for(int i=0;i<tabButtons.Count;i++)Mark(tabButtons[i],i==next);
    bool hull=tab==1,eye=tab==2,designs=tab==0||tab==4,fx=tab==3;
    if(fx){mode=Mode.Model;for(int i=0;i<modeButtons.Count;i++)Mark(modeButtons[i],i==0);SyncModelEffects();}
    side.SuspendLayout();
    foreach(var c in imageRows)c.Visible=hull&&mode==Mode.Images;foreach(var c in colorRows)c.Visible=(hull&&mode!=Mode.Images)||eye;foreach(var c in hullRows)c.Visible=hull&&mode!=Mode.Images;foreach(var c in paintRows)c.Visible=hull&&mode!=Mode.Images&&mode!=Mode.Strokes&&(Convert.ToString(c.Tag)!="part-details"&&Convert.ToString(c.Tag)!="menu-details"||c.AccessibleDescription=="open");foreach(var c in strokeRows)c.Visible=hull&&mode==Mode.Strokes;
    foreach(var c in modelFxRows)c.Visible=fx&&(Convert.ToString(c.Tag)!="fx-details"||c.AccessibleDescription=="open");
    foreach(var c in eyeRows)c.Visible=eye;foreach(var c in designRows)c.Visible=tab==0;toolHelp.Visible=hull&&mode!=Mode.Images;
    side.ResumeLayout();
    foreach(var c in modeOnly)c.Visible=hull;view.Visible=hull||fx;view.Cursor=fx?Cursors.Default:mode==Mode.Images?Cursors.SizeAll:Cursors.Cross;foreach(var c in rotateOnly)c.Visible=(hull&&!Is2D)||fx;
    if(ModelSelection!=null)galleryBaseModel.Text=skinGallery?"ORIGINAL-SKINS · TECMON ORIGINAL":"MODELL UND DESIGN WÄHLEN\nAktiv: "+FigureModelSource.Name;
    galleryBaseModel.Visible=tab==0;int galleryTop=tab==0?124:60;gallery.SetBounds(gallery.Left,galleryTop,gallery.Width,ClientSize.Height-galleryTop-96);
    foreach(var b in sideButtons)b.Visible=hull&&(mode==Mode.Sides||mode==Mode.Images);eyes.Visible=eye;eyePreview.Visible=eye;gallery.Visible=designs;if(designs)BuildGallery();
    if(eye){brush.Maximum=48;RefreshFaceModel();}UpdateHelp();Hint();needRender=true;eyes.Invalidate();
  }
  public void SetMode(Mode next){EndGesture();mode=next;int limit=mode==Mode.Strokes?12:48;brush.Value=Math.Min(brush.Value,limit);brush.Maximum=limit;for(int i=0;i<modeButtons.Count;i++)Mark(modeButtons[i],(next==Mode.Images?2:(int)next)==i);SetTab(1);DrawModel();}
  void SetSide(int next){EndGesture();sideIndex=next;SyncImageTools();for(int i=0;i<sideButtons.Count;i++)Mark(sideButtons[i],i==next);needRender=true;}
  void SetTool(Tool next){tool=next;for(int i=0;i<toolButtons.Count;i++)Mark(toolButtons[i],i==(int)next);swatch.Invalidate();Invalidate(true);view.Cursor=next==Tool.Picker?Cursors.Hand:Cursors.Cross;UpdateHelp();if(next==Tool.Picker)note.Text="Pipette: Klick auf die Figur übernimmt die Farbe.";}
  void SetEffect(int k){effect=k;for(int i=0;i<effectButtons.Count;i++)Mark(effectButtons[i],i==k);UpdateHelp();}
  void SetShape(int k){shape=k;for(int i=0;i<shapeButtons.Count;i++)Mark(shapeButtons[i],i==k);}
  /* Nur diesen Bereich wählen (0 = ganze Figur). */
  public void SetPart(int k){picked.Clear();if(k>0)picked.Add(k);ShowSelection();}
  /* Klick auf einen Bereich: dazu oder weg. Eine Gruppe ersetzt ihre einzelnen Flächen, eine Fläche löst ihre Gruppe auf. */
  public void TogglePart(int k){
    if(k<=0){picked.Clear();ShowSelection();return;}
    if(picked.Contains(k))picked.Remove(k);
    else{picked.RemoveAll(p=>p!=k&&(FigureModel.PartMatches(k,p)||FigureModel.PartMatches(p,k)));picked.Add(k);}
    ShowSelection();
  }
  void ShowSelection(){
    foreach(var button in partButtons){int t=Convert.ToInt32(button.Tag);Mark(button,t==0?picked.Count==0:picked.Any(p=>p==t||FigureModel.PartMatches(p,t)));}
    SyncStyle();if(Is2D)needRender=true;
    partInfo.Text=picked.Count==0?"„Alles“: Pinsel und Effekte gelten für die ganze Figur (Augen separat). Klick auf Bereiche wählt sie aus, auch mehrere.":
      "Gewählt: "+string.Join(", ",picked.Select(p=>PartTitle(p)))+". Pinsel und Effekte wirken nur dort. Nochmal klicken nimmt einen Bereich weg.";}
  /* Gemeinsame Werte markieren; gemischte Oberflächen bekommen keine falsche Einzelauswahl. */
  void SyncStyle(){
    var selected=Enumerable.Range(1,FigureModel.PartNames.Length-1).Where(k=>FigureModel.IsSurface(k)&&Selected(k)).Select(k=>model.Style(k)).ToList();
    var st=selected.Count>0?selected[0]:new FigureModel.PartStyle();syncing=true;
    for(int i=0;i<finishButtons.Count;i++)Mark(finishButtons[i],selected.All(x=>x.Finish==i));for(int i=0;i<patternButtons.Count;i++)Mark(patternButtons[i],selected.All(x=>x.Pattern==i-1&&x.Atlas<0));
    patternScale.Value=Math.Max(1,Math.Min(8,st.Scale));glow.Value=Math.Max(0,Math.Min(10,st.Glow));syncing=false;ShowSliders();
  }
  void UpdateStyle(Action<FigureModel.PartStyle> change){
    FigureLook before=Snapshot();
    for(int k=1;k<FigureModel.PartNames.Length;k++){if(!FigureModel.IsSurface(k)||!Selected(k))continue;var st=model.Style(k);change(st);model.SetStyle(st);}
    Remember(before);Changed();SyncStyle();
  }
  void SetFinish(int k){UpdateStyle(x=>x.Finish=k);note.Text="Oberfläche „"+FigureModel.Finishes[k]+"“ für "+PartLabel()+": "+FigureModel.FinishHints[k]+(Is2D?" Glanz und Leuchten unter „3D-Modell“ prüfen.":"");}
  void SetPattern(int k){UpdateStyle(x=>{x.Pattern=k;x.Atlas=-1;});note.Text=k<0?"Muster entfernt ("+PartLabel()+").":"Muster „"+FigureModel.PatternNames[k]+"“ auf "+PartLabel()+" · Mustergröße und Farbe passen es an.";}
  public void ApplyPartEffect(int k){
    var fx=PartEffects[k];if(fx.Color.IsEmpty)UseColor();var c=fx.Color.IsEmpty?color:fx.Color;
    UpdateStyle(x=>{x.Tinted=true;x.Color=c;if(fx.KeepFinish)return;x.Finish=fx.Finish;x.Glow=fx.Glow;x.Pattern=fx.Pattern;x.Scale=fx.Scale;if(fx.Pattern>=0)x.Atlas=-1;});
    note.Text="Effekt „"+fx.Name+"“ auf "+PartLabel()+" · "+fx.Hint+" · Strg+Z macht es rückgängig.";
  }
  void ResetPart(){UpdateStyle(x=>{x.Tinted=false;x.Finish=0;x.Pattern=-1;x.Atlas=-1;x.Scale=4;x.Glow=5;});note.Text=PartLabel()+" zurückgesetzt (Pinselfarbe bleibt, dafür den Radierer nehmen).";}
  void FillPart(){FigureLook before=Snapshot();UseColor();int hits=0;foreach(int part in Selection)hits+=model.FillAll(color,eraser,part);if(hits==0){note.Text="Hier gibt es nichts zu bemalen.";return;}Remember(before);Changed();note.Text=eraser?PartLabel()+" radiert.":PartLabel()+" mit der Pinselfarbe übermalt · jetzt Details darüber.";}
  string PartLabel(){return picked.Count==0?"die ganze Figur":picked.Count==1?"„"+PartTitle(picked[0])+"“":picked.Count+" Bereiche";}
  void UpdateHelp(){
    string common="\nMausrad: Pinselgröße · E: Radierer · I: Pipette\nStrg+Z / Strg+Y · Strg+S: speichern";
    if(mode==Mode.Model)toolHelp.Text="Links malen, rechts ziehen zum Drehen. Wähle ein Teil, dann färbt der Pinsel nur dort, mit sauberer Kante. Unter „Effekte“ färbt ein Klick alle gewählten Bereiche um, Plattenkanten bleiben."+common;
    else if(mode==Mode.Sides)toolHelp.Text="Feste 2D-Ansicht mit gleichmäßigem Licht von vorn, in denselben Farben wie die Figur (Helligkeit, Kontrast, Sättigung und Leuchten wirken mit). Direkt bemalen; die Farbe haftet am Modell. Schatten, Glanz und Material unter „3D-Modell“ prüfen. Visier bleibt geschützt; Augen separat entwerfen."+common;
    else if(mode==Mode.Flat)toolHelp.Text="Die ausgebreitete Hülle mit gleichmäßigem Licht und denselben Farben wie die Figur: das gewählte Teil ist hell. Gut für Linien und Muster. Schatten, Glanz und Material unter „3D-Modell“ prüfen."+common;
    else toolHelp.Text=eraser?"Radierer: Klick auf einen Strich entfernt ihn ganz."+common:"Linien haften als 3D-Röhren an TecMon, z. B. Schnurrhaare oder Hörner. Effekt, Form, Stärke, Tempo und zweite Farbe gelten für neue Striche; Strg+Klick überträgt sie auf einen vorhandenen."+common;
  }
  static void PaintSwatch(Graphics g,Control host,Color c,bool empty){
    g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;g.Clear(TecMon.Background);
    using(var path=CutPath(new RectangleF(0,0,host.Width-1,host.Height-1),7)){
      if(empty){using(var hatch=new System.Drawing.Drawing2D.HatchBrush(System.Drawing.Drawing2D.HatchStyle.LargeCheckerBoard,Color.FromArgb(60,56,76),Color.FromArgb(30,28,40)))g.FillPath(hatch,path);}
      else using(var fill=new SolidBrush(c))g.FillPath(fill,path);
      using(var pen=new Pen(TecMon.Gold,1.5f))g.DrawPath(pen,path);
    }
  }
  void SetColor(Color c,bool fromOutside){color=Color.FromArgb(255,c.R,c.G,c.B);if(tool!=Tool.Brush)SetTool(Tool.Brush);if(fromOutside)picker.Value=color;hex.Text="#"+color.R.ToString("X2")+color.G.ToString("X2")+color.B.ToString("X2");swatch.Invalidate();Invalidate(true);}
  void ApplyHex(){string t=hex.Text.Trim().TrimStart('#');int v;if(t.Length==6&&int.TryParse(t,System.Globalization.NumberStyles.HexNumber,null,out v))SetColor(Color.FromArgb(v>>16&255,v>>8&255,v&255),true);else hex.Text="#"+color.R.ToString("X2")+color.G.ToString("X2")+color.B.ToString("X2");}
  void UseColor(){if(eraser)return;recent.RemoveAll(c=>c.ToArgb()==color.ToArgb());recent.Insert(0,color);if(recent.Count>8)recent.RemoveAt(8);for(int i=0;i<recentButtons.Count;i++){var b=recentButtons[i];b.Visible=i<recent.Count;if(i<recent.Count){b.BackColor=recent[i];b.FlatAppearance.MouseOverBackColor=recent[i];b.FlatAppearance.MouseDownBackColor=recent[i];}}}
  void ShowSliders(){brushLabel.Text=brush.Value+" px";opacityLabel.Text=opacity.Value*10+" %";scaleLabel.Text=patternScale.Value+" / 8";glowLabel.Text=glow.Value+" / 10";strengthLabel.Text=strength.Value+" / 10";speedLabel.Text=speed.Value+" / 10";}
  void Hint(){note.Text=tab==4?"Augen-Design herunterladen und auswählen · danach bearbeiten · erst Speichern ändert deine Figur.":dirty?"Entwurf geändert · Speichern übernimmt ihn für deine Figur.":tab==3?"Effekte für die ganze Figur · Original erhält Materialien je Teil · rechts ziehen zum Drehen.":tab==1&&mode==Mode.Images?"Bild pro Seite laden und ziehen · Vorschau ist lokal · Bilder übernehmen oder Speichern trägt sie auf.":tab==2?"Augen, Ruhemund oder Sprechmund wählen · malen oder PNG hochladen · rechts die Vorschau.":tab==0&&ModelSelection!=null&&!skinGallery?"Alle Basismodelle · passende Augen optional mitladen · eigene Gesichter bleiben erhalten.":tab==0?"TecMon Original · bisheriges Basismodell. Klick auf einen Skin übernimmt ihn als Entwurf · danach weiter bemalen oder speichern.":"Bereiche oben wählen (auch mehrere), dann malen oder unter „Effekte“ umfärben · erst Speichern übernimmt alles.";}
  void UpdateHistory(){undoButton.Enabled=undo.Count>0;redoButton.Enabled=redo.Count>0;Text=dirty?"TecMon · Malstudio *":"TecMon · Malstudio";}
  FigureLook Snapshot(){var l=FigureLook.From(model,face);l.FaceLayers=faceLayers==null?null:faceLayers.Clone();l.Name=designName.Text;return l;}
  void Restore(FigureLook look){look.ApplyTo(model);face=look.Face==null?new byte[face.Length]:(byte[])look.Face.Clone();faceLayers=look.FaceLayers==null?null:look.FaceLayers.Clone();FaceChanged(false);SyncStyle();SyncModelEffects();}
  void Changed(){imageRevision++;dirty=true;needRender=true;Hint();UpdateHistory();}
  /* Höchstens 30 Schritte merken; älteste fallen heraus. */
  void Remember(){Remember(Snapshot());}
  void Remember(FigureLook look){if(undo.Count>=30){var items=undo.ToArray().Take(29).Reverse().ToArray();undo.Clear();foreach(var item in items)undo.Push(item);}undo.Push(look);redo.Clear();UpdateHistory();}
  void Undo(){if(undo.Count==0)return;EndGesture();redo.Push(Snapshot());Restore(undo.Pop());Changed();}
  void Redo(){if(redo.Count==0)return;EndGesture();undo.Push(Snapshot());Restore(redo.Pop());Changed();}
  void BeginGesture(){gestureStart=Snapshot();changedInGesture=false;UseColor();model.BeginStroke();}
  void EndGesture(){
    if(imageDragging){imageDragging=false;view.Capture=false;}
    if(current!=null){var done=current;current=null;if(done.Points.Count>=6){model.SetStrokes(committed);if(model.AddStroke(done))changedInGesture=true;else note.Text="Zu viele 3D-Striche (höchstens "+FigureModel.MaxStrokes+").";}else model.SetStrokes(committed);needRender=true;}
    if(drawing){drawing=false;view.Capture=false;eyes.Capture=false;}
    if(gestureStart!=null){if(changedInGesture){Remember(gestureStart);Changed();}gestureStart=null;}
  }
  void EndRotate(){if(!rotating)return;rotating=false;view.Capture=false;view.Cursor=tool==Tool.Picker?Cursors.Hand:Cursors.Cross;}
  void ClearAll(){if(MessageBox.Show(this,(tab==2||tab==4)?"Alle eigenen Gesichtsebenen entfernen und Original zurückholen?":"Bemalung, vorbereitete Bilder, Teile, Muster und 3D-Striche entfernen? Bis zum Speichern bleibt die bisherige an deiner Figur.","TecMon",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;Remember();if(tab==2||tab==4){faceLayers=null;Array.Clear(face,0,face.Length);FaceChanged();}else{for(int side=0;side<6;side++)imagePlacements[side]=null;SyncImageTools();ProjectionChanged();model.SetPaint(new byte[256*256*4]);model.SetStrokes(null);model.SetStyles(null);model.Effects=new FigureEffects();SyncModelEffects();FaceChanged(false);SyncStyle();SyncModelEffects();}Changed();}
  void ApplyTemplate(string name){EndGesture();Remember();UseColor();EnsureFaceLayers();faceLayers.Eyes=FigureFaceLayers.Split(Template(name,eraser?Palette[1]:color)).Eyes;SelectFaceSlot(0);FaceChanged();note.Text="Vorlage „"+name+"“ · passe sie im Raster an.";}
  void FaceChanged(){FaceChanged(true);}
  void FaceChanged(bool mark){RefreshFaceModel();eyes.Invalidate();if(mark)Changed();else needRender=true;}
  /* ---------- Designs ---------- */
  void ApplyLook(FigureLook look,string message){
    Remember();EndGesture();var l=look.Clone();l.ApplyTo(model);face=l.Face==null?new byte[face.Length]:(byte[])l.Face.Clone();faceLayers=l.FaceLayers==null?null:l.FaceLayers.Clone();if(!string.IsNullOrEmpty(l.Name))designName.Text=l.Name;FaceChanged(false);SyncStyle();SyncModelEffects();Changed();note.Text=message;
  }
  void PreviewSkin(FigureLook look,string message){
    ApplyLook(look,message);turn.Value=FigureDesigns.PreviewYaw;tilt.Value=FigureDesigns.PreviewPitch;SetMode(Mode.Model);note.Text=message;
  }
  async void BuildGallery(){
    if(tab==4){BuildEyeGallery();return;}
    if(ModelSelection!=null&&PackRequest!=null&&!skinGallery){
      if(galleryBuilt||packsBusy)return;galleryBuilt=true;ClearGallery();
      try{await BuildModelGallery();}catch(Exception error){galleryBuilt=false;note.Text=error.Message;}
      return;
    }
    if(model.BaseModel!="tecmon-original"){
      if(galleryBuilt)return;galleryBuilt=true;ClearGallery();
      gallery.Controls.Add(new Label{Text="Dieses Modell bringt seine eigene Meshy-Textur mit.\nUnter Hülle bemalen kannst du Bilder auftragen oder direkt malen.\nAugen und Mund bleiben separat bearbeitbar.\n\nDie bisherigen UV-Skins findest du beim Basismodell TecMon Original.",Size=new Size(500,180),ForeColor=Muted,Font=new Font("Segoe UI",11),Margin=new Padding(20)});return;
    }
    if(PackRequest==null){BuildLegacyGallery();return;}
    if(galleryBuilt||packsBusy)return;galleryBuilt=true;Cursor=Cursors.WaitCursor;
    try{
      var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await PackRequest("/api/figure-packs",false,"{}"));if(IsDisposed||tab!=0)return;
      ClearGallery();if(ModelSelection!=null)AddModelGalleryLinks();
      foreach(var raw in (System.Collections.IList)data["items"]){
        var item=(Dictionary<string,object>)raw;string id=Convert.ToString(item["id"]),name=Convert.ToString(item["name"]),legacy=Convert.ToString(item["legacy"]);bool installed=Convert.ToBoolean(item["installed"]);int finish=Convert.ToInt32(item["finish"]);
        if(Array.IndexOf(FigureModel.AtlasIds,id)<15)throw new InvalidDataException("Unbekanntes Skin-Paket.");
        var card=new Panel{Size=new Size(236,258),Margin=new Padding(8),BackColor=Raised};CutCorners(card,12);
        var image=new PictureBox{SizeMode=PictureBoxSizeMode.Zoom,Location=new Point(6,6),Size=new Size(224,156),BackColor=Surface};using(var stream=new MemoryStream(Convert.FromBase64String(Convert.ToString(item["preview"]))))using(var bitmap=Image.FromStream(stream))image.Image=new Bitmap(bitmap);
        card.Controls.Add(image);card.Controls.Add(new Label{Text=name,Location=new Point(10,164),Size=new Size(220,24),ForeColor=TecMon.Gold,Font=new Font("Segoe UI",10.5f,FontStyle.Bold)});
        card.Controls.Add(new Label{Text=(installed?"Installiert · ":"Download · ")+(Convert.ToInt32(item["size"])/1024)+" KB",Location=new Point(10,190),Size=new Size(220,20),ForeColor=Muted,Font=new Font("Segoe UI",8.5f)});
        var choose=ToolButton(card,installed?"Auswählen":"Download",8,214,installed?126:220,()=>PackAction(id,name,legacy,finish,installed?"choose":"install"));choose.Height=40;
        Mark(choose,installed&&Snapshot().Styles.Any(s=>s.Atlas==Array.IndexOf(FigureModel.AtlasIds,id)));
        if(installed){var remove=ToolButton(card,"Entfernen",140,214,88,()=>PackAction(id,name,legacy,finish,"remove"));remove.Height=40;}
        gallery.Controls.Add(card);
      }
      note.Text=((System.Collections.IList)data["items"]).Count+" Skins für TecMon Original (bisheriges Basismodell) als einzelne Pakete · Vorschau ansehen, herunterladen und auswählen. Entfernen gibt den Speicher wieder frei. Erst Speichern ändert deine Figur.";
    }catch(Exception error){galleryBuilt=false;note.Text="Skin-Katalog nicht verfügbar: "+error.Message;}
    finally{Cursor=Cursors.Default;}
  }
  async Task BuildModelGallery(){
    var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await PackRequest("/api/figure-model",false,"{}"));
    if(IsDisposed||tab!=0){galleryBuilt=false;return;}
    AddModelGalleryLinks();
    foreach(Dictionary<string,object> item in (System.Collections.IList)data["items"]){
      string id=Convert.ToString(item["id"]),name=Convert.ToString(item["name"]);
      if(!System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-z0-9-]{1,40}$"))throw new InvalidDataException("Unbekanntes Basismodell.");
      var card=new Panel{Size=new Size(236,294),Margin=new Padding(8),BackColor=Raised};CutCorners(card,12);
      var picture=new PictureBox{Location=new Point(8,8),Size=new Size(220,154),BackColor=Surface,SizeMode=PictureBoxSizeMode.Zoom};
      using(var image=Image.FromFile(Path.Combine(TecMon.Root,"public","figure-models",id+".png")))picture.Image=new Bitmap(image);
      card.Controls.Add(picture);card.Controls.Add(new Label{Text=name,Location=new Point(10,166),Size=new Size(218,40),ForeColor=TecMon.Gold,Font=new Font("Segoe UI",10,FontStyle.Bold)});
      object faceId;bool matching=item.TryGetValue("facePack",out faceId)&&faceId!=null;
      var faceOption=new CheckBox{Text="Passende Augen mitladen",Checked=matching,Enabled=matching,Location=new Point(10,207),Size=new Size(218,32),ForeColor=Muted,Font=new Font("Segoe UI",9)};card.Controls.Add(faceOption);
      Action preview=()=>{string folder=faceOption.Checked&&matching?"figure-eyes":"figure-models",file=faceOption.Checked&&matching?Convert.ToString(faceId):id;Image image;using(var source=Image.FromFile(Path.Combine(TecMon.Root,"public",folder,file+".png")))image=new Bitmap(source);var previous=picture.Image;picture.Image=image;if(previous!=null)previous.Dispose();};
      faceOption.CheckedChanged+=(sender,eventArgs)=>preview();preview();
      var choose=ToolButton(card,id==model.BaseModel?"Aktives Modell öffnen":"Modell verwenden",8,246,220,async()=>{
        if(packsBusy)return;
        if(id==model.BaseModel&&!faceOption.Checked){SetTab(1);return;}
        var select=ModelSelection;bool withFace=faceOption.Checked&&faceOption.Enabled;Close();if(!IsDisposed)return;
        try{await select(id,withFace);}catch(Exception error){MessageBox.Show(error.Message,"TecMon gestalten");}
      });choose.AccessibleName="Basismodell "+id;
      gallery.Controls.Add(card);
    }
    note.Text="Alle Basismodelle · passende Augen optional mitladen; eigene Gesichter bleiben erhalten. Frühere Revisionen behalten ihre Bemalung.";
  }
  void AddModelGalleryLinks(){
    var links=new Panel{Size=new Size(Math.Max(720,gallery.ClientSize.Width-40),48),Margin=new Padding(8),BackColor=Raised};
    ToolButton(links,"Alle Augen && Münder",8,4,220,()=>SetTab(4));
    if(skinGallery)ToolButton(links,"Alle Basismodelle",240,4,220,()=>{skinGallery=false;galleryBuilt=false;SetTab(0);});
    else if(model.BaseModel=="tecmon-original")ToolButton(links,"Original-Skins",240,4,220,()=>{skinGallery=true;galleryBuilt=false;SetTab(0);});
    gallery.Controls.Add(links);
  }

  static FigureModel OriginalEyeModel(){
    var stream=FigureModelSource.OpenOriginal();
    using(stream)return FigureModel.Load(stream,RenderScale);
  }
  void ApplyOriginalEyes(){
    EndGesture();Remember();faceLayers=null;
    if(model.BaseModel=="tecmon-original")Array.Clear(face,0,face.Length);
    else using(var original=OriginalEyeModel())face=original.DefaultFacePixels();
    FaceChanged();SetTab(2);note.Text="TecMon-Originalaugen als Entwurf · Hülle bleibt erhalten · Speichern übernimmt sie.";
  }
  void AddOriginalEyeCard(){
    var card=new Panel{Size=new Size(236,258),Margin=new Padding(8),BackColor=Raised};CutCorners(card,12);
    using(var original=OriginalEyeModel()){
      original.SetFace("idle",0,0);
      var picture=new PictureBox{Location=new Point(8,8),Size=new Size(220,154),BackColor=Surface,SizeMode=PictureBoxSizeMode.Zoom,Image=original.Render(0,0)};card.Controls.Add(picture);
    }
    card.Controls.Add(new Label{Text="TecMon Original",Location=new Point(10,166),Size=new Size(218,24),ForeColor=TecMon.Gold,Font=new Font("Segoe UI",10.5f,FontStyle.Bold)});
    card.Controls.Add(new Label{Text="Originalaugen · bereits enthalten",Location=new Point(10,191),Size=new Size(218,20),ForeColor=Muted});
    var choose=ToolButton(card,"Auswählen",8,214,220,ApplyOriginalEyes);choose.AccessibleName="TecMon Originalaugen auswählen";gallery.Controls.Add(card);
  }
  void ClearGallery(){
    foreach(Control card in gallery.Controls){var picture=card.Controls.OfType<PictureBox>().FirstOrDefault();if(picture!=null&&picture.Image!=null)picture.Image.Dispose();}
    var cards=gallery.Controls.Cast<Control>().ToArray();gallery.Controls.Clear();foreach(var card in cards)card.Dispose();
  }
  async void BuildEyeGallery(){
    if(galleryBuilt||packsBusy)return;
    if(PackRequest==null){note.Text="Augen-Downloads sind im gestarteten Companion verfügbar.";return;}
    galleryBuilt=true;
    try{
      var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await PackRequest("/api/figure-eyes",false,"{}"));if(IsDisposed||tab!=4)return;
      ClearGallery();AddOriginalEyeCard();
      foreach(Dictionary<string,object> item in (System.Collections.IList)data["items"]){
        string id=Convert.ToString(item["id"]),name=Convert.ToString(item["name"]);bool installed=Convert.ToBoolean(item["installed"]);
        var card=new Panel{Size=new Size(236,258),Margin=new Padding(8),BackColor=Raised};CutCorners(card,12);
        var picture=new PictureBox{Location=new Point(8,8),Size=new Size(220,154),BackColor=Surface,SizeMode=PictureBoxSizeMode.Zoom};
        using(var stream=new MemoryStream(Convert.FromBase64String(Convert.ToString(item["preview"]))))using(var image=Image.FromStream(stream))picture.Image=new Bitmap(image);
        card.Controls.Add(picture);card.Controls.Add(new Label{Text=name,Location=new Point(10,166),Size=new Size(218,24),ForeColor=TecMon.Gold,Font=new Font("Segoe UI",10.5f,FontStyle.Bold)});
        card.Controls.Add(new Label{Text=installed?"Installiert · separat bearbeitbar":"Download · "+Convert.ToInt32(item["size"])/1024+" KB",Location=new Point(10,191),Size=new Size(218,20),ForeColor=Muted});
        ToolButton(card,installed?"Auswählen":"Download",8,214,installed?126:220,()=>EyeAction(id,name,installed?"choose":"install"));
        if(installed)ToolButton(card,"Entfernen",140,214,88,()=>EyeAction(id,name,"remove"));
        gallery.Controls.Add(card);
      }
      note.Text="Augen oder Gesicht herunterladen und auswählen · Gesichtspakete enthalten Ruhe- und Sprechmund · erst Speichern ändert deine Figur.";
    }catch(Exception error){galleryBuilt=false;if(!IsDisposed)note.Text="Augen-Katalog nicht verfügbar: "+error.Message;}
  }
  async void EyeAction(string id,string name,string action){
    if(packsBusy)return;packsBusy=true;gallery.Enabled=false;
    try{
      if(action=="choose"){
        var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await PackRequest("/api/figure-eyes/face?id="+Uri.EscapeDataString(id),false,"{}"));if(IsDisposed)return;
        byte[] pixels=Convert.FromBase64String(Convert.ToString(data["face"]));if(pixels.Length!=face.Length)throw new Exception("Ungültige Augen-Datei.");
        var layers=data.ContainsKey("faceLayers")?FigureFaceLayers.Parse(data["faceLayers"]):null;
        if(layers!=null&&!pixels.SequenceEqual(layers.Idle()))throw new InvalidDataException("Gesicht passt nicht zu seinen Ebenen.");
        EndGesture();Remember();face=pixels;faceLayers=layers;FaceChanged();SetTab(2);note.Text=name+" als Entwurf übernommen · Hülle und Effekte bleiben erhalten.";
      }else{
        await PackRequest("/api/figure-eyes/"+action,true,TecMon.Json.Serialize(new Dictionary<string,object>{{"id",id}}));
        if(IsDisposed)return;note.Text=action=="remove"?"Download entfernt · bereits gemalte Augen bleiben erhalten.":"Augen-Design geladen · jetzt Auswählen.";
      }
      galleryBuilt=false;
    }catch(Exception error){if(!IsDisposed)note.Text=error.Message;}
    finally{packsBusy=false;if(!IsDisposed){gallery.Enabled=true;if((tab==0||tab==4)&&!galleryBuilt)BuildGallery();}}
  }
  async void PackAction(string id,string name,string legacy,int finish,string action){
    if(packsBusy)return;packsBusy=true;gallery.Enabled=false;note.Text=action=="remove"?"Skin-Paket entfernen …":action=="install"?"Skin-Paket herunterladen und prüfen …":"Skin laden …";
    try{
      if(action=="remove"){
        await PackRequest("/api/figure-packs/remove",true,TecMon.Json.Serialize(new Dictionary<string,object>{{"id",id}}));if(IsDisposed)return;
        int index=Array.IndexOf(FigureModel.AtlasIds,id);FigureSkinPackages.Set(id,null);model.SetPackAtlas(id,null);
        var look=Snapshot();foreach(var style in look.Styles)if(style.Atlas==index)style.Atlas=-1;
        ApplyLook(look,"Paket „"+name+"“ entfernt. Eigene Bemalung und andere Materialien bleiben erhalten.");
      }else{
        if(action=="install")await PackRequest("/api/figure-packs/install",true,TecMon.Json.Serialize(new Dictionary<string,object>{{"id",id}}));
        var data=TecMon.Json.Deserialize<Dictionary<string,object>>(await PackRequest("/api/figure-packs/atlas?id="+id,false,"{}"));if(IsDisposed)return;
        var bytes=Convert.FromBase64String(Convert.ToString(data["image"]));FigureSkinPackages.Set(id,bytes);model.SetPackAtlas(id,bytes);
        if(action=="choose")PreviewSkin(FigureDesigns.PackLook(model,id,name,legacy,finish),"Skin „"+name+"“ als Entwurf gewählt · 3D zeigt Material und Helligkeit · Speichern übernimmt ihn.");
        else note.Text="„"+name+"“ heruntergeladen. Mit Auswählen als Entwurf öffnen.";
      }
      galleryBuilt=false;
    }catch(Exception error){note.Text="Skin-Paket: "+error.Message;}
    finally{packsBusy=false;if(!IsDisposed){gallery.Enabled=true;if(!galleryBuilt)BuildGallery();}}
  }
  void BuildLegacyGallery(){
    if(galleryBuilt)return;galleryBuilt=true;Cursor=Cursors.WaitCursor;
    try{
      using(var stream=FigureModelSource.Open())using(var thumb=FigureModel.Load(stream,2)){
        foreach(var design in FigureDesigns.All){
          var look=design.Build(thumb);look.ApplyTo(thumb);thumb.SetFace("",0,0);thumb.SetFace("idle",0,0);thumb.Time=0.4;
          var card=new Panel{Size=new Size(212,196),Margin=new Padding(8),BackColor=Raised,Cursor=Cursors.Hand};CutCorners(card,12);
          var image=new PictureBox{Image=thumb.Render(FigureDesigns.PreviewYaw,FigureDesigns.PreviewPitch),SizeMode=PictureBoxSizeMode.Zoom,Location=new Point(6,6),Size=new Size(200,130),BackColor=Surface,Cursor=Cursors.Hand};
          var title=new Label{Text=design.Name,Location=new Point(10,140),Size=new Size(196,22),ForeColor=TecMon.Gold,Font=new Font("Segoe UI",10.5f,FontStyle.Bold),Cursor=Cursors.Hand};
          var hint=new Label{Text=design.Hint,Location=new Point(10,162),Size=new Size(196,30),ForeColor=Muted,Font=new Font("Segoe UI",8.5f),Cursor=Cursors.Hand};
          var chosen=design;EventHandler pick=(s,e)=>PreviewSkin(chosen.Build(model),"Design „"+chosen.Name+"“ als Entwurf · 3D zeigt Material und Helligkeit · Speichern übernimmt es.");
          card.Click+=pick;image.Click+=pick;title.Click+=pick;hint.Click+=pick;
          card.Controls.Add(image);card.Controls.Add(title);card.Controls.Add(hint);gallery.Controls.Add(card);
        }
      }
    }catch(Exception error){note.Text="Designs nicht verfügbar: "+error.Message;}
    finally{Cursor=Cursors.Default;}
  }
  void ExportDesign(){
    EndGesture();if(ImagesPending&&!ApplyImages())return;var look=Snapshot();look.Name=FigureLook.CleanName(designName.Text);if(look.Name.Length==0)look.Name="Mein TecMon";
    string fileName=new string(look.Name.Select(ch=>Path.GetInvalidFileNameChars().Contains(ch)?'-':ch).ToArray());
    using(var dialog=new SaveFileDialog{Title="Design speichern",Filter="TecMon-Design (*"+FigureLook.DesignExtension+")|*"+FigureLook.DesignExtension,FileName=fileName+FigureLook.DesignExtension,OverwritePrompt=true}){
      if(dialog.ShowDialog(this)!=DialogResult.OK)return;
      try{look.WriteDesign(dialog.FileName);note.Text="Design gespeichert: "+Path.GetFileName(dialog.FileName)+" · zum Teilen einfach weitergeben.";}catch(Exception error){note.Text="Speichern fehlgeschlagen: "+error.Message;}
    }
  }
  void ImportDesign(){
    using(var dialog=new OpenFileDialog{Title="Design laden",Filter="TecMon-Design (*"+FigureLook.DesignExtension+")|*"+FigureLook.DesignExtension+"|Alle Dateien|*.*",CheckFileExists=true}){
      if(dialog.ShowDialog(this)!=DialogResult.OK)return;
      try{var look=FigureLook.ReadDesign(dialog.FileName);ApplyLook(look,"Design „"+look.Name+"“ geladen · Speichern übernimmt es für deine Figur.");}catch(Exception error){note.Text="Laden fehlgeschlagen: "+error.Message;}
    }
  }
  async void SaveNow(){
    if(saving)return;EndGesture();if(ImagesPending&&!ApplyImages())return;saving=true;saveButton.Enabled=false;note.Text="Speichern …";
    try{await save(Snapshot().ToJson());dirty=false;UpdateHistory();note.Text="Gespeichert. Bemalung, Teile, Gesichtsebenen und 3D-Striche bleiben an deiner Figur, auch nach Neustart und Update.";}
    catch(Exception error){note.Text="Speichern fehlgeschlagen: "+error.Message;}
    finally{saving=false;saveButton.Enabled=true;}
  }
  void Shortcut(KeyEventArgs e){
    if(hex.Focused||designName.Focused)return;
    if(e.Control&&e.KeyCode==Keys.Z&&!e.Shift){Undo();e.Handled=true;}
    else if(e.Control&&(e.KeyCode==Keys.Y||(e.KeyCode==Keys.Z&&e.Shift))){Redo();e.Handled=true;}
    else if(e.Control&&e.KeyCode==Keys.S){SaveNow();e.Handled=true;}
    else if(!e.Control&&e.KeyCode==Keys.E){SetTool(eraser?Tool.Brush:Tool.Eraser);e.Handled=true;}
    else if(!e.Control&&e.KeyCode==Keys.I){SetTool(tool==Tool.Picker?Tool.Brush:Tool.Picker);e.Handled=true;}
    else if(!e.Control&&(e.KeyCode==Keys.OemOpenBrackets||e.KeyCode==Keys.OemMinus||e.KeyCode==Keys.Subtract)){brush.Value=Math.Max(brush.Minimum,brush.Value-1);e.Handled=true;}
    else if(!e.Control&&(e.KeyCode==Keys.OemCloseBrackets||e.KeyCode==Keys.Oemplus||e.KeyCode==Keys.Add)){brush.Value=Math.Min(brush.Maximum,brush.Value+1);e.Handled=true;}
    if(e.Handled)e.SuppressKeyPress=true;
  }
  /* ---------- Malen ---------- */
  RectangleF ImageRect(int w,int h){float s=Math.Min(view.Width/(float)w,view.Height/(float)h);return new RectangleF((view.Width-w*s)/2,(view.Height-h*s)/2,w*s,h*s);}
  RectangleF ImageRect(){return Is2D?ImageRect(FlatSize,FlatSize):ImageRect(model.OutW,model.OutH);}
  PointF ModelPoint(Point at){var r=ImageRect(model.OutW,model.OutH);return new PointF((at.X-r.X)*model.OutW/r.Width,(at.Y-r.Y)*model.OutH/r.Height);}
  PointF FlatPoint(Point at){var r=ImageRect(FlatSize,FlatSize);return new PointF((at.X-r.X)*FigureModel.PaintSize/r.Width,(at.Y-r.Y)*FigureModel.PaintSize/r.Height);}
  PointF PaintPoint(Point at){if(mode!=Mode.Sides)return mode==Mode.Flat?FlatPoint(at):ModelPoint(at);var r=ImageRect(FlatSize,FlatSize);return new PointF((at.X-r.X)*FlatSize/r.Width,(at.Y-r.Y)*FlatSize/r.Height);}
  float BrushRadius(){return mode==Mode.Flat?brush.Value*0.45f+0.5f:mode==Mode.Sides?brush.Value*FlatSize/(float)model.OutW/2+0.5f:brush.Value*RenderScale/2f+0.5f;}
  float CursorRadius(){var r=ImageRect();return mode==Mode.Flat?BrushRadius()*r.Width/FigureModel.PaintSize:mode==Mode.Sides?BrushRadius()*r.Width/FlatSize:mode==Mode.Strokes?Math.Max(3,brush.Value*1.2f*r.Width/model.OutW):BrushRadius()*r.Width/model.OutW;}
  void PaintCursor(Graphics g){
    if(hoverAt.X<0||rotating||tab!=1||mode==Mode.Images)return;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    if(tool!=Tool.Picker){float radius=CursorRadius();
      using(var dark=new Pen(Color.FromArgb(160,0,0,0),3))g.DrawEllipse(dark,hoverAt.X-radius,hoverAt.Y-radius,radius*2,radius*2);
      using(var pen=new Pen(eraser?Color.White:color,1.5f))g.DrawEllipse(pen,hoverAt.X-radius,hoverAt.Y-radius,radius*2,radius*2);}
    /* Teil unter dem Mauszeiger, damit man sieht, wo der Pinsel greift. */
    if(mode==Mode.Model&&hoverPart>0){string text=PartTitle(hoverPart)+(!Selected(hoverPart)?" (gesperrt)":"");
      using(var font=new Font("Segoe UI",9,FontStyle.Bold)){var size=g.MeasureString(text,font);var r=new RectangleF(hoverAt.X+14,hoverAt.Y+12,size.Width+10,size.Height+4);
        using(var bg=new SolidBrush(Color.FromArgb(200,14,10,24)))g.FillRectangle(bg,r);using(var fg=new SolidBrush(!Selected(hoverPart)?Muted:TecMon.Gold))g.DrawString(text,font,fg,r.X+5,r.Y+2);}}
  }
  void ViewChanged(){EndGesture();needRender=true;}
  /* Striche brauchen den Tiefenpuffer der aktuellen Ansicht: nach Drehen erst neu rendern. */
  void EnsureFresh(){if(renderedYaw!=turn.Value||renderedPitch!=tilt.Value||renderedMode!=mode||(mode==Mode.Sides&&renderedSide!=sideIndex))DrawModel();}
  void PickColor(Point at){
    var image=view.Image as Bitmap;if(image==null)return;var r=ImageRect(image.Width,image.Height);int x=(int)((at.X-r.X)*image.Width/r.Width),y=(int)((at.Y-r.Y)*image.Height/r.Height);
    if(x<0||y<0||x>=image.Width||y>=image.Height){note.Text="Pipette: bitte auf die Figur klicken.";return;}
    var c=image.GetPixel(x,y);if(c.A<40){note.Text="Pipette: bitte auf die Figur klicken.";return;}
    /* Vormultipliertes Alpha am Rand zurückrechnen. */
    var picked=c.A<255?Color.FromArgb(Math.Min(255,c.R*255/c.A),Math.Min(255,c.G*255/c.A),Math.Min(255,c.B*255/c.A)):Color.FromArgb(c.R,c.G,c.B);
    SetColor(picked,true);note.Text="Farbe übernommen: "+hex.Text;
  }
  void ViewDown(MouseEventArgs e){
    if(mode==Mode.Images){if(e.Button==MouseButtons.Left&&imagePlacements[sideIndex]!=null){imageDragging=true;imageDragStart=e.Location;imageDragX=imagePlacements[sideIndex].X;imageDragY=imagePlacements[sideIndex].Y;view.Capture=true;}return;}
    if(e.Button==MouseButtons.Right&&!Is2D){rotating=true;rotateFrom=e.Location;rotateYaw=turn.Value;rotatePitch=tilt.Value;view.Capture=true;view.Cursor=Cursors.SizeAll;return;}
    if(e.Button!=MouseButtons.Left||tab==3)return;
    if(tool==Tool.Picker){PickColor(e.Location);return;}
    EnsureFresh();BeginGesture();view.Capture=true;
    if(mode==Mode.Strokes){
      var at=ModelPoint(e.Location);
      if(!eraser&&(Control.ModifierKeys&Keys.Control)!=0){int k=model.StrokeAt(at.X,at.Y,8*RenderScale);if(k>=0){var list=model.Strokes;Configure(list[k],false);model.SetStrokes(list);changedInGesture=true;needRender=true;note.Text="Effekt „"+FigureModel.StrokeEffects[effect]+"“ und Einstellungen übertragen.";}else note.Text="Hier liegt kein 3D-Strich.";EndGesture();return;}
      if(eraser){int k=model.StrokeAt(at.X,at.Y,8*RenderScale);if(k>=0){model.RemoveStroke(k);changedInGesture=true;needRender=true;}else note.Text="Hier liegt kein 3D-Strich.";EndGesture();return;}
      float d=model.SurfaceDepth(at.X,at.Y);if(float.IsNaN(d))d=float.IsNaN(strokeDepth)||strokeDepth<=0?5.25f:strokeDepth;strokeDepth=d-0.02f;
      committed=model.Strokes;current=new FigureModel.Stroke3D{Color=color,Width=Math.Max(1,Math.Min(12,brush.Value))};Configure(current,true);current.Points.AddRange(model.Unproject(at.X,at.Y,strokeDepth));previous=at;drawing=true;return;
    }
    drawing=true;previous=PaintPoint(e.Location);Stroke(previous,previous);
  }
  /* Effekt, Form, Stärke, Tempo und zweite Farbe aus den Reglern; Farbe/Breite nur bei neuen Strichen. */
  void Configure(FigureModel.Stroke3D s,bool fresh){s.Effect=effect;s.Shape=shape;s.Strength=strength.Value;s.Speed=speed.Value;s.HasColor2=!color2.IsEmpty;s.Color2=color2.IsEmpty?Color.Empty:color2;if(fresh)s.Color=color;}
  void ViewMove(MouseEventArgs e){
    if(imageDragging){var rect=ImageRect(FlatSize,FlatSize);imageSliders["x"].Value=Math.Max(-100,Math.Min(100,imageDragX+(int)((e.X-imageDragStart.X)*100/rect.Width)));imageSliders["y"].Value=Math.Max(-100,Math.Min(100,imageDragY+(int)((e.Y-imageDragStart.Y)*100/rect.Height)));return;}
    hoverAt=e.Location;
    if(mode==Mode.Model&&!drawing&&!rotating){var at=ModelPoint(e.Location);hoverPart=model.PartAt(at.X,at.Y);}else hoverPart=0;
    if(rotating){if((Control.MouseButtons&MouseButtons.Right)==0){EndRotate();return;}int yawNext=rotateYaw+(e.X-rotateFrom.X)/2,pitchNext=rotatePitch+(e.Y-rotateFrom.Y)/3;while(yawNext>180)yawNext-=360;while(yawNext<-180)yawNext+=360;turn.Value=yawNext;tilt.Value=Math.Max(tilt.Minimum,Math.Min(tilt.Maximum,pitchNext));return;}
    if(drawing){
      if((Control.MouseButtons&MouseButtons.Left)==0){EndGesture();return;}
      if(current!=null){var at=ModelPoint(e.Location);float dx=at.X-previous.X,dy=at.Y-previous.Y;if(dx*dx+dy*dy<4*RenderScale*RenderScale||current.Points.Count>=FigureModel.MaxStrokePoints*3){view.Invalidate();return;}
        current.Points.AddRange(model.Unproject(at.X,at.Y,strokeDepth));previous=at;var live=committed.Select(x=>x.Clone()).ToList();live.Add(current);model.SetStrokes(live);needRender=true;}
      else{var at=PaintPoint(e.Location);Stroke(previous,at);previous=at;}
    }
    view.Invalidate();
  }
  void Stroke(PointF a,PointF b){
    float dx=b.X-a.X,dy=b.Y-a.Y,radius=BrushRadius(),alpha=opacity.Value/10f;int steps=Math.Max(1,(int)Math.Ceiling(Math.Sqrt(dx*dx+dy*dy)/Math.Max(0.5f,radius/2)));int hits=0;
    /* Bei mehreren Bereichen je Bereich einmal: bereits getroffene Texel zählen nicht doppelt (touched). */
    foreach(int part in Selection)for(int i=0;i<=steps;i++)hits+=mode==Mode.Flat?model.PaintFlat(a.X+dx*i/steps,a.Y+dy*i/steps,radius,color,eraser,part,alpha):mode==Mode.Sides?model.PaintSide(sideIndex,FlatSize,a.X+dx*i/steps,a.Y+dy*i/steps,radius,color,eraser,part,alpha):model.PaintAt(a.X+dx*i/steps,a.Y+dy*i/steps,radius,color,eraser,part,alpha);
    if(hits>0){changedInGesture=true;dirty=true;needRender=true;Hint();UpdateHistory();}else if(!changedInGesture)note.Text=picked.Count==0?"Hier ist nichts bemalbar (das Gesicht bleibt frei, dafür gibt es „Augen entwerfen“).":"Hier liegt nicht "+PartLabel()+" · andere Bereiche wählen oder „Alles“.";
  }
  /* ---------- Augen ---------- */
  /* LED-Raster der Augen; Zellen im Seitenverhältnis wie auf der Figur, damit Gemaltes passt. */
  RectangleF EyeRect(){float aspect=Math.Max(0.6f,Math.Min(1.8f,model.FaceAspect));float cell=Math.Min((eyes.Width-24)/(FigureModel.FaceW*aspect),(eyes.Height-24)/(float)FigureModel.FaceH);float w=cell*aspect*FigureModel.FaceW,h=cell*FigureModel.FaceH;return new RectangleF((eyes.Width-w)/2,(eyes.Height-h)/2,w,h);}
  void PaintEyes(Graphics g){
    var shown=faceLayers==null?face:faceSlot==2?faceLayers.Speaking():faceLayers.Idle();
    var r=EyeRect();float cw=r.Width/FigureModel.FaceW,ch=r.Height/FigureModel.FaceH;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
    using(var path=CutPath(new RectangleF(r.X-10,r.Y-10,r.Width+20,r.Height+20),14))using(var fill=new SolidBrush(Color.FromArgb(10,8,16)))using(var pen=new Pen(TecMon.Violet,1.5f)){g.FillPath(fill,path);g.DrawPath(pen,path);}
    using(var off=new SolidBrush(Color.FromArgb(24,20,36)))
    for(int y=0;y<FigureModel.FaceH;y++)for(int x=0;x<FigureModel.FaceW;x++){
      int o=(y*FigureModel.FaceW+x)*4;var cellRect=new RectangleF(r.X+x*cw+1,r.Y+y*ch+1,cw-2,ch-2);
      if(shown[o+3]==0){g.FillRectangle(off,cellRect);continue;}
      var c=Color.FromArgb(shown[o+3],shown[o],shown[o+1],shown[o+2]);using(var halo=new SolidBrush(Color.FromArgb(60*shown[o+3]/255,c)))g.FillRectangle(halo,cellRect.X-1.5f,cellRect.Y-1.5f,cellRect.Width+3,cellRect.Height+3);using(var on=new SolidBrush(c))g.FillRectangle(on,cellRect);
    }
    using(var axis=new Pen(Color.FromArgb(mirror.Checked?90:0,TecMon.Gold),1){DashStyle=System.Drawing.Drawing2D.DashStyle.Dash})g.DrawLine(axis,r.X+r.Width/2,r.Y-6,r.X+r.Width/2,r.Bottom+6);
  }
  void EyePixel(Point p){
    var r=EyeRect();int x=(int)((p.X-r.X)/(r.Width/FigureModel.FaceW)),y=(int)((p.Y-r.Y)/(r.Height/FigureModel.FaceH));if(x<0||y<0||x>=FigureModel.FaceW||y>=FigureModel.FaceH)return;
    if(tool==Tool.Picker){var shown=faceLayers==null?face:faceSlot==2?faceLayers.Speaking():faceLayers.Idle();int o=(y*48+x)*4;if(shown[o+3]>0)SetColor(Color.FromArgb(shown[o],shown[o+1],shown[o+2]),true);return;}
    EnsureFaceLayers();if(faceSlot==2&&faceLayers.Talk==null)faceLayers.Talk=(byte[])faceLayers.Mouth.Clone();var pixels=faceLayers.Layer(faceSlot);
    int size=Math.Max(1,(brush.Value+2)/4),from=-(size-1)/2;bool changed=false;
    for(int j=from;j<from+size;j++)for(int i=from;i<from+size;i++)foreach(int xx in mirror.Checked?new[]{x+i,FigureModel.FaceW-1-(x+i)}:new[]{x+i}){
      int yy=y+j;if(xx<0||yy<0||xx>=FigureModel.FaceW||yy>=FigureModel.FaceH)continue;int o=(yy*FigureModel.FaceW+xx)*4;
      byte a=(byte)(eraser?0:255),rr=eraser?(byte)0:color.R,gg=eraser?(byte)0:color.G,bb=eraser?(byte)0:color.B;
      if(pixels[o]==rr&&pixels[o+1]==gg&&pixels[o+2]==bb&&pixels[o+3]==a)continue;pixels[o]=rr;pixels[o+1]=gg;pixels[o+2]=bb;pixels[o+3]=a;changed=true;}
    if(changed){changedInGesture=true;RefreshFaceModel();dirty=true;needRender=true;eyes.Invalidate();Hint();UpdateHistory();}
  }
  public void DrawModel(){
    needRender=false;model.Time=animatePreview?clock.Elapsed.TotalSeconds-previewOffset:pausedTime;renderedYaw=turn.Value;renderedPitch=tilt.Value;renderedMode=mode;renderedSide=sideIndex;
    if(tab==0||tab==4)return;
    if(tab==2){var front=model.Render(0,0);var oldPreview=eyePreview.Image;eyePreview.Image=front;if(oldPreview!=null)oldPreview.Dispose();return;}
    Bitmap image=mode==Mode.Flat?model.Flat(FlatSize,Selection):mode==Mode.Images?ImageProjectionPreview(false):mode==Mode.Sides?model.SideImage(sideIndex,FlatSize,Selection):mode==Mode.Model&&ImagesPending?ImageProjectionPreview(true):model.Render(turn.Value,tilt.Value);var old=view.Image;view.Image=image;if(old!=null)old.Dispose();
  }
  protected override void Dispose(bool disposing){if(disposing){renderTimer.Stop();renderTimer.Dispose();tips.Dispose();modelFinish.Dispose();foreach(var b in finishButtons.Concat(modelFinishButtons))if(b.BackgroundImage!=null)b.BackgroundImage.Dispose();if(brand.Image!=null)brand.Image.Dispose();if(view.Image!=null)view.Image.Dispose();if(eyePreview.Image!=null)eyePreview.Image.Dispose();foreach(var b in patternButtons)if(b.BackgroundImage!=null)b.BackgroundImage.Dispose();model.Dispose();}base.Dispose(disposing);}
}

/* Local image decals: screenshots/artwork become paint through the current model's visible side map.
   Source files/paths never leave this process or enter saved designs. */
static class FigureImageProjection {
  public sealed class ImageData {
    public readonly int Width,Height;public readonly int[] Pixels;
    public ImageData(Bitmap source){
      if(source.Width<1||source.Height<1||source.Width>4096||source.Height>4096)throw new InvalidDataException("Bild höchstens 4096 × 4096 Pixel.");
      double scale=Math.Min(1,2048.0/Math.Max(source.Width,source.Height));Width=Math.Max(1,(int)Math.Round(source.Width*scale));Height=Math.Max(1,(int)Math.Round(source.Height*scale));
      using(var bitmap=new Bitmap(Width,Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
        using(var g=Graphics.FromImage(bitmap)){g.CompositingMode=System.Drawing.Drawing2D.CompositingMode.SourceCopy;g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;g.DrawImage(source,new Rectangle(0,0,Width,Height));}
        var bits=bitmap.LockBits(new Rectangle(0,0,Width,Height),System.Drawing.Imaging.ImageLockMode.ReadOnly,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
        try{Pixels=new int[Width*Height];for(int y=0;y<Height;y++)System.Runtime.InteropServices.Marshal.Copy(IntPtr.Add(bits.Scan0,y*bits.Stride),Pixels,y*Width,Width);}finally{bitmap.UnlockBits(bits);}
      }
    }
    public static ImageData Read(string file){
      var info=new FileInfo(file);if(!info.Exists||info.Length<1||info.Length>32*1024*1024)throw new InvalidDataException("Bild fehlt oder ist größer als 32 MB.");
      using(var stream=File.OpenRead(file))using(var decoded=Image.FromStream(stream,true,true)){
        if(decoded.RawFormat.Guid!=System.Drawing.Imaging.ImageFormat.Png.Guid&&decoded.RawFormat.Guid!=System.Drawing.Imaging.ImageFormat.Jpeg.Guid)throw new InvalidDataException("Bitte ein PNG- oder JPEG-Bild wählen.");
        if(decoded.Width>4096||decoded.Height>4096)throw new InvalidDataException("Bild höchstens 4096 × 4096 Pixel.");
        using(var bitmap=new Bitmap(decoded))return new ImageData(bitmap);
      }
    }
  }
  public sealed class Placement {public ImageData Image;public string Name="";public int Scale=100,X,Y,Angle,Opacity=100;public bool Mirror;}
  public static int Apply(FigureModel model,int side,int size,Placement placement,int[] parts){
    if(side<0||side>5)throw new ArgumentOutOfRangeException("side");var images=new Placement[6];images[side]=placement;return ApplyBatch(model,size,images,parts);
  }
  public static int ApplyBatch(FigureModel model,int size,Placement[] placements,int[] parts){
    if(size<64||size>1024||placements==null||placements.Length!=6)throw new ArgumentOutOfRangeException("placements");
    int count=FigureModel.PaintSize*FigureModel.PaintSize;var best=new float[count];var colors=new Color[count];var alpha=new float[count];var region=new int[count];
    var uv=model.GetPaintView(-1,FigureModel.PaintSize);
    int[,] right={{1,0,0},{0,0,1},{-1,0,0},{0,0,-1},{1,0,0},{1,0,0}};
    int[,] up={{0,1,0},{0,1,0},{0,1,0},{0,1,0},{0,0,-1},{0,0,1}};
    int[,] forward={{0,0,-1},{1,0,0},{0,0,1},{-1,0,0},{0,-1,0},{0,1,0}};
    // Inverse bake: every destination texel is projected into the source view, then checked against its depth map.
    // The strongest facing direction owns overlaps; a grazing side cannot overwrite a front-facing texel.
    for(int side=0;side<6;side++){
      var placement=placements[side];if(placement==null||placement.Image==null||placement.Opacity<=0)continue;var image=placement.Image;var view=model.GetPaintView(side,size);
      double aspect=image.Width/(double)image.Height,width=size*Math.Max(10,Math.Min(300,placement.Scale))/100.0*Math.Min(1,aspect),height=width/aspect;
      double cx=size*(0.5+Math.Max(-100,Math.Min(100,placement.X))/100.0),cy=size*(0.5+Math.Max(-100,Math.Min(100,placement.Y))/100.0);
      double radians=placement.Angle*Math.PI/180,cos=Math.Cos(radians),sin=Math.Sin(radians);float opacity=Math.Max(0,Math.Min(100,placement.Opacity))/100f;
      for(int q=0;q<count;q++){
        int k=uv.Fine[q],o=q*3;if(uv.Triangle[q]<0||!FigureModel.PartMatches(parts,k))continue;
        float x=0,y=0,z=0,facing=0;for(int axis=0;axis<3;axis++){x+=uv.World[o+axis]*right[side,axis];y+=uv.World[o+axis]*up[side,axis];z+=uv.World[o+axis]*forward[side,axis];facing+=uv.Normal[o+axis]*forward[side,axis];}
        facing=Math.Abs(facing);if(facing<0.03f||facing<=best[q])continue;
        float sx=size/2f+(x-view.CenterX)*view.Scale,sy=size/2f-(y-view.CenterY)*view.Scale;
        int ix=(int)Math.Floor(sx),iy=(int)Math.Floor(sy);if(ix<0||iy<0||ix>=size||iy>=size)continue;int screen=iy*size+ix;
        if(view.Triangle[screen]<0||Math.Abs(z-view.Depth[screen])>1.5f/view.Scale)continue;
        double dx=sx-cx,dy=sy-cy,u=(dx*cos+dy*sin)/width+0.5,v=(-dx*sin+dy*cos)/height+0.5;
        if(u<0||v<0||u>=1||v>=1)continue;if(placement.Mirror)u=1-u;
        int pixel=image.Pixels[Math.Min(image.Height-1,(int)(v*image.Height))*image.Width+Math.Min(image.Width-1,(int)(u*image.Width))];int a=(int)((uint)pixel>>24);if(a==0)continue;
        best[q]=facing;region[q]=parts!=null&&parts.Length==1?parts[0]:k;colors[q]=Color.FromArgb((pixel>>16)&255,(pixel>>8)&255,pixel&255);alpha[q]=opacity*a/255f;
      }
      // Tiny UV islands can miss a texel centre. Fill only those holes from an actually visible surface sample.
      for(int y=0;y<size;y++)for(int x=0;x<size;x++){
        int screen=y*size+x,k=view.Fine[screen];if(!FigureModel.PartMatches(parts,k))continue;
        int q=Math.Max(0,Math.Min(255,(int)(view.V[screen]*256)))*256+Math.Max(0,Math.Min(255,(int)(view.U[screen]*256)));if(best[q]>0)continue;
        double dx=x+0.5-cx,dy=y+0.5-cy,u=(dx*cos+dy*sin)/width+0.5,v=(-dx*sin+dy*cos)/height+0.5;
        if(u<0||v<0||u>=1||v>=1)continue;if(placement.Mirror)u=1-u;
        int pixel=image.Pixels[Math.Min(image.Height-1,(int)(v*image.Height))*image.Width+Math.Min(image.Width-1,(int)(u*image.Width))];int a=(int)((uint)pixel>>24);if(a==0)continue;
        best[q]=0.001f;region[q]=parts!=null&&parts.Length==1?parts[0]:k;colors[q]=Color.FromArgb((pixel>>16)&255,(pixel>>8)&255,pixel&255);alpha[q]=opacity*a/255f;
      }
    }
    model.BeginStroke();int hits=0;for(int q=0;q<count;q++)if(best[q]>0&&model.Dab(q,colors[q],false,region[q],alpha[q]))hits++;return hits;
  }
}
