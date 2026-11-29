using System;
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
}
