// One transparent source for the browser preview, both title formats and the HUD.
let readyMark, wordmark, website;
export async function loadWordmark(src) {
  if (!readyMark)
    readyMark = (async () => {
      const im = new Image();
      im.src = src("wordmark.png");
      await im.decode();
      wordmark = im;
      website = new Image();
      website.src = src("address.png");
      await website.decode();
    })();
  return readyMark;
}
export function letters(ctx, x, y, width) {
  const h = (width * wordmark.height) / wordmark.width;
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.filter = "none";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(wordmark, x - width / 2, y - h / 2, width, h);
  ctx.restore();
}

// Transparent, optically centred gold www.TecMon.Online artwork. Preserve the same
// aspect ratio at every size and sample the master only once per output frame.
export function address(c, x, y, width) {
  const height = (width * website.height) / website.width;
  c.save();
  c.imageSmoothingQuality = "high";
  c.shadowColor = "transparent";
  c.drawImage(website, x - width / 2, y - height / 2, width, height);
  c.restore();
}
