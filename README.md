# FrameForge — Local Video Lab

An unlimited, local-first Windows desktop MVP for batch video upscaling and noise reduction. No accounts, credits, cloud uploads, or artificial queue limits. The interface also runs in a browser as a preview; real video rendering is enabled in the Electron desktop app.

## What works today

- Add multiple local video files, drag-and-drop, select clips, inspect metadata, preview browser-added clips, and scan source details.
- Choose 2×, 3×, or 4× Lanczos scaling, tune denoising, and select an H.264 render profile.
- Render queue jobs locally through FFmpeg; keep the source unchanged and write a separate `-enhanced.mp4` file.
- Track render progress, stop a render, set an output folder, and see FFmpeg readiness at a glance.
- Windows installer packaging via electron-builder.

**Important:** The current upscaler is high-quality Lanczos resizing, not a neural/AI super-resolution model. Noise reduction uses FFmpeg's `hqdn3d` filter. A future AI model (for example, an appropriately licensed Real-ESRGAN integration) should be optional and should report its hardware/model requirements clearly. “Unlimited” means no product-enforced usage cap; processing speed and maximum practical resolution still depend on your PC, storage, and the chosen model/codec.

## Run the UI preview

```bash
npm install
npm run dev
```

The browser preview is for exploring the interface and adding browser-local preview clips. It does not render files. Rendering must run in the desktop shell.

## Run the Windows desktop app from source

1. Install Node.js (LTS) and FFmpeg, including `ffmpeg` and `ffprobe` on your Windows `PATH`.
2. Open a terminal in this folder and run:

   ```bash
   npm install
   npm run desktop:dev
   ```

3. In the app, add videos, select an enhancement and output folder, then choose **Render**.

If FFmpeg is installed after launching FrameForge, close and reopen the app so the engine check refreshes. The app processes one queue item at a time. Audio is copied when the input codec supports it; a source with incompatible audio may need a future audio-transcode fallback.

## Build the Windows installer

On Windows (recommended), with dependencies installed:

```bash
npm run dist:win
```

The installer is written to `release/`. Electron's native runtime download can fail in restricted/network-inspected environments; rerun the install/build on a normal Windows development network if that happens. Do not distribute a build until you have tested representative files and confirmed all bundled/runtime dependencies meet their licenses.

## Implementation

- React + TypeScript + Vite renderer
- Electron `contextIsolation` and a minimal preload bridge; no Node integration in the UI
- FFmpeg launched with argument arrays (not a shell command)
- UI prefers reduced motion and uses a Windows-native system font stack

## Roles recommendation

This is a single-user Windows desktop tool, not a library-management system. **Do not add Admin / Librarian / Staff roles to the video app.** They add account and permission complexity without a real multi-user need. Let Windows user accounts and file permissions protect local footage. If shared team workflows are added later, use only the permissions needed (for example, Owner / Editor / Viewer) and keep processing access local unless a secure server is deliberately built.

## Roadmap

1. Add automated tests for FFmpeg argument generation and queue recovery.
2. Ship an optional, separately licensed AI model with GPU detection, VRAM estimates, model downloads and fallback handling.
3. Add pause/resume, restart-on-failure, output-size estimates and a more detailed progress/ETA view.
4. Add explicit audio fallback/transcoding and subtitle/metadata preservation tests.
5. Sign Windows installers and publish checksums/releases after testing on clean Windows machines.
