# FrameForge — Local Video Lab

A Windows desktop video utility for local batch upscaling, noise cleanup, and motion-compensated frame interpolation. The Windows installer includes FFmpeg; users do **not** need VS Code, Node.js, or a separate FFmpeg setup to use the installed application. No account or cloud upload is required.

## What works

- Add multiple clips with the native Windows file picker or drag-and-drop; inspect size, duration, resolution, and detected source frame rate.
- Upscale at 2×, 3×, or 4× using Lanczos resizing.
- Reduce noise using FFmpeg `hqdn3d` with an adjustable strength.
- Optionally generate in-between frames using FFmpeg `minterpolate` at 2×, 3×, or 4× the detected source frame rate. This is motion-compensated interpolation, not AI frame generation, and can render much more slowly on a CPU.
- Render local H.264 MP4 copies, monitor queue progress, stop the current render, and choose an output folder. Original files are not overwritten.

**Upscaling is not AI super-resolution.** Lanczos makes a larger image by resampling existing pixels; it cannot reconstruct detail that was not in the source. Interpolation creates estimated intermediate frames and may create motion artifacts on difficult footage. Review a short section before processing a long video.

“Unlimited” means there is no product usage quota. Real limits are your computer's processing speed, memory, and disk space.

## Install the Windows application

The Windows installer is built by GitHub Actions for the `Windows installer` workflow. To download it:

1. Open the repository's **Actions** tab.
2. Select a successful **Windows installer** run on the current branch.
3. Download the `FrameForge-Windows-Installer` artifact and extract it.
4. Run `FrameForge-Setup-0.1.2.exe` and follow the installer.

After installation, launch FrameForge from the Start menu. It includes the video engine. The app may show a Windows SmartScreen warning until the installer is code-signed; only install builds from the expected repository/workflow.

## Run from VS Code (development only)

Install Node.js 22 LTS and Git, clone the branch, then:

```powershell
git clone --branch arena/6524236c-movie-prod https://github.com/DinoCore-Dev/MOVIE-PROD.git
cd MOVIE-PROD
npm ci
npm run desktop:dev
```

For a browser-only UI preview (no video rendering):

```powershell
npm run dev
```

Then open `http://localhost:5173`.

## Build an installer yourself

On Windows with Node.js 22 LTS:

```powershell
npm ci
npm run dist:win
```

The installer is written to `release/`. The repository also includes `.github/workflows/windows-installer.yml`, which builds a Windows installer on pushes to `main` and `arena/**` and uploads a 30-day Actions artifact.

## Implementation and licensing

- React + TypeScript + Vite renderer, packaged with Electron.
- Electron context isolation and a small preload API; Node integration is disabled in the renderer.
- FFmpeg is bundled from `ffmpeg-static` and launched with argument arrays (not a shell command).
- The bundled FFmpeg binary is declared GPL-3.0-or-later by its package. See `THIRD_PARTY_NOTICES.md` and `LICENSE-FFMPEG-GPL-3.0.txt`; assess source-availability obligations before redistributing the installer.

## Roles recommendation

This is a single-user desktop tool, not a library-management system. Admin / Librarian / Staff roles do not belong in this app. Windows accounts and file permissions are the appropriate local access boundary. If team features are added later, use a small permission-based role set such as Owner, Editor, and Viewer.
