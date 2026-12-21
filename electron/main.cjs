const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const { spawn, execFileSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");

let windowRef;
let active = new Map();

function getFfmpegPath() {
  try {
    const bundledPath = require("ffmpeg-static");
    if (app.isPackaged) {
      const packagedBinary = path.join(
        process.resourcesPath,
        "app.asar.unpacked",
        "node_modules",
        "ffmpeg-static",
        "ffmpeg.exe",
      );
      if (fs.existsSync(packagedBinary)) return packagedBinary;
    }
    if (bundledPath) {
      const unpackedPath = bundledPath.replace(
        /app\.asar([\/])/,
        "app.asar.unpacked$1",
      );
      if (fs.existsSync(unpackedPath)) return unpackedPath;
      if (!app.isPackaged && fs.existsSync(bundledPath)) return bundledPath;
    }
  } catch {}
  return "ffmpeg";
}

function readMediaMetadata(filePath) {
  let output = "";
  try {
    execFileSync(getFfmpegPath(), ["-hide_banner", "-i", filePath], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 15000,
      maxBuffer: 2 * 1024 * 1024,
    });
  } catch (error) {
    output = String(error.stderr || error.stdout || "");
  }
  const durationMatch = output.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  const videoMatch = output.match(
    /Video:[^\r\n]*?(\d{2,5})x(\d{2,5})[^\r\n]*/i,
  );
  const fpsMatch = videoMatch?.[0].match(/([\d.]+)\s+fps/i);
  const duration = durationMatch
    ? Number(durationMatch[1]) * 3600 +
      Number(durationMatch[2]) * 60 +
      Number(durationMatch[3])
    : 0;
  return {
    duration,
    width: Number(videoMatch?.[1]) || 0,
    height: Number(videoMatch?.[2]) || 0,
    fps: Number(fpsMatch?.[1]) || 0,
  };
}

function createWindow() {
  windowRef = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: "#f1f4f5",
    title: "FrameForge",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (app.isPackaged)
    windowRef.loadFile(path.join(__dirname, "../dist/index.html"));
  else windowRef.loadURL("http://localhost:5173");
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("videos:pick", async () => {
  const result = await dialog.showOpenDialog(windowRef, {
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: "Video",
        extensions: ["mp4", "mov", "mkv", "webm", "avi", "m4v", "wmv"],
      },
    ],
  });
  if (result.canceled) return [];
  return result.filePaths.map((filePath) => {
    const stat = fs.statSync(filePath);
    const metadata = readMediaMetadata(filePath);
    return {
      path: filePath,
      name: path.basename(filePath),
      size: stat.size,
      ...metadata,
    };
  });
});

ipcMain.handle("system:check", () => {
  try {
    const version = execFileSync(getFfmpegPath(), ["-version"], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 4000,
    }).split("\n")[0];
    return { available: true, version, bundled: getFfmpegPath() !== "ffmpeg" };
  } catch {
    return { available: false, version: "", bundled: false };
  }
});

ipcMain.handle("job:start", async (event, job) => {
  const ffmpegArgs = ["-hide_banner", "-n", "-i", job.inputPath];
  const filters = [];
  if (job.denoise > 0) {
    const amount = ((job.denoise / 100) * 2.5).toFixed(2);
    filters.push(
      `hqdn3d=${amount}:${amount}:${(amount * 1.5).toFixed(2)}:${(amount * 1.5).toFixed(2)}`,
    );
  }
  if (job.scale > 1)
    filters.push(
      `scale=trunc(iw*${job.scale}/2)*2:trunc(ih*${job.scale}/2)*2:flags=lanczos`,
    );
  if (job.interpolate && job.fps > 0) {
    const targetFps = (job.fps * job.fpsMultiplier).toFixed(3);
    filters.push(
      `minterpolate=fps=${targetFps}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`,
    );
  }
  if (filters.length) ffmpegArgs.push("-vf", filters.join(","));
  const encodePreset = job.quality === "Faster render" ? "veryfast" : "medium";
  const crf =
    job.quality === "Higher quality"
      ? "16"
      : job.quality === "Faster render"
        ? "21"
        : "18";
  ffmpegArgs.push(
    "-c:v",
    "libx264",
    "-preset",
    encodePreset,
    "-crf",
    crf,
    "-c:a",
    "copy",
    "-progress",
    "pipe:1",
    "-nostats",
    job.outputPath,
  );
  const executable = getFfmpegPath();
  const child = spawn(executable, ffmpegArgs, {
    windowsHide: true,
    cwd: path.dirname(job.inputPath),
  });
  active.set(job.id, child);
  let buffer = "";
  child.stdout.on("data", (data) => {
    buffer += data.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const match = line.match(/^out_time_ms=(\d+)/);
      if (match && job.durationSeconds > 0) {
        const progress = Math.min(
          99,
          Math.round((Number(match[1]) / 1000000 / job.durationSeconds) * 100),
        );
        event.sender.send("job:progress", { id: job.id, progress });
      }
    }
  });
  let error = "";
  child.stderr.on("data", (data) => {
    error += data.toString();
    if (error.length > 5000) error = error.slice(-5000);
  });
  return await new Promise((resolve) => {
    child.on("error", (err) => {
      active.delete(job.id);
      resolve({
        ok: false,
        error: `${err.code || "SPAWN_ERROR"}: ${err.message}`,
      });
    });
    child.on("close", (code) => {
      active.delete(job.id);
      if (code === 0) {
        event.sender.send("job:progress", { id: job.id, progress: 100 });
        resolve({ ok: true });
      } else if (code === null)
        resolve({ ok: false, error: "Render cancelled by user." });
      else
        resolve({
          ok: false,
          error:
            error.split("\n").filter(Boolean).slice(-3).join(" ") ||
            `FFmpeg exited with code ${code}`,
        });
    });
  });
});

ipcMain.handle("job:cancel", (_event, id) => {
  const child = active.get(id);
  if (child) child.kill("SIGTERM");
  return Boolean(child);
});
ipcMain.handle("folder:choose", async () => {
  const result = await dialog.showOpenDialog(windowRef, {
    properties: ["openDirectory", "createDirectory"],
  });
  return result.canceled ? "" : result.filePaths[0];
});
