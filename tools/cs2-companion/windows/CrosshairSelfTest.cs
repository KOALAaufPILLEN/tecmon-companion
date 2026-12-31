using System;
using System.IO;
using System.Drawing;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Runtime.InteropServices;

// Runs only as a separate test entry point, never in the installed launcher.
static class CrosshairSelfTest {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window,int index);
  [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr window,int msg,IntPtr w,IntPtr l);
  static void Check(bool ok,string message){if(!ok)throw new Exception(message);}
  static Dictionary<string,object> Look(){return new Dictionary<string,object>{{"size",4},{"gap",0},{"thickness",1},{"alpha",255},{"color",new int[]{167,139,250}},{"outline",true},{"outlineThickness",1},{"dot",true}};}
  static Dictionary<string,object> Options(){return new Dictionary<string,object>{{"target","primary"},{"hotkey","none"},{"scale",1},{"rotation",0},{"shape","cross"},{"dotSize",3}};}
  [STAThread] static int Main(string[] args){
    try{
      string output=args.Length>0?args[0]:".";Directory.CreateDirectory(output);
      var look=Look();var options=Options();
      using(var form=new CrosshairOverlay()){
        var handle=form.Handle;var foreground=GetForegroundWindow();form.Apply(true,look,options);Application.DoEvents();
        Check(form.Visible,"Primary-screen overlay must work without CS2");
        Check(GetForegroundWindow()==foreground,"Overlay stole foreground focus");
        int style=GetWindowLong(handle,-20);Check((style&0x08000020)==0x08000020,"Must be click-through and non-activating");
        var screen=Screen.PrimaryScreen.Bounds;
        Check(form.Left+form.Width/2==screen.Left+screen.Width/2,"Horizontal center incorrect");
        Check(form.Top+form.Height/2==screen.Top+screen.Height/2,"Vertical center incorrect");
        options["offsetX"]=37;options["offsetY"]=-21;form.Apply(true,look,options);
        Check(form.Left+form.Width/2==screen.Left+screen.Width/2+37,"X offset incorrect");
        Check(form.Top+form.Height/2==screen.Top+screen.Height/2-21,"Y offset incorrect");
        foreach(string shape in new[]{"cross","circle"}){
          options["shape"]=shape;options["radius"]=12;options["rotation"]=45;form.Apply(true,look,options);
          using(var image=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
            using(var g=Graphics.FromImage(image))form.Draw(g,1);
            Check(image.GetPixel(0,0).A==0,"Background must remain transparent");
            Check(image.GetPixel(256,256).A>0,"Center dot missing");
            int pixels=0;for(int x=0;x<512;x++)for(int y=0;y<512;y++)if(image.GetPixel(x,y).A>0)pixels++;
            Check(pixels>50&&pixels<10000,"Unexpected glyph bounds");
            image.Save(Path.Combine(output,"crosshair-"+shape+".png"));
          }
        }
        var rgba=new byte[]{255,0,0,255,0,0,0,0,0,255,0,128,0,0,255,255};
        options["shape"]="image";options["rotation"]=0;options["imageSize"]=8;
        options["artwork"]=new Dictionary<string,object>{{"width",2},{"height",2},{"pixels",Convert.ToBase64String(rgba)}};
        form.Apply(true,look,options);
        using(var image=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
          using(var g=Graphics.FromImage(image))form.Draw(g,1);
          Check(image.GetPixel(253,253).R==255,"Custom red pixel missing");
          Check(image.GetPixel(258,253).A==0,"Custom transparency lost");
          Check(Math.Abs(image.GetPixel(253,258).A-128)<=1,"Custom per-pixel alpha lost");
          Check(image.GetPixel(258,258).B==255,"Custom blue pixel missing");
          image.Save(Path.Combine(output,"crosshair-custom.png"));
        }
        options["rotation"]=45;options["imageSize"]=64;options["scale"]=4;form.Apply(true,look,options);
        using(var image=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
          using(var g=Graphics.FromImage(image))form.Draw(g,4);
          for(int i=0;i<512;i++)Check(image.GetPixel(0,i).A==0&&image.GetPixel(511,i).A==0&&image.GetPixel(i,0).A==0&&image.GetPixel(i,511).A==0,"Rotated custom glyph clipped at high DPI");
        }
        options["scale"]=1;
        // Pixel checks exercise the actual native glyph, not a copy of the geometry.
        options["shape"]="cross";options["rotation"]=0;look["dot"]=false;look["outline"]=false;
        foreach(bool tStyle in new[]{false,true}){
          look["tStyle"]=tStyle;form.Apply(true,look,options);
          using(var image=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
            using(var g=Graphics.FromImage(image))form.Draw(g,1);
            Check((image.GetPixel(256,249).A>0)==!tStyle,"T-form must remove only the upper arm");
            Check(image.GetPixel(256,263).A>0,"Lower arm missing");
            Check(image.GetPixel(249,256).A>0&&image.GetPixel(263,256).A>0,"Horizontal arms missing");
          }
        }
        look["tStyle"]=false;look["outline"]=true;look["outlineThickness"]=0;form.Apply(true,look,options);
        using(var image=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
          using(var g=Graphics.FromImage(image))form.Draw(g,1);
          Check(image.GetPixel(258,263).A==0,"Zero-width outline must not draw a border");
        }
        // Mitte: Arme, Umriss und Punkt spiegelgleich; ungerade Striche auf dem Pixel vor der Mittelkante (wie CS2).
        look["tStyle"]=false;look["alpha"]=85;var off=new List<string>();
        foreach(string shape in new[]{"cross","circle"})foreach(double thick in new[]{0,0.5,1,1.5,2})foreach(double gap in new[]{-4,-2.5,0})foreach(int dot in new[]{0,1,2,3})foreach(float scale in new[]{1f,4/3f,2f}){
          options["shape"]=shape;look["thickness"]=thick;look["gap"]=gap;look["dot"]=dot>0;options["dotSize"]=dot;look["outline"]=thick>0;look["outlineThickness"]=1;form.Apply(true,look,options);
          using(var image=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
            using(var g=Graphics.FromImage(image))form.Draw(g,scale);
            int px=Math.Max(1,(int)Math.Round(Math.Max(1,Math.Round(Math.Max(0.5,thick)*2))*scale)),sum=shape=="circle"||px%2==0?511:510;
            double all=0,cx=0,cy=0;
            for(int x=200;x<=sum-200;x++)for(int y=200;y<=sum-200;y++){
              int here=image.GetPixel(x,y).A;all+=here;cx+=here*(x+0.5);cy+=here*(y+0.5);
              if(shape=="circle")continue; // Kantenglättung: Schwerpunkt statt Pixelvergleich, siehe unten.
              if(Math.Abs(here-image.GetPixel(sum-x,y).A)>2||Math.Abs(here-image.GetPixel(x,sum-y).A)>2)off.Add("pixel "+x+","+y+" "+shape+" thickness "+thick+" gap "+gap+" dot "+dot+" scale "+scale);
            }
            double slack=shape=="circle"?0.1:0.01; // Kantenglättung rechnet in Achtel- und Viertelpixeln.
            if(!(all>0&&Math.Abs(cx/all-(sum+1)/2.0)<slack&&Math.Abs(cy/all-(sum+1)/2.0)<slack))off.Add("mass "+shape+" thickness "+thick+" gap "+gap+" dot "+dot+" scale "+scale+" off by "+(cx/all-(sum+1)/2.0).ToString("0.000")+","+(cy/all-(sum+1)/2.0).ToString("0.000"));
          }
        }
        Check(off.Count==0,"Not centered ("+off.Count+"): "+String.Join(" | ",off.GetRange(0,Math.Min(60,off.Count)).ToArray()));
        options["shape"]="cross";options["dotSize"]=3;look["alpha"]=255;look["thickness"]=1;look["gap"]=0;look["dot"]=false;
        options["target"]="monitor";options["monitor"]=99;form.Apply(true,look,options);Check(!form.Visible,"Missing monitor must hide overlay");
        options["target"]="primary";options["app"]="tecmon-test-no-such-process";form.Apply(true,look,options);Check(!form.Visible,"App filter must hide other apps");
        options.Remove("app");options["hotkey"]="F11";bool registered=false,paused=false;
        form.Runtime=(p,k)=>{paused=p;registered=k;};form.Apply(true,look,options);Check(registered,"Test hotkey was unavailable");
        using(var other=new CrosshairOverlay()){
          var otherHandle=other.Handle;bool second=true;other.Runtime=(p,k)=>second=k;other.Apply(true,look,options);Check(!second,"Hotkey conflict not reported");other.Apply(false,look,options);
        }
        // Dispatch a message to our own test window; never synthesize keyboard/game input.
        SendMessage(handle,0x0312,new IntPtr(0x7C3),IntPtr.Zero);Check(paused&&!form.Visible,"Hotkey pause failed");
        form.Apply(true,look,options);Check(!form.Visible,"Polling reset the pause");
        SendMessage(handle,0x0312,new IntPtr(0x7C3),IntPtr.Zero);Check(!paused&&form.Visible,"Hotkey resume failed");
        options["hotkey"]="G";options["hotkeyModifier"]="Alt";form.Apply(true,look,options);Check(registered,"Custom Alt+G unavailable");
        SendMessage(handle,0x0312,new IntPtr(0x7C3),IntPtr.Zero);Check(paused&&!form.Visible,"Custom shortcut did not toggle");
        SendMessage(handle,0x0312,new IntPtr(0x7C3),IntPtr.Zero);
        options["autoSniper"]=true;options["sniperActive"]=false;form.Apply(true,look,options);Check(!form.Visible,"Non-sniper GSI must hide overlay");
        options["sniperActive"]=true;form.Apply(true,look,options);Check(!form.Visible,"Auto-sniper must not render over another app");
        options["autoSniper"]=false;form.Apply(true,look,options);Check(form.Visible,"Disabling auto mode must restore manual overlay");
        // Bewegtes Fadenkreuz: ohne Experiment oder mit anderer Vordergrund-App werden keine Eingaben gelesen.
        Check(!form.MotionLive,"Motion must stay off without the experiment");
        options["motion"]=new Dictionary<string,object>{{"app","tecmon-test-no-such-process"},{"sway",0}};form.Apply(true,look,options);
        Check(form.Visible&&!form.MotionLive,"Motion must only read input while the chosen app is in front");
        options.Remove("motion");form.Apply(true,look,options);
        look["dot"]=false;look["outline"]=false;look["gap"]=0;form.Apply(true,look,options);
        using(var narrow=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb))using(var wide=new Bitmap(512,512,System.Drawing.Imaging.PixelFormat.Format32bppArgb)){
          using(var g=Graphics.FromImage(narrow))form.Draw(g,1);
          form.SpreadForTest=10;using(var g=Graphics.FromImage(wide))form.Draw(g,1);form.SpreadForTest=0;
          Check(narrow.GetPixel(266,256).A>0&&wide.GetPixel(266,256).A==0&&wide.GetPixel(274,256).A>0,"Spread must widen the gap");
        }
        // Model checks: same expectations as test/crosshair-motion.test.mjs.
        var mp=new Dictionary<string,object>{{"sway",0},{"drag",50},{"walk",50},{"recoil",50},{"bloom",40},{"mouse",50},{"hideOnAds",true}};
        var model=new CrosshairMotion();for(int i=0;i<60;i++)model.Step(new CrosshairMotion.Input(),1/60.0,mp);
        Check(Math.Abs(model.X)<0.01&&Math.Abs(model.Y)<0.01,"Idle without sway must stay centered");
        model=new CrosshairMotion();for(int i=0;i<6;i++)model.Step(new CrosshairMotion.Input{Dx=40},1/60.0,mp);Check(model.X<-2,"Mouse right must drag the weapon left");
        model=new CrosshairMotion();for(int i=0;i<12;i++)model.Step(new CrosshairMotion.Input{Fire=true},1/60.0,mp);Check(model.Y<-3&&model.Shots>=2,"Holding fire must kick upwards");
        model=new CrosshairMotion();for(int i=0;i<60;i++)model.Step(new CrosshairMotion.Input{W=true,Shift=true},1/60.0,mp);Check(model.Spread>3,"Sprinting must open the crosshair");
        model.Step(new CrosshairMotion.Input{Ads=true},1/60.0,mp);Check(model.Hidden,"Aiming must hide the overlay when chosen");
        // CS2-exact: AK-like climb from angles, no walk motion, aim mark only while firing, compensating keeps mark on impact.
        var pts=new System.Collections.ArrayList();for(int i=0;i<30;i++)pts.Add(new System.Collections.ArrayList{0,-10*i});
        var ex=new Dictionary<string,object>{{"exact",true},{"sens",100},{"walk",100},{"sway",100},{"spray",new Dictionary<string,object>{{"points",pts},{"rpm",600}}}};
        model=new CrosshairMotion();for(int i=0;i<59;i++)model.Step(new CrosshairMotion.Input{Fire=true,W=true,Shift=true},1/60.0,ex);
        double want=CrosshairMotion.ToPx(-100/18.5*0.55,1);
        Check(Math.Abs(model.Y-want)<3&&Math.Abs(model.X)<0.01&&model.Spread==0&&model.Anchor,"Exact mode must place the impact from CS2 angles");
        double counts=100/18.5/0.022;model.Step(new CrosshairMotion.Input{Fire=true,Dy=counts},0,ex);
        Check(Math.Abs(model.Ay-model.Y)<2,"Pulling down by the pattern angle must put the aim mark on the impact");
        for(int i=0;i<120;i++)model.Step(new CrosshairMotion.Input(),1/60.0,ex);Check(!model.Anchor&&Math.Abs(model.Y)<1,"Release must hide the mark and return");
        using(var mark=new Bitmap(AimMark.Size2,AimMark.Size2)){using(var g=Graphics.FromImage(mark))AimMark.Draw(g);Check(mark.GetPixel(AimMark.Size2/2,3).A>0,"Aim mark must draw");}
        form.Apply(false,look,options);Check(!form.Visible,"Disabling did not hide overlay");
      }
      File.WriteAllText(Path.Combine(output,"crosshair-native-test.txt"),"PASS: no CS2, click-through, no focus theft, center, offsets, glyphs, app/monitor filters, hotkey registration/conflict/pause/resume/disposal, motion gating, spread and model.");
      return 0;
    }catch(Exception error){Console.Error.WriteLine(error);try{File.WriteAllText(Path.Combine(args.Length>0?args[0]:".","crosshair-native-error.txt"),error.ToString());}catch{}return 1;}
  }
}
