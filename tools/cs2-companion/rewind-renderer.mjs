import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import { readFile, open, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { sha256 } from "./branding-assets.mjs";
import { REWIND_FILES } from "./rewind-files.mjs";

export async function readRewindFiles() {
  const bundle = new Map();
  for (const [file, hash] of Object.entries(REWIND_FILES)) {
    const data = await readFile(new URL("./public/rewind/" + file, import.meta.url));
    if (sha256(data) !== hash) throw Error("Rewind-Datei beschädigt: " + file);
    bundle.set(file, data);
  }
  return bundle;
}

export function systemEdge() {
  if (process.platform !== "win32") return null;
  for (const root of [process.env["ProgramFiles(x86)"], process.env.ProgramFiles]) {
    if (!root || !path.isAbsolute(root)) continue;
    const edge = path.join(root, "Microsoft", "Edge", "Application", "msedge.exe");
    if (existsSync(edge)) return edge;
  }
  return null;
}

const MIME = {
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".ttf": "font/ttf",
  ".bin": "application/octet-stream",
};
const page = '<!doctype html><meta charset="utf-8"><body><script type="module" src="./draw.js"></script>';
const policy =
  "default-src 'none'; script-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'";

// One isolated process per layer. Serve only immutable modules and in-memory pictures,
// never a directory, a media path, the bridge token, a Steam ID or free-form HTML.
export async function drawRewind({ edge, plan, resources, output }) {
  const prefix = "/" + randomBytes(24).toString("hex") + "/";
  const profile = await mkdtemp(path.join(tmpdir(), "TecMon-Rewind-"));
  const hash = createHash("sha256");
  let child,
    file,
    timer,
    origin,
    frame = 0,
    busy = false;
  const { promise, resolve, reject } = Promise.withResolvers();
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => reject(Error("Zeitlimit für Rewind überschritten.")), 45000);
  };
  const server = createServer(async (req, res) => {
    const reply = (code, body = "", type = "text/plain") => {
      res.writeHead(code, {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "Content-Security-Policy": policy,
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Referrer-Policy": "no-referrer",
      });
      res.end(body);
    };
    if (
      !origin ||
      "http://" + req.headers.host !== origin ||
      !req.url.startsWith(prefix) ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return reply(404);
    const key = req.url.slice(prefix.length);
    if (req.method === "GET") {
      if (!key) return reply(200, page, "text/html");
      if (key === "plan") return reply(200, JSON.stringify(plan), "application/json");
      if (resources.has(key)) return reply(200, resources.get(key), MIME[path.extname(key)]);
      return reply(404);
    }
    if (req.method !== "POST" || req.headers.origin !== origin) return reply(403);
    if (key === "failed") {
      reject(Error("Rewind konnte die Grafikebene nicht zeichnen."));
      return reply(204);
    }
    const size = Number(req.headers["content-length"]);
    const png = plan.kind === "hud";
    if (
      busy ||
      key !== "frame/" + frame ||
      frame >= plan.frames ||
      req.headers["content-type"] !== (png ? "image/png" : "image/jpeg") ||
      !Number.isSafeInteger(size) ||
      size < 24 ||
      size > 12 * 1024 * 1024
    )
      return reply(400);
    busy = true;
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const data = Buffer.concat(chunks);
      if (data.length !== size || (png ? data.readUInt32BE() !== 0x89504e47 : data.readUInt16BE() !== 0xffd8))
        throw Error("Ungültiges Rewind-Bild.");
      await file.writeFile(data);
      hash.update(data);
      reply(204);
      if (++frame === plan.frames) resolve();
      else arm();
    } catch (error) {
      reject(error);
      res.destroy();
    } finally {
      busy = false;
    }
  });
  try {
    file = await open(output, "wx", 0o600);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    origin = "http://127.0.0.1:" + server.address().port;
    arm();
    child = spawn(
      edge,
      [
        "--headless=new",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-sync",
        "--disable-background-timer-throttling",
        "--mute-audio",
        "--no-proxy-server",
        "--enable-gpu",
        "--use-angle=d3d11",
        "--user-data-dir=" + profile,
        origin + prefix,
      ],
      { windowsHide: true, stdio: "ignore" },
    );
    child.on("error", reject);
    child.once("exit", () => reject(Error("Rewind-Fenster wurde vorzeitig geschlossen.")));
    await promise;
    return { path: output, sha256: hash.digest("hex") };
  } finally {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
    if (child?.pid && child.exitCode === null) {
      const stopped = once(child, "close").catch(() => {});
      child.kill();
      await stopped;
    }
    await file?.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 125 }).catch(() => {});
  }
}
