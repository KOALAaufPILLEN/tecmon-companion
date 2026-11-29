using System;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;

// Only synthetic, off-screen studio windows. No installed profile or desktop capture.
class PaintStudioSelfTest {
  [STAThread] static int Main(string[] args){
    try{
      Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
      int result=1;
      // Native dropdowns need a real WinForms message loop for clean OLE/window teardown.
      // Running the tests directly from Main passed assertions but crashed during STA shutdown.
      using(var context=new ApplicationContext()){
        EventHandler run=null;run=(sender,e)=>{
          Application.Idle-=run;
          try{
            CheckDesktopLifetime();
            FigurePaintStudio.SelfTest(args[0]);
            Console.WriteLine("PASS: six orthographic paint views, UV transfer, filters, history, save, material-menu close/reopen, existing designs and effects.");result=0;
          }catch(Exception error){Console.Error.WriteLine(error);}
          finally{context.ExitThread();}
        };
        Application.Idle+=run;Application.Run(context);
      }
      return result;
    }catch(Exception error){Console.Error.WriteLine(error);return 1;}
  }
  static void CheckDesktopLifetime(){
    using(var pet=new DesktopPet(true)){
      pet.StartPosition=FormStartPosition.Manual;pet.Location=new Point(-30000,-30000);
      var lifetime=SplashWindow.ShowUntilClosed(pet);Application.DoEvents();
      var open=typeof(DesktopPet).GetMethod("OpenPaintStudio",BindingFlags.Instance|BindingFlags.NonPublic);
      var studioField=typeof(DesktopPet).GetField("paintStudio",BindingFlags.Instance|BindingFlags.NonPublic);
      for(int pass=0;pass<2;pass++){
        open.Invoke(pet,null);Application.DoEvents();var studio=(Form)studioField.GetValue(pet);
        if(pet.Visible||pet.IsDisposed||lifetime.IsCompleted||studio==null||!studio.Visible)throw new Exception("Opening the real studio ended the companion lifetime.");
        open.Invoke(pet,null);Application.DoEvents();if(!Object.ReferenceEquals(studio,studioField.GetValue(pet)))throw new Exception("Repeated opening created a second studio.");
        studio.Close();Application.DoEvents();
        if(!pet.Visible||pet.IsDisposed||lifetime.IsCompleted)throw new Exception("Closing the studio ended the companion instead of restoring the pet.");
      }
      pet.Hide();Application.DoEvents();if(lifetime.IsCompleted)throw new Exception("Hiding the pet completed its lifetime.");
      pet.Close();Application.DoEvents();if(!lifetime.IsCompleted)throw new Exception("Closing the pet did not complete its lifetime.");
      lifetime.GetAwaiter().GetResult();
    }
    Console.WriteLine("PASS: actual desktop lifetime survives opening/reopening/closing the studio and hiding; only pet Close completes it.");
  }
}
