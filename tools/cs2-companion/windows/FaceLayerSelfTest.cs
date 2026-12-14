using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Reflection;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;

// Isolated native fixture. No network, installed profile or game capture.
class FaceLayerSelfTest {
  static readonly BindingFlags Flags=BindingFlags.Instance|BindingFlags.NonPublic;
  static object Call(object o,string method,params object[] args){return o.GetType().GetMethod(method,Flags).Invoke(o,args);}
  static FigureLook Snapshot(FigurePaintStudio s){return (FigureLook)Call(s,"Snapshot");}
  static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
  static byte[] Bytes(Bitmap image){using(var stream=new MemoryStream()){image.Save(stream,System.Drawing.Imaging.ImageFormat.Png);return stream.ToArray();}}
  [STAThread] static int Main(string[] args){
    Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);int result=1;
    using(var loop=new ApplicationContext()){
      EventHandler run=null;run=(s,e)=>{Application.Idle-=run;try{Run(args[0]);result=0;}catch(Exception error){Console.Error.WriteLine(error);}finally{loop.ExitThread();}};
      Application.Idle+=run;Application.Run(loop);
    }return result;
  }
  static void Run(string output){
    Directory.CreateDirectory(output);string eyesFile=Path.Combine(output,"eyes.png"),mouthFile=Path.Combine(output,"mouth.png"),talkFile=Path.Combine(output,"talk.png");
    foreach(var item in new[]{new[]{eyesFile,"eyes"},new[]{mouthFile,"mouth"},new[]{talkFile,"talk"}})using(var image=new Bitmap(480,320)){
      using(var g=Graphics.FromImage(image)){g.Clear(Color.Transparent);if(item[1]=="eyes"){g.FillEllipse(Brushes.MediumPurple,70,60,90,120);g.FillEllipse(Brushes.MediumPurple,320,60,90,120);}else if(item[1]=="mouth")g.FillRectangle(Brushes.Gold,170,250,140,10);else g.FillEllipse(Brushes.Cyan,170,225,140,70);}image.Save(item[0],System.Drawing.Imaging.ImageFormat.Png);
    }
    var layers=new FigureFaceLayers{Eyes=FigureFaceLayers.ReadPng(eyesFile,0,true),Mouth=FigureFaceLayers.ReadPng(mouthFile,1,true),Talk=FigureFaceLayers.ReadPng(talkFile,2,true)};
    Require(layers.Eyes[(25*48+24)*4+3]==0,"Eyes import gained mouth/background pixels");Require(layers.Mouth[(12*48+12)*4+3]==0,"Mouth import gained eyes");
    Require(layers.Idle()[(25*48+24)*4+3]>0,"Aligned PNG lost its mouth position");
    var fit=FigureFaceLayers.ReadPng(talkFile,2,false);Require(fit.Where((b,i)=>i%4==3).Any(value=>value>0),"Fitted PNG blank");
    string invalid=Path.Combine(output,"invalid.png");File.WriteAllText(invalid,"not a png");try{FigureFaceLayers.ReadPng(invalid,0,true);throw new Exception("Invalid PNG accepted");}catch(InvalidDataException){}
    string huge=Path.Combine(output,"huge.png");var header=File.ReadAllBytes(eyesFile).Take(33).ToArray();header[16]=1;File.WriteAllBytes(huge,header);try{FigureFaceLayers.ReadPng(huge,0,true);throw new Exception("Huge dimensions accepted");}catch(InvalidDataException){}
    var a=new byte[FigureFaceLayers.Length];var overlay=new byte[a.Length];Array.Copy(new byte[]{240,100,10,128},a,4);Array.Copy(new byte[]{30,50,250,100},overlay,4);Require(FigureFaceLayers.Compose(a,overlay).Take(4).SequenceEqual(new byte[]{122,72,145,178}),"Alpha composition differs from Node");
    var look=new FigureLook{FaceLayers=layers,Face=layers.Idle()};var restored=FigureLook.Parse(look.ToJson(),true);Require(restored.FaceLayers.Talk.SequenceEqual(layers.Talk),"Profile roundtrip lost talk layer");
    string design=Path.Combine(output,"layers.tecmon-design");look.WriteDesign(design);Require(FigureLook.ReadDesign(design).FaceLayers.Mouth.SequenceEqual(layers.Mouth),"Design export lost mouth layer");
    Dictionary<string,object> saved=null;
    using(var studio=new FigurePaintStudio(look,d=>{saved=d;return Task.FromResult(0);})){studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-30000,-30000);studio.Show();studio.SetTab(2);Application.DoEvents();
      Call(studio,"SelectFaceSlot",0);Call(studio,"ImportFacePng",eyesFile,true);Require(Snapshot(studio).FaceLayers.Mouth.SequenceEqual(layers.Mouth),"Eye import replaced mouth");
      Call(studio,"SelectFaceSlot",1);Call(studio,"ImportFacePng",mouthFile,true);Require(Snapshot(studio).FaceLayers.Eyes.SequenceEqual(layers.Eyes),"Mouth import replaced eyes");
      Call(studio,"SelectFaceSlot",2);Call(studio,"ImportFacePng",talkFile,true);var before=Snapshot(studio);Call(studio,"ClearFaceLayer");Require(Snapshot(studio).FaceLayers.Talk==null,"Clear talk did not restore rest fallback");Call(studio,"Undo");Require(Snapshot(studio).FaceLayers.Talk.SequenceEqual(before.FaceLayers.Talk),"Undo lost talk layer");Call(studio,"Redo");Require(Snapshot(studio).FaceLayers.Talk==null,"Redo failed");Call(studio,"Undo");
      Call(studio,"SelectFaceSlot",1);var rect=(RectangleF)Call(studio,"EyeRect");Call(studio,"BeginGesture");Call(studio,"EyePixel",new Point((int)(rect.X+rect.Width/2),(int)(rect.Y+rect.Height*0.8)));Call(studio,"EndGesture");Require(Snapshot(studio).FaceLayers.Eyes.SequenceEqual(before.FaceLayers.Eyes),"Mouth painting altered eyes");Require(Snapshot(studio).FaceLayers.Talk.SequenceEqual(before.FaceLayers.Talk),"Mouth painting altered talk");
      Call(studio,"SaveNow");Application.DoEvents();Require(saved!=null&&saved.ContainsKey("faceLayers"),"Native save omitted layers");
      Call(studio,"SelectFaceSlot",0);studio.DrawModel();using(var shot=new Bitmap(studio.Width,studio.Height)){studio.DrawToBitmap(shot,new Rectangle(Point.Empty,shot.Size));shot.Save(Path.Combine(output,"studio.png"));}studio.Close();
    }
    var catalog=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model-catalog.json")));
    var modelIds=new[]{"tecmon-original"}.Concat(catalog.Cast<Dictionary<string,object>>().Select(item=>Convert.ToString(item["id"])));
    foreach(string id in modelIds){FigureModelSource.Select(id);using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,2)){
      var themed=look.Clone();themed.BaseModel=id;themed.ApplyTo(model);
      model.SetFace("idle",0,0);byte[] idle;using(var image=model.Render(0,0)){idle=Bytes(image);image.Save(Path.Combine(output,id+"-rest.png"));}
      model.SetFace("talkA",0,0);using(var image=model.Render(0,0)){Require(!idle.SequenceEqual(Bytes(image)),"Speaking mouth does not open: "+id);image.Save(Path.Combine(output,id+"-talk.png"));}
      foreach(string name in new[]{"talkB","happy","laugh","idle"}){model.SetFace(name,0,0);using(var image=model.Render(0,0))Require(idle.SequenceEqual(Bytes(image)),"Open/rest mouth used outside talkA: "+id+" "+name);}
      model.SetFace("idle",0,0);byte[] back;using(var image=model.Render(180,0))back=Bytes(image);foreach(string name in new[]{"talkA","blink"}){model.SetFace(name,model.GazeRangeX,model.GazeRangeY);using(var image=model.Render(180,0))Require(back.SequenceEqual(Bytes(image)),"Face leaked onto rear: "+id);}
      model.SetCustomFace(new byte[FigureFaceLayers.Length],layers.Speaking(),new byte[FigureFaceLayers.Length]);model.SetFace("idle",0,0);byte[] blank;using(var image=model.Render(0,0))blank=Bytes(image);model.SetFace("talkB",0,0);using(var image=model.Render(0,0))Require(blank.SequenceEqual(Bytes(image)),"Empty rest face fell back to open talking face: "+id);
      // Closing eyes must preserve every mouth texel, even for an overlapping uploaded layer.
      var blink=layers.Blink();for(int i=0;i<blink.Length;i+=4)if(layers.Mouth[i+3]==255)Require(blink.Skip(i).Take(4).SequenceEqual(layers.Mouth.Skip(i).Take(4)),"Blink changes rest mouth");
    }}FigureModelSource.Select("tecmon-original");
    File.WriteAllText(Path.Combine(output,"result.txt"),"PASS: local PNG bounds/transparency/alignment, independent painting/import, undo/redo/save/design roundtrip, rest/talk/blink and rear isolation on all catalogued models.");Console.WriteLine(File.ReadAllText(Path.Combine(output,"result.txt")));
  }
}
