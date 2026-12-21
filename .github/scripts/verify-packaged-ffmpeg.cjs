const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");

const binary = path.join(
  process.cwd(),
  "release",
  "win-unpacked",
  "resources",
  "app.asar.unpacked",
  "node_modules",
  "ffmpeg-static",
  "ffmpeg.exe",
);

if (!fs.existsSync(binary)) {
  console.error(`Bundled FFmpeg is missing: ${binary}`);
  process.exit(1);
}

const child = spawn(binary, ["-version"], { windowsHide: true });
child.stdout.pipe(process.stdout);
child.stderr.pipe(process.stderr);
child.once("error", (error) => {
  console.error(
    `Could not spawn packaged FFmpeg (${error.code || "unknown"}): ${error.message}`,
  );
  process.exit(1);
});
child.once("close", (code) => {
  if (code !== 0) process.exit(code || 1);
});
