using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Text;
using System.Reflection;
using System.Collections;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;
class LedEyeSelfTest {
 static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
 static byte[] Png(Bitmap b){using(var s=new MemoryStream()){b.Save(s,System.Drawing.Imaging.ImageFormat.Png);return s.ToArray();}}
 static void SavePixels(byte[] pixels,string file){using(var b=new Bitmap(48,32)){for(int y=0;y<32;y++)for(int x=0;x<48;x++){int o=(y*48+x)*4;b.SetPixel(x,y,Color.FromArgb(pixels[o+3],pixels[o],pixels[o+1],pixels[o+2]));}b.Save(file);}}
 [STAThread] static int Main(string[] args){try{
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  bool generate=args[0]=="--generate";string repo=Path.GetFullPath(args[1]),output=Path.GetFullPath(args[2]);Directory.CreateDirectory(output);
  var specs=TecMon.Json.Deserialize<ArrayList>(File.ReadAllText(Path.Combine(repo,generate?"scripts/figure-3d/led-eyes-v1/specs.json":"scripts/figure-3d/led-eyes-v2/specs.json")));
  if(!generate)TecMon.Root=Path.GetFullPath(args[0]);int count=0;
  foreach(Dictionary<string,object> spec in specs){
   string id=Convert.ToString(spec["id"]),modelId=Convert.ToString(spec["model"]);
   if(generate){
    byte[] source=FigurePaintStudio.Template(Convert.ToString(spec["shape"]),ColorTranslator.FromHtml("#"+spec["color"]));Array.Clear(source,21*48*4,11*48*4);
    byte[] eyes=new byte[6144];int offset=spec.ContainsKey("offsetY")?Convert.ToInt32(spec["offsetY"]):0;
    for(int y=0;y<21;y++){int target=y+offset;if(target>=0&&target<28)Array.Copy(source,y*48*4,eyes,target*48*4,48*4);}
    string empty=Convert.ToBase64String(new byte[6144]);var layers=new Dictionary<string,object>{{"eyes",Convert.ToBase64String(eyes)},{"mouth",empty},{"talk",empty}};
    var data=new Dictionary<string,object>{{"format","tecmon-face-layers"},{"version",1},{"pixels",Convert.ToBase64String(eyes)},{"faceLayers",layers}};
    File.WriteAllText(Path.Combine(output,id+".json"),TecMon.Json.Serialize(data)+"\n",new UTF8Encoding(false));SavePixels(eyes,Path.Combine(output,id+"-48x32.png"));continue;
   }
   var pack=TecMon.Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(repo,"assets/figure-eyes-v1",id+".json")));var face=FigureFaceLayers.Parse(pack["faceLayers"]);
   Require(modelId!="tecmon-original","Original TecMon must keep its active original face");
   Require(face.Mouth.Any(b=>b!=0)&&!face.Mouth.SequenceEqual(face.Talk),"Missing animated mouth "+id);Require(face.Eyes.Skip(28*48*4).All(b=>b==0),"Eye exceeds eye band "+id);
   FigureModelSource.Select(modelId);using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,2)){
    var look=new FigureLook{BaseModel=modelId,Face=face.Eyes,FaceLayers=face};look.ApplyTo(model);model.SetFace("idle");byte[] rest,rear;
    using(var b=model.Render(0,0)){rest=Png(b);b.Save(Path.Combine(output,id+"-rest.png"));}using(var b=model.Render(35,0))b.Save(Path.Combine(output,id+"-angle.png"));using(var b=model.Render(180,0))rear=Png(b);
    model.SetFace("talkA");using(var b=model.Render(0,0)){Require(!rest.SequenceEqual(Png(b)),"Speaking mouth is not visible "+id);b.Save(Path.Combine(output,id+"-talk.png"));}using(var b=model.Render(180,0))Require(rear.SequenceEqual(Png(b)),"Mouth leaks onto rear "+id);
    model.SetFace("blink");using(var b=model.Render(0,0)){Require(!rest.SequenceEqual(Png(b)),"Blink missing "+id);b.Save(Path.Combine(output,id+"-blink.png"));}using(var b=model.Render(180,0))Require(rear.SequenceEqual(Png(b)),"Blink leaks onto rear "+id);
    model.SetFace("lookL",model.GazeRangeX,0);using(var b=model.Render(180,0))Require(rear.SequenceEqual(Png(b)),"Gaze leaks onto rear "+id);
   }
   Dictionary<string,object> saved=null;using(var studio=new FigurePaintStudio(new FigureLook{BaseModel=modelId,Effects=new FigureEffects{Saturation=115}},v=>{saved=v;return Task.FromResult(0);} )){
    studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-30000,-30000);studio.ShowInTaskbar=false;
    studio.PackRequest=(route,post,body)=>Task.FromResult(TecMon.Json.Serialize(new Dictionary<string,object>{{"face",pack["pixels"]},{"faceLayers",pack["faceLayers"]}}));studio.Show();Application.DoEvents();
    var flags=BindingFlags.Instance|BindingFlags.NonPublic;
    typeof(FigurePaintStudio).GetMethod("EyeAction",flags).Invoke(studio,new object[]{id,Convert.ToString(spec["name"]),"choose"});Application.DoEvents();
    var selected=(FigureLook)typeof(FigurePaintStudio).GetMethod("Snapshot",flags).Invoke(studio,null);Require(selected.BaseModel==modelId&&selected.Effects.Saturation==115,"LED choice changed shell/model "+id);Require(selected.FaceLayers!=null&&selected.FaceLayers.Eyes.SequenceEqual(face.Eyes),"Gallery lost LED pixels "+id);
    typeof(FigurePaintStudio).GetMethod("Undo",flags).Invoke(studio,null);typeof(FigurePaintStudio).GetMethod("Redo",flags).Invoke(studio,null);typeof(FigurePaintStudio).GetMethod("SaveNow",flags).Invoke(studio,null);Application.DoEvents();Require(saved!=null&&saved.ContainsKey("faceLayers"),"Save lost LED layers "+id);
    string design=Path.Combine(output,id+".tecmon-design");selected.WriteDesign(design);Require(FigureLook.ReadDesign(design).FaceLayers.Eyes.SequenceEqual(face.Eyes),"LED export lost pixels "+id);studio.Close();
   }count++;
  }Require(generate||count==23,"Incomplete model LED collection");Console.WriteLine(generate?"Generated 24 native LED eye packages.":"PASS: 23 matching LED sets; original TecMon excluded; blink/gaze/rear, gallery/model preservation, undo/save/export.");return 0;
 }catch(Exception e){Console.Error.WriteLine(e);return 1;}}
}
