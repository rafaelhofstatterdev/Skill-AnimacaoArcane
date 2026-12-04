import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { chromium } from "playwright-core";

function parseArgs(argv) {
  const args = {
    root: process.cwd(),
    out: "out/render.mp4",
    audio: "out/audio.wav",
    port: 4181,
    config: "vite.config.ts",
    fps: 24,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--out" && argv[i + 1]) args.out = argv[++i];
    else if (k === "--audio" && argv[i + 1]) args.audio = argv[++i];
    else if (k === "--port" && argv[i + 1]) args.port = Number(argv[++i]);
    else if (k === "--config" && argv[i + 1]) args.config = argv[++i];
    else if (k === "--fps" && argv[i + 1]) args.fps = Number(argv[++i]);
  }
  return args;
}

function findChromiumExecutable() {
  const cacheRoot = path.join(os.homedir(), "Library/Caches/ms-playwright");
  if (fs.existsSync(cacheRoot)) {
    const dirs = fs.readdirSync(cacheRoot).filter((d) => d.startsWith("chromium-")).sort().reverse();
    for (const d of dirs) {
      const macArm = path.join(cacheRoot, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
      const macX64 = path.join(cacheRoot, d, "chrome-mac/Chromium.app/Contents/MacOS/Chromium");
      const lin = path.join(cacheRoot, d, "chrome-linux/chrome");
      for (const cand of [macArm, macX64, lin]) {
        if (fs.existsSync(cand)) return cand;
      }
    }
  }
  const sysChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (fs.existsSync(sysChrome)) return sysChrome;
  throw new Error("Nenhum executável Chromium encontrado em ms-playwright ou /Applications.");
}

function startViteServer(root, config, port) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      "npx",
      ["vite", "preview", "--config", config, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] }
    );
    let resolved = false;
    const onData = (chunk) => {
      if (!resolved && chunk.toString().includes(String(port))) {
        resolved = true;
        resolve(proc);
      }
    };
    proc.stdout.on("data", onData);
    proc.stderr.on("data", onData);
    proc.on("exit", (code) => {
      if (!resolved) reject(new Error(`Vite preview exited with code ${code}`));
    });
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(proc);
      }
    }, 2500);
  });
}

function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, stdio: "inherit" });
    p.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

async function launchWithWebGL(executablePath) {
  const attempts = [
    ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist"],
    ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  ];
  for (const args of attempts) {
    const browser = await chromium.launch({ executablePath, headless: true, args });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const ok = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")));
    if (ok) {
      console.log("[render] WebGL2 ativo:", args.join(" "));
      return { browser, page };
    }
    await browser.close();
  }
  throw new Error("Falha ao inicializar WebGL2 no Chromium headless.");
}

async function main() {
  const cfg = parseArgs(process.argv);
  const framesDir = path.join(cfg.root, "out/frames");
  const outMp4 = path.resolve(cfg.root, cfg.out);
  const audioWav = path.resolve(cfg.root, cfg.audio);

  fs.mkdirSync(framesDir, { recursive: true });
  for (const f of fs.readdirSync(framesDir)) {
    if (f.endsWith(".png")) fs.unlinkSync(path.join(framesDir, f));
  }

  const exe = findChromiumExecutable();
  const viteProc = await startViteServer(cfg.root, cfg.config, cfg.port);

  try {
    const { browser, page } = await launchWithWebGL(exe);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(`http://127.0.0.1:${cfg.port}/?headless=1`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__renderReady === true, { timeout: 15000 });

    const info = await page.evaluate(() => ({
      totalFrames: window.__totalFrames ?? 240,
      err: window.__renderError ?? null,
    }));
    if (info.err) throw new Error(`Render init error: ${info.err}`);

    const stage = page.locator("#stage");
    console.log(`[render] Capturando ${info.totalFrames} quadros @ ${cfg.fps} fps...`);
    for (let i = 0; i < info.totalFrames; i++) {
      await page.evaluate((idx) => window.__renderFrame(idx), i);
      const fname = `frame_${String(i).padStart(5, "0")}.png`;
      await stage.screenshot({ path: path.join(framesDir, fname), type: "png" });
      if ((i + 1) % 48 === 0 || i === info.totalFrames - 1) {
        console.log(`  -> ${i + 1}/${info.totalFrames}`);
      }
    }
    await browser.close();
    if (errors.length) console.warn("[render] Console warnings:", errors.slice(0, 5));

    const ffArgs = ["-y", "-framerate", String(cfg.fps), "-i", path.join(framesDir, "frame_%05d.png")];
    if (fs.existsSync(audioWav)) ffArgs.push("-i", audioWav);
    ffArgs.push("-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p");
    if (fs.existsSync(audioWav)) ffArgs.push("-c:a", "aac", "-b:a", "192k", "-shortest");
    ffArgs.push(outMp4);

    await runCommand("ffmpeg", ffArgs, cfg.root);
    console.log("[render] MP4 concluído:", outMp4);
  } finally {
    viteProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
