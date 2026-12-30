using System;
using System.Text;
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
        Directory.CreateDirectory(args[0]);FigurePaintStudio.ModelGallerySelfTest(Path.Combine(args[0],"model-selection"),args[1]);FigurePaintStudio.EyeUiSelfTest(Path.Combine(args[0],"eyes"),args[1]);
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
        /* Alle Formen (seit 0.66 auch HUD, Comic, Pixel) zeichnen sichtbar, mit freiem Rand und eigener Silhouette. */
        var silhouettes=new HashSet<string>();
        foreach(string style in TipBubble.Styles)using(var bubble=new TipBubble()){
          bubble.SetLook(new Dictionary<string,object>{{"bubbleStyle",style},{"bubbleBackground","091D28"},{"bubbleAccent","52E5FF"},{"bubbleText","E7FCFF"}});
          using(var image=bubble.Preview("TecMon","Deine Sprechblase, deine Farben.")){
            Require(image.GetPixel(0,0).A==0,"Bubble style "+style+" loses transparency");Require(image.GetPixel(image.Width/2,image.Height/2).A>200,"Bubble style "+style+" is blank");
            var mask=new StringBuilder();for(int yy=0;yy<image.Height;yy+=3)for(int xx=0;xx<image.Width;xx+=3)mask.Append(image.GetPixel(xx,yy).A>100?'1':'0');silhouettes.Add(mask.ToString());
            image.Save(Path.Combine(args[0],"bubble-"+style+".png"));
          }
        }
        Require(silhouettes.Count>=5,"Bubble styles are not visually distinct");
        /* Deckkraft: Glas-Vorlage lässt den Hintergrund durchscheinen, Text bleibt deckend. */
        using(var bubble=new TipBubble()){
          bubble.SetLook(new Dictionary<string,object>{{"bubbleStyle","flat"},{"bubbleGlow",false},{"bubbleOpacity",50}});
          using(var image=bubble.Preview("TecMon","Glas")){int a=image.GetPixel(image.Width/2,image.Height-40).A;Require(a>90&&a<170,"Bubble opacity not applied: "+a);image.Save(Path.Combine(args[0],"bubble-opacity-50.png"));}
          bubble.SetLook(new Dictionary<string,object>{{"bubbleStyle","unknown"}});
          using(var image=bubble.Preview("TecMon","Fallback"))Require(image.GetPixel(image.Width/2,image.Height-40).A==255,"Unknown style or default opacity broken");
        }
        /* Standard-Smoke mit Bild: Zielbild oben, Radar und fertige Smoke darunter, spätere Tipps als Text; ohne Datei nur Text. */
        string aim=Path.Combine(args[0],"photo-aim.png"),done=Path.Combine(args[0],"photo-target.png"),map=Path.Combine(args[0],"photo-radar.png");
        foreach(var part in new[]{new KeyValuePair<string,Color>(aim,Color.Red),new KeyValuePair<string,Color>(done,Color.Lime),new KeyValuePair<string,Color>(map,Color.Blue)})using(var image=new Bitmap(96,54)){using(var g=Graphics.FromImage(image))g.Clear(part.Value);image.Save(part.Key);}
        using(var bubble=new TipBubble()){
          var anchor=new Rectangle(-15000,-15000,144,164);var draw=typeof(TipBubble).GetMethod("Draw",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
          Func<string,Bitmap> shot=name=>{var image=new Bitmap(bubble.ClientSize.Width,bubble.ClientSize.Height);using(var g=Graphics.FromImage(image))draw.Invoke(bubble,new object[]{g});image.Save(Path.Combine(args[0],name));return image;};
          Func<Bitmap,Color,int> count=(image,color)=>{int hits=0;for(int yy=0;yy<image.Height;yy+=4)for(int xx=0;xx<image.Width;xx+=4){var c=image.GetPixel(xx,yy);if(c.A>200&&Math.Abs(c.R-color.R)<40&&Math.Abs(c.G-color.G)<40&&Math.Abs(c.B-color.B)<40)hits++;}return hits;};
          var picture=new Dictionary<string,object>{{"type","photo"},{"image",aim},{"target",done},{"radar",map},{"line",new Dictionary<string,object>{{"x1",0.4},{"y1",0.9},{"x2",0.5},{"y2",0.2}}}};
          bubble.Present("Standard-Smoke","Testsmoke\nStehen: Spawn\nZielen: Kante\nWurf: Linksklick",anchor,picture,1,true,true);
          int alone;using(var image=shot("bubble-photo.png")){alone=image.Height;Require(count(image,Color.Red)>1000&&count(image,Color.Lime)>200&&count(image,Color.Blue)>200,"Smoke card misses a picture");}
          bubble.Present("Kauf-Check","Weste und Granaten sind da.",anchor,null,1,true,true);
          using(var image=shot("bubble-photo-stacked.png"))Require(image.Height>alone&&count(image,Color.Red)>1000,"Later tip replaced the smoke card");
          bubble.Present("Kauf-Check","Neue Runde.",anchor,null,2,true,true);
          using(var image=shot("bubble-photo-gone.png"))Require(count(image,Color.Red)==0,"Smoke card survived its round");
          bubble.Present("Standard-Smoke","Ohne Datei",anchor,new Dictionary<string,object>{{"type","photo"},{"image",Path.Combine(args[0],"missing.png")}},3,true,true);
          using(var image=shot("bubble-photo-missing.png"))Require(image.Height<alone,"Missing picture left an empty area");
          bubble.Quiet();
        }
        /* Smoke-Bild nach Rundenstart (30.12.2026): bleibt so lange, wie der Dienst es nennt; andere Tipps verschwinden trotzdem. */
        using(var pet=new DesktopPet(true)){
          var show=typeof(DesktopPet).GetMethod("ShowTip",flags);
          Func<bool> visible=()=>{var b=(TipBubble)typeof(DesktopPet).GetField("tip",flags).GetValue(pet);return b!=null&&b.Visible;};
          Func<TipBubble> tipNow=()=>(TipBubble)typeof(DesktopPet).GetField("tip",flags).GetValue(pet);
          Func<int> texts=()=>((List<string[]>)typeof(TipBubble).GetField("entries",flags).GetValue(tipNow())).Count;
          Action<int,bool,int,int,bool,bool> poll=(id,smoke,photoId,ms,quiet,liveValue)=>{
            var gsi=new Dictionary<string,object>{{"enabled",true},{"quiet",quiet},{"features",new object[]{new Dictionary<string,object>{{"id","stack"},{"label","stack"},{"enabled",false}}}}};
            if(id>0){var t=new Dictionary<string,object>{{"id",id},{"age",0},{"round",1},{"category",smoke?"grenade":"buy"},{"text",smoke?"Testsmoke\nStehen: Spawn":"Weste fehlt."}};if(smoke)t["visual"]=new Dictionary<string,object>{{"type","photo"},{"image",aim},{"target",done}};gsi["tip"]=t;}
            if(photoId>0)gsi["photo"]=new Dictionary<string,object>{{"id",photoId},{"ms",ms}};
            if(liveValue)gsi["live"]=new Dictionary<string,object>{{"heading","Kaufzeit"},{"text","4.000 $"}};
            show.Invoke(pet,new object[]{new Dictionary<string,object>{{"gsi",gsi}}});
          };
          poll(1,true,1,15000,false,false);Require(visible()&&tipNow().HasPhoto,"Smoke card missing in buy time");
          poll(1,true,1,15000,false,true);Require(tipNow().HasPhoto,"Live value replaced the held smoke card");
          poll(2,false,1,15000,false,true);Require(tipNow().HasPhoto&&texts()==2,"Later tip replaced the held smoke card");
          poll(0,false,1,14000,true,false);Require(visible()&&tipNow().HasPhoto&&texts()==1,"Smoke card did not stay alone after round start");
          var timer=(System.Windows.Forms.Timer)typeof(TipBubble).GetField("hide",flags).GetValue(tipNow());Require(timer.Enabled&&timer.Interval==14000,"Smoke card has no end");
          poll(0,false,0,0,true,false);Require(!visible(),"Smoke card stayed after its time");
          poll(0,false,1,9000,true,false);Require(!visible(),"Closed smoke card came back");
          poll(3,true,3,15000,true,false);Require(!visible(),"Late smoke card opened during the round");
          poll(4,true,0,0,false,false);Require(visible(),"Smoke card missing without hold");poll(0,false,0,0,true,false);Require(!visible(),"Smoke card stayed although switched off");
        }
        /* Overlay-Feld: leer, mit Meldungen, Live-Wert und Auswertung. */
        using(var info=new InfoOverlay()){
          info.SetLook(new Dictionary<string,object>{{"bubbleAccent","E8C573"}});
          using(var empty=info.Draw()){Require(empty.GetPixel(empty.Width/2,empty.Height/2).A>0,"Info panel blank");empty.Save(Path.Combine(args[0],"info-empty.png"));}
          for(int i=0;i<6;i++)info.Note("Kauf-Check","Tipp Nummer "+i+": Kauf eine Rüstung, bevor du Granaten nimmst.",false);
          info.Note("Kauf-Check","Tipp Nummer 5: Kauf eine Rüstung, bevor du Granaten nimmst.",false);
          Require(info.NoteCount==6,"Duplicate note not merged");
          info.Note("Bombe","38 s · Defuse mit Kit möglich",true);
          info.SetActivities(new List<InfoOverlay.Activity>{new InfoOverlay.Activity{Title="CS2 · Stats",Text="Stats auswerten · 1/3 Matches",Percent=42}});
          int h4,h8;info.Lines=4;using(var full=info.Draw()){h4=full.Height;full.Save(Path.Combine(args[0],"info-full.png"));}
          info.Lines=8;using(var more=info.Draw())h8=more.Height;Require(h8>h4,"Info panel line count ignored");
          /* 175 % auf kleinem Arbeitsbereich: kleiner zeichnen statt abschneiden; passt es, bleibt die Größe. */
          info.SetLook(new Dictionary<string,object>{{"bubbleAccent","E8C573"},{"bubbleSize",175}});
          int big;using(var free=info.Draw(0))big=free.Height;using(var same=info.Draw(big+50))Require(same.Height==big,"Info panel shrank although it fits");
          using(var fit=info.Draw(big/2+40))Require(fit.Height<=big/2+40&&fit.Height>0,"Info panel taller than work area");
          /* Grenzfall: acht Meldungen plus 16 Arbeiten passen auch bei 50 % nicht; Zeilen fallen weg statt über den Rand. */
          var many=new List<InfoOverlay.Activity>();for(int k=0;k<16;k++)many.Add(new InfoOverlay.Activity{Title="CS2 · Stats "+k,Text="Stats auswerten · Match "+k,Percent=k*6});
          info.SetActivities(many);for(int k=0;k<8;k++)info.Note("Tipp "+k,"Meldung Nummer "+k+" mit etwas Text",false);
          using(var tight=info.Draw(440))Require(tight.Height<=440&&tight.Height>0,"Info panel exceeds 440 px work area with many rows");
          info.SetActivities(new List<InfoOverlay.Activity>{new InfoOverlay.Activity{Title="CS2 · Stats",Text="Stats auswerten · 1/3 Matches",Percent=42}});
        }
        using(var chat=new ChatOverlay()){
          var handle=chat.Handle;int old=0;
          foreach(int percent in new[]{75,100,175}){
            chat.SetSize(percent);typeof(ChatOverlay).GetField("header",flags).SetValue(chat,"CHAT · Beispiel");
            typeof(ChatOverlay).GetMethod("Push",flags).Invoke(chat,new object[]{new Rectangle(-16000,-16000,1920,1080)});
            Require(chat.Width>old,"Chat does not grow");old=chat.Width;Require(chat.Right<0&&chat.Bottom<0,"Test chat must stay off-screen");
          }chat.Close();
        }
        /* Chat-Overlay und Chat-Fenster frei gestaltbar (04.12.2026): jede Form zeichnet, Farben, Rahmen und Schatten wirken. */
        using(var chat=new ChatOverlay()){
          var sample=new List<object>{new Dictionary<string,object>{{"channel","all"},{"name","Anna"},{"text","Gutes Spiel, nächste Runde Rush B!"}},new Dictionary<string,object>{{"channel","team"},{"team","ct"},{"name","Ben"},{"text","Ich halte A."}}};
          typeof(ChatOverlay).GetField("lines",flags).SetValue(chat,sample);typeof(ChatOverlay).GetField("header",flags).SetValue(chat,"TECMON CHAT · übersetzt automatisch → DE");
          var screen=new Rectangle(0,0,1920,1080);var shapes=new HashSet<string>();float scale;
          foreach(string shape in ChatOverlay.Shapes){
            chat.SetLook(new Dictionary<string,object>{{"width",30},{"font",16},{"background",80},{"color","E7FCFF"},{"fill","091D28"},{"accent","52E5FF"},{"name","F472B6"},{"shape",shape},{"frame",true},{"shadow",true}});
            Require(chat.Shape==shape,"Chat shape not applied: "+shape);
            using(var image=chat.Paint(screen,out scale)){
              Require(image!=null&&image.GetPixel(0,0).A==0||shape=="plain","Chat shape "+shape+" fills its corner");
              var mask=new StringBuilder();for(int yy=0;yy<Math.Min(image.Height,40);yy++)for(int xx=0;xx<12;xx++)mask.Append(image.GetPixel(xx,yy).A>40?'1':'0');shapes.Add(mask.ToString());
              image.Save(Path.Combine(args[0],"chat-"+shape+".png"));
            }
          }
          Require(shapes.Count==ChatOverlay.Shapes.Length,"Chat shapes are not visually distinct: "+shapes.Count);
          /* Hintergrund-Muster (13.12.2026): jedes Muster zeichnet sichtbar anders als „none“; Kyrillisch nutzt die Standardschrift. */
          var textures=new HashSet<string>();
          foreach(string texture in ChatOverlay.Textures){
            chat.SetLook(new Dictionary<string,object>{{"width",30},{"font",16},{"background",40},{"color","F3F1F7"},{"fill","0F0C16"},{"accent","A78BFA"},{"name","E8C573"},{"shape","plain"},{"frame",false},{"shadow",false},{"texture",texture},{"face","Gibt Es Nicht"}});
            using(var image=chat.Paint(screen,out scale)){
              var sum=new StringBuilder();for(int yy=2;yy<Math.Min(image.Height,30);yy+=3)for(int xx=image.Width-60;xx<image.Width-4;xx+=3){var px=image.GetPixel(xx,yy);sum.Append(px.R/8).Append(px.G/8).Append(px.B/8).Append(px.A/8);}
              textures.Add(sum.ToString());image.Save(Path.Combine(args[0],"chat-texture-"+texture+".png"));
            }
          }
          Require(textures.Count==ChatOverlay.Textures.Length,"Chat textures are not visually distinct: "+textures.Count);
          Require(ChatOverlay.NeedsDefaultFont("Привет")&&ChatOverlay.NeedsDefaultFont("こんにちは")&&!ChatOverlay.NeedsDefaultFont("Grüße, ça va? – ok"),"Font fallback rule");
          chat.SetLook(new Dictionary<string,object>{{"width",30},{"font",16},{"background",100},{"color","FFFFFF"},{"fill","800000"},{"accent","00FF00"},{"name","FFD60A"},{"shape","plain"},{"frame",false},{"shadow",false}});
          using(var image=chat.Paint(screen,out scale)){
            var inside=image.GetPixel(3,10);Require(inside.R>100&&inside.G<40&&inside.B<40,"Chat fill colour ignored: "+inside);
            var edge=image.GetPixel(image.Width/2,0);Require(edge.G<100,"Chat frame drawn although disabled: "+edge);
            image.Save(Path.Combine(args[0],"chat-colours.png"));
          }
          chat.SetLook(new Dictionary<string,object>{{"width",30},{"font",16},{"background",100},{"color","FFFFFF"},{"fill","800000"},{"accent","00FF00"},{"name","FFD60A"},{"shape","plain"},{"frame",true},{"shadow",false}});
          using(var image=chat.Paint(screen,out scale)){var edge=image.GetPixel(image.Width/2,0);Require(edge.G>110&&edge.R<200,"Chat frame colour ignored: "+edge);}
          /* 09.12.2026: Nachrichten direkt untereinander (keine Lücke), „[TEAM]“ vorn und CT-Name in Teamblau. */
          chat.SetLook(new Dictionary<string,object>{{"width",30},{"font",16},{"background",100},{"color","FFFFFF"},{"fill","800000"},{"accent","00FF00"},{"name","FFD60A"},{"shape","plain"},{"frame",false},{"shadow",false}});
          using(var image=chat.Paint(screen,out scale)){
            int stack=0;for(int yy=1;yy<image.Height&&image.GetPixel(2,yy).A>200;yy++)stack++;
            Require(stack>=2*16,"Chat messages must sit directly below each other: "+stack);
            bool blue=false;for(int yy=0;yy<image.Height&&!blue;yy++)for(int xx=0;xx<image.Width;xx++){var c=image.GetPixel(xx,yy);if(c.B>200&&c.R<150&&c.G>140&&c.G<200){blue=true;break;}}
            Require(blue,"CT name must use the CT team colour");
            image.Save(Path.Combine(args[0],"chat-teams.png"));
          }
          Require(ChatOverlay.ChatTag("team")=="TEAM"&&ChatOverlay.ChatTag("all")=="ALLE","Chat tags must match CS2");
          Require(ChatOverlay.NameInk(Color.FromArgb(255,243,241,247),Color.FromArgb(255,243,241,247)).G==197,"Name must stand out from equal text colour");
          Require(ChatOverlay.NameInk(Color.FromArgb(255,244,114,182),Color.White).R==244,"Chosen name colour ignored");
          chat.Close();
        }
        File.WriteAllText(Path.Combine(args[0],"result.txt"),"PASS: eye gallery; figure high/low at 50/100/200%; independent bubble/chat sizes, colours, all six styles, opacity, info panel, chat overlay shapes/colours/frame, alpha and working area.");
        Console.WriteLine("PASS native appearance and eye gallery");result=0;
      }catch(Exception error){Console.Error.WriteLine(error);}finally{loop.ExitThread();}};
      Application.Idle+=run;Application.Run(loop);
    }return result;
  }
}
