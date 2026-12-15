using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Reflection;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;

// Render-only fixture: repository assets, isolated output, no user settings.
class BaseModelSelfTest {
  static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
  static byte[] Pixels(Bitmap b){using(var s=new MemoryStream()){b.Save(s,System.Drawing.Imaging.ImageFormat.Png);return s.ToArray();}}
  [STAThread] static int Main(string[] args){
    try{
      Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
      TecMon.Root=Path.GetFullPath(args[0]);string output=Path.GetFullPath(args[1]);Directory.CreateDirectory(output);
      var catalog=TecMon.Json.Deserialize<System.Collections.ArrayList>(File.ReadAllText(Path.Combine(TecMon.Root,"figure-model-catalog.json")));
      foreach(Dictionary<string,object> item in catalog){
        string id=Convert.ToString(item["id"]);FigureModelSource.Select(id);
        Require(FigureModelSource.Available,"Missing verified model "+id);
        using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,2)){
          Require(model.BaseModel==id,"Embedded original overrides selected model");
          var look=new FigureLook{BaseModel=id};look.ApplyTo(model);model.SetFace("idle");
          using(var b=model.Render(0,0))b.Save(Path.Combine(output,id+"-front.png"));
          using(var b=model.Render(35,0))b.Save(Path.Combine(output,id+"-angle.png"));
          byte[] rear;using(var b=model.Render(180,0)){rear=Pixels(b);b.Save(Path.Combine(output,id+"-back.png"));}
          byte[] front;using(var b=model.Render(0,0))front=Pixels(b);
          model.SetFace("blink");using(var b=model.Render(0,0))Require(!front.SequenceEqual(Pixels(b)),"Blink does not animate "+id);
          using(var b=model.Render(180,0)){b.Save(Path.Combine(output,id+"-back-blink.png"));Require(rear.SequenceEqual(Pixels(b)),"LED expression leaks onto rear "+id);}
          bool rejected=false;try{new FigureLook().ApplyTo(model);}catch(InvalidDataException){rejected=true;}Require(rejected,"Legacy UV design accepted on new mesh");
          var solidFace=new byte[FigureModel.FaceW*FigureModel.FaceH*4];for(int q=0;q<solidFace.Length;q+=4){solidFace[q]=255;solidFace[q+2]=255;solidFace[q+3]=255;}
          model.SetCustomFace(solidFace);model.SetFace("idle",model.GazeRangeX,model.GazeRangeY);
          using(var b=model.Render(180,0))Require(rear.SequenceEqual(Pixels(b)),"Custom face/gaze leaks onto rear "+id);
          model.SetCustomFace(null);
          model.SetFace("idle");var empty=model.PaintData;Bitmap visorBefore=model.SideImage(0,384,0);
          using(var image=new Bitmap(128,128)){
            using(var g=Graphics.FromImage(image))g.Clear(Color.Red);
            var placement=new FigureImageProjection.Placement{Image=new FigureImageProjection.ImageData(image)};
            Require(FigureImageProjection.Apply(model,0,512,placement,new[]{0})>100,"Image projection misses new model");
          }
          var saved=FigureLook.From(model,null);Require(Convert.ToString(saved.ToJson()["baseModel"])==id,"Saved paint loses model ID");
          var restored=FigureLook.Parse(saved.ToJson(),true);Require(restored.BaseModel==id,"Round trip loses model ID");
          using(visorBefore)using(var after=model.SideImage(0,384,0)){
            var view=model.GetPaintView(0,384);for(int y=0;y<384;y++)for(int x=0;x<384;x++)if(view.Fine[y*384+x]==0)Require(visorBefore.GetPixel(x,y)==after.GetPixel(x,y),"Image paints LED glass "+id);
          }
          model.SetPaint(empty);model.SetCustomFace(FigurePaintStudio.Template("Rund",Color.Cyan));model.SetFace("idle");
          using(var b=model.Render(0,0))b.Save(Path.Combine(output,id+"-custom-eyes.png"));
        }
        using(var studio=new FigurePaintStudio(new FigureLook{BaseModel=id},value=>Task.FromResult(0))){
          studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-30000,-30000);studio.ShowInTaskbar=false;
          studio.Show();Application.DoEvents();studio.DrawModel();
          using(var b=new Bitmap(studio.Width,studio.Height)){studio.DrawToBitmap(b,new Rectangle(Point.Empty,b.Size));b.Save(Path.Combine(output,id+"-studio.png"));}
          studio.SetTab(0);Application.DoEvents();
          using(var b=new Bitmap(studio.Width,studio.Height)){studio.DrawToBitmap(b,new Rectangle(Point.Empty,b.Size));b.Save(Path.Combine(output,id+"-designs.png"));}
          studio.Close();
        }
      }
      FigureModelSource.Select("tecmon-original");using(var s=FigureModelSource.Open())using(var m=FigureModel.Load(s,2)){Require(m.BaseModel=="tecmon-original","Return to original failed");using(var b=m.Render(0,0))b.Save(Path.Combine(output,"tecmon-original-front.png"));}
      bool invalid=false;try{FigureModelSource.Select("../wrong");}catch{invalid=true;}Require(invalid&&FigureModelSource.Active=="tecmon-original","Arbitrary model path accepted");
      Console.WriteLine("Base model selection, independent paint IDs, animation, front/rear isolation, image projection and studio: OK");return 0;
    }catch(Exception e){Console.Error.WriteLine(e);return 1;}
  }
}
