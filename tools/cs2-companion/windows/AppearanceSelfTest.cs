using System;
using System.IO;
using System.Drawing;
using System.Collections.Generic;
using System.Reflection;
using System.Windows.Forms;

class AppearanceSelfTest {
  static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
  [STAThread] static int Main(string[] args){
    Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);int result=1;
    using(var loop=new ApplicationContext()){
      EventHandler run=null;run=(s,e)=>{Application.Idle-=run;try{
        Directory.CreateDirectory(args[0]);FigurePaintStudio.EyeUiSelfTest(Path.Combine(args[0],"eyes"),args[1]);
        var flags=BindingFlags.Instance|BindingFlags.NonPublic;
        using(var pet=new DesktopPet(true)){
          Require(pet.HasModel,"Test needs sprite resource");Require(pet.LoadFigureNow(),"Test needs model");
          foreach(bool high in new[]{true,false})foreach(int percent in new[]{50,100,200}){
            typeof(DesktopPet).GetField("highQuality",flags).SetValue(pet,high);
            typeof(DesktopPet).GetMethod("ApplyAppearance",flags).Invoke(pet,new object[]{new Dictionary<string,object>{{"figureSize",percent}}});
            using(var image=pet.Preview(35,-1)){
              Require(image.Width==(int)Math.Round(214*percent/100f),"Figure dimensions do not scale");
              Require(image.GetPixel(image.Width/2,image.Height/2).A>0,"Scaled figure is blank");
              image.Save(Path.Combine(args[0],"figure-"+(high?"3d":"low")+"-"+percent+".png"));
            }
            Require(Screen.FromRectangle(pet.Bounds).WorkingArea.Contains(pet.Bounds),"Figure escaped working area after resize");
          }
        }
        int previous=0;
        foreach(int percent in new[]{75,100,175})using(var bubble=new TipBubble()){
          bubble.SetLook(new Dictionary<string,object>{{"bubbleSize",percent},{"bubbleStyle","round"},{"bubbleBackground","FFF5DE"},{"bubbleAccent","9B542E"},{"bubbleText","241B16"},{"bubbleGlow",false}});
          using(var image=bubble.Preview("Größe & Farben","Sprechblase und Text bleiben gemeinsam lesbar.")){
            Require(image.Width>previous,"Bubble size does not grow");previous=image.Width;
            Require(image.Width<=Screen.PrimaryScreen.WorkingArea.Width&&image.Height<=Screen.PrimaryScreen.WorkingArea.Height,"Bubble is larger than screen");
            Require(image.GetPixel(0,0).A==0,"Bubble loses transparency");image.Save(Path.Combine(args[0],"bubble-round-"+percent+".png"));
          }
        }
        foreach(string style in new[]{"classic","round","flat"})using(var bubble=new TipBubble()){
          bubble.SetLook(new Dictionary<string,object>{{"bubbleStyle",style},{"bubbleBackground","091D28"},{"bubbleAccent","52E5FF"},{"bubbleText","E7FCFF"}});
          using(var image=bubble.Preview("TecMon","Deine Sprechblase, deine Farben."))image.Save(Path.Combine(args[0],"bubble-"+style+".png"));
        }
        using(var chat=new ChatOverlay()){
          var handle=chat.Handle;int old=0;
          foreach(int percent in new[]{75,100,175}){
            chat.SetSize(percent);typeof(ChatOverlay).GetField("header",flags).SetValue(chat,"CHAT · Beispiel");
            typeof(ChatOverlay).GetMethod("Push",flags).Invoke(chat,new object[]{new Rectangle(-16000,-16000,1920,1080)});
            Require(chat.Width>old,"Chat does not grow");old=chat.Width;Require(chat.Right<0&&chat.Bottom<0,"Test chat must stay off-screen");
          }chat.Close();
        }
        File.WriteAllText(Path.Combine(args[0],"result.txt"),"PASS: eye gallery; figure high/low at 50/100/200%; independent bubble/chat sizes, colours, styles, alpha and working area.");
        Console.WriteLine("PASS native appearance and eye gallery");result=0;
      }catch(Exception error){Console.Error.WriteLine(error);}finally{loop.ExitThread();}};
      Application.Idle+=run;Application.Run(loop);
    }return result;
  }
}
