using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Reflection;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;

// Synthetic local images and an off-screen studio; no user profile, upload or game.
class ImageProjectionSelfTest {
  static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
  static FigureImageProjection.Placement Solid(Color color){
    using(var bitmap=new Bitmap(128,128)){
      using(var g=Graphics.FromImage(bitmap))g.Clear(color);
      return new FigureImageProjection.Placement{Image=new FigureImageProjection.ImageData(bitmap),Name="Testbild.png"};
    }
  }
  [STAThread] static int Main(string[] args){
    try{
      Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Directory.CreateDirectory(args[0]);
      using(var stream=FigureModelSource.Open())using(var model=FigureModel.Load(stream,2)){
        var empty=model.PaintData;var transparent=Solid(Color.Transparent);
        Require(FigureImageProjection.Apply(model,0,512,transparent,new[]{0})==0&&model.PaintData.SequenceEqual(empty),"Transparent background paints the model");
        var half=Solid(Color.FromArgb(128,255,0,0));
        Require(FigureImageProjection.Apply(model,0,512,half,new[]{9})>0,"Front projection misses its selected surface");
        var pixels=model.PaintData;Require(pixels.Where((v,i)=>i%4==3).Max()<=128,"Repeated screen samples accumulate opacity");
        Require(model.PaintParts.Where((v,i)=>pixels[i*4+3]>0).All(v=>FigureModel.PartMatches(9,v)),"Projection escapes the selected part");
        model.SetPaint(empty);
        using(var image=new Bitmap(128,128)){
          using(var g=Graphics.FromImage(image)){g.Clear(Color.Blue);g.FillRectangle(Brushes.Red,0,0,64,128);}
          var placement=new FigureImageProjection.Placement{Image=new FigureImageProjection.ImageData(image)};
          FigureImageProjection.Apply(model,0,512,placement,new[]{9});pixels=model.PaintData;
          var map=model.GetPaintView(0,512);int left=0,right=0;
          for(int y=0;y<512;y++)for(int x=0;x<512;x++){
            int q=y*512+x;if(map.Fine[q]!=9)continue;
            int texel=Math.Max(0,Math.Min(255,(int)(map.V[q]*256)))*256+Math.Max(0,Math.Min(255,(int)(map.U[q]*256))),o=texel*4;
            if(x<240&&pixels[o]>220&&pixels[o+2]<30)left++;if(x>272&&pixels[o+2]>220&&pixels[o]<30)right++;
          }
          Require(left>10&&right>10,"Front image is mirrored or fails to retain its two halves");
        }
        model.SetPaint(empty);
        using(var rearBefore=model.SideImage(2,512,0)){
          FigureImageProjection.Apply(model,0,512,Solid(Color.Red),new[]{0});
          using(var rearAfter=model.SideImage(2,512,0))for(int y=180;y<330;y++)for(int x=210;x<302;x++)Require(rearBefore.GetPixel(x,y)==rearAfter.GetPixel(x,y),"Front projection leaks through onto the rear shell");
        }
        model.SetPaint(empty);var placements=new FigureImageProjection.Placement[6];
        placements[0]=Solid(Color.Red);placements[1]=Solid(Color.Lime);placements[2]=Solid(Color.Blue);placements[3]=Solid(Color.Yellow);
        var watch=System.Diagnostics.Stopwatch.StartNew();int hits=FigureImageProjection.ApplyBatch(model,512,placements,new[]{0});watch.Stop();
        Require(hits>100,"Four-sided projection produces no useful paint");pixels=model.PaintData;var parts=model.PaintParts;
        var paint=(byte[])pixels.Clone();var paintParts=(byte[])parts.Clone();Bitmap paintedFace=model.SideImage(0,512,0);model.SetPaint(empty);Bitmap originalFace=model.SideImage(0,512,0);var frontMap=model.GetPaintView(0,512);
        using(paintedFace)using(originalFace)for(int y=0;y<512;y++)for(int x=0;x<512;x++)if(frontMap.Fine[y*512+x]==0)Require(paintedFace.GetPixel(x,y)==originalFace.GetPixel(x,y),"Image changes the protected LED face");model.SetPaint(paint,paintParts);
        foreach(var color in new[]{Color.Red,Color.Lime,Color.Blue,Color.Yellow})Require(Enumerable.Range(0,parts.Length).Any(q=>pixels[q*4+3]>0&&pixels[q*4]==color.R&&pixels[q*4+1]==color.G&&pixels[q*4+2]==color.B),"One direction is overwritten by other sides");
        using(var image=model.Render(35,0))image.Save(Path.Combine(args[0],"four-directions.png"));
        Console.WriteLine("Four-side bake: "+watch.ElapsedMilliseconds+" ms, "+hits+" texels");
        model.SetPaint(empty);var away=Solid(Color.White);away.X=100;away.Y=100;away.Scale=10;
        Require(FigureImageProjection.Apply(model,0,512,away,new[]{0})==0&&model.PaintData.SequenceEqual(empty),"Off-model image paints hidden geometry");
      }
      string png=Path.Combine(args[0],"test-source.png");using(var bitmap=new Bitmap(256,256)){
        using(var g=Graphics.FromImage(bitmap)){g.Clear(Color.Transparent);g.FillRectangle(Brushes.DarkViolet,8,8,240,240);g.FillRectangle(Brushes.Gold,30,30,60,196);g.FillRectangle(Brushes.Cyan,100,30,60,196);g.FillRectangle(Brushes.DeepPink,170,30,60,196);}
        bitmap.Save(png,System.Drawing.Imaging.ImageFormat.Png);
      }
      var source=FigureImageProjection.ImageData.Read(png);Require(source.Width==256,"PNG loading fails");
      bool sizeRejected=false;try{using(var wide=new Bitmap(4097,1))new FigureImageProjection.ImageData(wide);}catch(InvalidDataException){sizeRejected=true;}Require(sizeRejected,"Image dimension limit ignored");
      string bad=Path.Combine(args[0],"bad.png");File.WriteAllText(bad,"not an image");bool rejected=false;try{FigureImageProjection.ImageData.Read(bad);}catch{rejected=true;}Require(rejected,"Malformed file accepted");
      string bmp=Path.Combine(args[0],"unsupported.bmp");using(var image=new Bitmap(4,4))image.Save(bmp,System.Drawing.Imaging.ImageFormat.Bmp);
      rejected=false;try{FigureImageProjection.ImageData.Read(bmp);}catch(InvalidDataException){rejected=true;}Require(rejected,"Unsupported bitmap accepted");
      var flags=BindingFlags.Instance|BindingFlags.NonPublic;Dictionary<string,object> saved=null;
      using(var studio=new FigurePaintStudio(new FigureLook(),v=>{saved=v;return Task.FromResult(0);})){
        studio.StartPosition=FormStartPosition.Manual;studio.Location=new Point(-30000,-30000);studio.ShowInTaskbar=false;
        var placements=(FigureImageProjection.Placement[])typeof(FigurePaintStudio).GetField("imagePlacements",flags).GetValue(studio);
        placements[0]=new FigureImageProjection.Placement{Image=source,Name="Testbild-Vorn.png"};placements[2]=Solid(Color.Teal);
        studio.Show();studio.SetMode(FigurePaintStudio.Mode.Images);Application.DoEvents();
        var model=(FigureModel)typeof(FigurePaintStudio).GetField("model",flags).GetValue(studio);var before=model.PaintData;
        studio.DrawModel();Require(model.PaintData.SequenceEqual(before),"Live side preview changes the draft");
        studio.SetMode(FigurePaintStudio.Mode.Model);studio.DrawModel();Require(model.PaintData.SequenceEqual(before),"Live 3D preview changes the draft");
        studio.SetMode(FigurePaintStudio.Mode.Images);
        typeof(FigurePaintStudio).GetMethod("SyncImageTools",flags).Invoke(studio,null);Application.DoEvents();
        using(var image=new Bitmap(studio.Width,studio.Height)){studio.DrawToBitmap(image,new Rectangle(Point.Empty,studio.Size));image.Save(Path.Combine(args[0],"studio-image-projection.png"));}
        bool applied=(bool)typeof(FigurePaintStudio).GetMethod("ApplyImages",flags).Invoke(studio,null);Require(applied&&!model.PaintData.SequenceEqual(before),"Apply loses prepared views");var after=model.PaintData;
        typeof(FigurePaintStudio).GetMethod("Undo",flags).Invoke(studio,null);Require(model.PaintData.SequenceEqual(before),"Image bake cannot be undone");
        typeof(FigurePaintStudio).GetMethod("Redo",flags).Invoke(studio,null);Require(model.PaintData.SequenceEqual(after),"Image bake cannot be redone");
        typeof(FigurePaintStudio).GetMethod("SaveNow",flags).Invoke(studio,null);Require(saved!=null&&FigureLook.Parse(saved,true).Paint.SequenceEqual(after),"Saved paint loses uploaded image");
        Require(!TecMon.Json.Serialize(saved).Contains("Testbild"),"Source image name leaks into saved design");
        studio.Close();
      }
      Console.WriteLine("PASS: visibility, alpha, orientation, four views, selection, protected face, invalid files, draft-only previews, undo/redo/save");return 0;
    }catch(Exception e){Console.Error.WriteLine(e);return 1;}
  }
}
