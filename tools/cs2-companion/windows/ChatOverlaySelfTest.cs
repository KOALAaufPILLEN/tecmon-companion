using System;
using System.IO;
using System.Drawing;
using System.Collections.Generic;
using System.Reflection;

// Render-only regression: no game, OCR capture, live chat or user settings.
class ChatOverlaySelfTest {
  static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
  [STAThread] static int Main(string[] args){
    try {
      Directory.CreateDirectory(args[0]);
      var flags=BindingFlags.Instance|BindingFlags.NonPublic;
      using(var chat=new ChatOverlay()){
        var ignored=chat.Handle;
        chat.SetLook(new Dictionary<string,object>{{"width",40},{"height",20},{"cover",true},{"fill","0F0C16"}});
        float scale;var screen=new Rectangle(0,0,1920,1080);
        using(var empty=chat.Paint(screen,out scale)){
          Require(empty!=null&&empty.Width==768&&empty.Height==216,"Empty replacement area must retain its size");
          Require(empty.GetPixel(0,0).A==255&&empty.GetPixel(767,215).A==255,"Replacement area must cover all corners");
          empty.Save(Path.Combine(args[0],"chat-cover-empty.png"));
        }
        var lines=new List<object>();
        for(int i=0;i<30;i++)lines.Add(new Dictionary<string,object>{{"channel","screen"},{"name","Player "+i},{"text","Translated message number "+i}});
        typeof(ChatOverlay).GetField("lines",flags).SetValue(chat,lines);
        typeof(ChatOverlay).GetField("header",flags).SetValue(chat,"TECMON CHAT");
        using(var full=chat.Paint(screen,out scale)){
          Require(full.Height==216,"Long history must not grow the replacement area");
          full.Save(Path.Combine(args[0],"chat-cover-full.png"));
        }
        chat.SetTargets(false,new List<object>{"fixture"});
        typeof(ChatOverlay).GetField("<CaptureExcluded>k__BackingField",flags).SetValue(chat,false);
        using(var fallback=chat.Paint(screen,out scale)){
          Require(fallback.GetPixel(0,0).A==0,"Unsupported capture exclusion must not obscure the source chat");
        }
        // Off-screen fixture validates clamping without displaying or activating a window.
        chat.Anchor=new Point(1910,1070);
        typeof(ChatOverlay).GetMethod("Push",flags).Invoke(chat,new object[]{screen});
        Require(screen.Contains(chat.Bounds),"Overlay must fit the screen after resizing");
        chat.Close();
      }
      Console.WriteLine("PASS: fixed replacement size, opaque corners, long history, capture-exclusion fallback, monitor bounds");return 0;
    }catch(Exception e){Console.Error.WriteLine(e);return 1;}
  }
}
