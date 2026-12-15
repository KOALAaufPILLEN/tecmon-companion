using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Reflection;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;

// Repository fixtures only: no installed profile, network, microphone or game.
class FacePackSelfTest {
  static readonly BindingFlags Flags=BindingFlags.Instance|BindingFlags.NonPublic;
  static object Call(object value,string method,params object[] args){return value.GetType().GetMethod(method,Flags).Invoke(value,args);}
  static FigureLook Snapshot(FigurePaintStudio value){return (FigureLook)Call(value,"Snapshot");}
  static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
  static byte[] Bytes(Bitmap image){using(var s=new MemoryStream()){image.Save(s,System.Drawing.Imaging.ImageFormat.Png);return s.ToArray();}}
  [STAThread] static int Main(string[] args){
    try{
      Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
      TecMon.Root=Path.GetFullPath(args[0]);string repo=Path.GetFullPath(args[1]),output=Path.GetFullPath(args[2]);Directory.CreateDirectory(output);
      var catalog=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(repo,"tools/cs2-companion/public/figure-eyes/catalog.json")));
      int count=0;
      foreach(Dictionary<string,object> item in catalog){
        string id=Convert.ToString(item["id"]);if(!id.StartsWith("face-"))continue;
        var data=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(repo,"assets/figure-eyes-v1",id+".json")));
        var layers=FigureFaceLayers.Parse(data["faceLayers"]);var pixels=Convert.FromBase64String(Convert.ToString(data["pixels"]));
        Require(pixels.SequenceEqual(layers.Idle()),"Native/JS alpha differs: "+id);Require(!layers.Idle().SequenceEqual(layers.Speaking()),"Missing speaking mouth: "+id);
        FigureModelSource.Select("tecmon-original");Dictionary<string,object> saved=null;
        using(var studio=new FigurePaintStudio(new FigureLook{Effects=new FigureEffects{Saturation=115}},value=>{saved=value;return Task.FromResult(0);} )){
          studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-30000,-30000);studio.ShowInTaskbar=false;
          studio.PackRequest=(route,post,body)=>Task.FromResult(TecMon.Json.Serialize(new Dictionary<string,object>{{"face",data["pixels"]},{"faceLayers",data["faceLayers"]}}));
          studio.Show();Application.DoEvents();
          Call(studio,"EyeAction",id,Convert.ToString(item["name"]),"choose");Application.DoEvents();
          var selected=Snapshot(studio);Require(selected.FaceLayers!=null&&selected.FaceLayers.Talk.SequenceEqual(layers.Talk),"Gallery dropped mouth layers: "+id);
          Require(selected.Effects.Saturation==115,"Gallery changed shell: "+id);
          Call(studio,"Undo");Require(Snapshot(studio).FaceLayers==null,"Face selection cannot undo: "+id);Call(studio,"Redo");
          Call(studio,"SaveNow");Application.DoEvents();Require(saved!=null&&saved.ContainsKey("faceLayers"),"Save lost layers: "+id);
          string design=Path.Combine(output,id+".tecmon-design");selected.WriteDesign(design);Require(FigureLook.ReadDesign(design).FaceLayers.Talk.SequenceEqual(layers.Talk),"Design export lost speech: "+id);
          studio.DrawModel();using(var shot=new Bitmap(studio.Width,studio.Height)){studio.DrawToBitmap(shot,new Rectangle(Point.Empty,shot.Size));shot.Save(Path.Combine(output,id+"-studio.png"));}
          studio.Close();
        }
        string modelId=id.Contains("bone-dragon")?"bone-dragon-v1":id.Contains("dragon")?"dragon-v1":id.Contains("skull")?"skull-v1":id.Contains("kaiju")?"kaiju-v1":id.Contains("amethyst")?"amethyst-v1":id.Contains("orbit")?"orbit-v1":id.Contains("cyber")?"mecha-cyan-v1":id.Contains("tiger")||id.Contains("sabertooth")?"tiger-v1":"tecmon-original";
        var models=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model-catalog.json")));
        foreach(Dictionary<string,object> candidate in models)if(candidate.ContainsKey("supersedes")&&Convert.ToString(candidate["supersedes"])==modelId){modelId=Convert.ToString(candidate["id"]);break;}
        FigureModelSource.Select(modelId);
        using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,2)){
          var look=new FigureLook{BaseModel=modelId,Face=pixels,FaceLayers=layers};look.ApplyTo(model);
          model.SetFace("idle",0,0);byte[] rest;using(var image=model.Render(0,0)){rest=Bytes(image);image.Save(Path.Combine(output,id+"-rest.png"));}
          byte[] rear;using(var image=model.Render(180,0))rear=Bytes(image);
          model.SetFace("talkA",0,0);using(var image=model.Render(0,0)){Require(!rest.SequenceEqual(Bytes(image)),"Speech does not animate: "+id);image.Save(Path.Combine(output,id+"-talk.png"));}
          using(var image=model.Render(180,0))Require(rear.SequenceEqual(Bytes(image)),"Speech leaks to rear: "+id);
          model.SetFace("talkB",0,0);using(var image=model.Render(0,0))Require(rest.SequenceEqual(Bytes(image)),"Rest mouth not restored: "+id);
          model.SetFace("blink",0,0);using(var image=model.Render(0,0))image.Save(Path.Combine(output,id+"-blink.png"));
          using(var image=model.Render(180,0))Require(rear.SequenceEqual(Bytes(image)),"Blink leaks to rear: "+id);
        }
        count++;
      }
      Require(count==11,"Incomplete face collection");Console.WriteLine("PASS: all eleven shipped face revisions; native gallery, body preservation, undo/redo/save/export, speech/rest/blink and model rear isolation.");return 0;
    }catch(Exception error){Console.Error.WriteLine(error);return 1;}
  }
}
