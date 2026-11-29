using System;
using System.Windows.Forms;

// Only synthetic, off-screen studio windows. No installed profile or desktop capture.
class PaintStudioSelfTest {
  [STAThread] static int Main(string[] args){
    try{
      Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
      FigurePaintStudio.SelfTest(args[0]);
      Console.WriteLine("PASS: six orthographic paint views, UV transfer, filters, history, save, material-menu close/reopen, existing designs and effects.");
      return 0;
    }catch(Exception error){Console.Error.WriteLine(error);return 1;}
  }
}
