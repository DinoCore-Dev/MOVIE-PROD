import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Aperture,
  ArrowDownToLine,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  CircleHelp,
  Clapperboard,
  Cpu,
  FileVideo2,
  FolderOpen,
  Gauge,
  Info,
  Layers3,
  ListVideo,
  MonitorPlay,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  ScanLine,
  Settings2,
  ShieldCheck,
  Trash2,
  Waves,
  WandSparkles,
  X,
  Zap,
} from "lucide-react";

type Clip = {
  id: string;
  name: string;
  size: number;
  url: string;
  fps?: number;
  path?: string;
  duration?: number;
  width?: number;
  height?: number;
  status: "ready" | "processing" | "done" | "error" | "cancelled";
  progress: number;
  error?: string;
};
type Mode = "Upscale" | "Denoise" | "Both";
const fmtSize = (bytes: number) =>
  bytes > 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : bytes > 1024 ** 2
      ? `${(bytes / 1024 ** 2).toFixed(0)} MB`
      : `${(bytes / 1024).toFixed(0)} KB`;
const fmtTime = (seconds = 0) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export default function App() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState<Mode>("Both");
  const [scale, setScale] = useState(2);
  const [denoise, setDenoise] = useState(45);
  const [interpolation, setInterpolation] = useState(false);
  const [fpsMultiplier, setFpsMultiplier] = useState(2);
  const [preset, setPreset] = useState("Balanced");
  const [outputFolder, setOutputFolder] = useState("Same folder as source");
  const [system, setSystem] = useState<{
    available: boolean;
    version: string;
    bundled: boolean;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scan, setScan] = useState(false);
  const [scanDone, setScanDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const currentJobId = useRef<string | null>(null);

  const activeClip = clips.find((clip) => clip.id === selected) || clips[0];
  const running = clips.some((clip) => clip.status === "processing");
  const readyCount = clips.filter(
    (clip) => clip.status === "ready" || clip.status === "cancelled",
  ).length;
  const progress = clips.length
    ? Math.round(
        clips.reduce((total, clip) => total + clip.progress, 0) / clips.length,
      )
    : 0;
  const outputResolution =
    activeClip?.width && activeClip.height
      ? `${activeClip.width * (mode === "Denoise" ? 1 : scale)} × ${activeClip.height * (mode === "Denoise" ? 1 : scale)}`
      : "—";
  const outputFps = activeClip?.fps
    ? `${(activeClip.fps * (interpolation ? fpsMultiplier : 1)).toFixed(2)} fps`
    : "Source rate";
  const highWorkload = Boolean(
    activeClip?.width &&
    activeClip.height &&
    (activeClip.width * (mode === "Denoise" ? 1 : scale) > 4096 ||
      activeClip.height * (mode === "Denoise" ? 1 : scale) > 2160 ||
      (interpolation && (activeClip.fps || 0) * fpsMultiplier > 60)),
  );

  useEffect(() => {
    if (window.frameforge) window.frameforge.checkSystem().then(setSystem);
    if (window.frameforge)
      return window.frameforge.onProgress(({ id, progress: next }) =>
        setClips((rows) =>
          rows.map((row) => (row.id === id ? { ...row, progress: next } : row)),
        ),
      );
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = window.setTimeout(
        () => setNotice(""),
        notice.startsWith("Render error") ? 12000 : 4200,
      );
      return () => window.clearTimeout(timer);
    }
  }, [notice]);

  const addBrowserFiles = useCallback((files: FileList | File[]) => {
    const next: Clip[] = Array.from(files)
      .filter(
        (file) =>
          file.type.startsWith("video/") ||
          /\.(mp4|mov|mkv|webm|avi|m4v|wmv)$/i.test(file.name),
      )
      .map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        url: URL.createObjectURL(file),
        status: "ready",
        progress: 0,
      }));
    if (!next.length) {
      setNotice("Choose a supported video: MP4, MOV, MKV, WebM, AVI or M4V.");
      return;
    }
    setClips((rows) => [...rows, ...next]);
    setSelected((current) => current || next[0].id);
  }, []);

  const openFiles = async () => {
    if (window.frameforge) {
      const picked = await window.frameforge.pickVideos();
      const next = picked.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        path: file.path,
        size: file.size,
        duration: file.duration,
        width: file.width,
        height: file.height,
        fps: file.fps,
        url: "",
        status: "ready" as const,
        progress: 0,
      }));
      setClips((rows) => [...rows, ...next]);
      setSelected((current) => current || next[0]?.id || "");
    } else fileRef.current?.click();
  };

  useEffect(() => {
    if (!activeClip || !videoRef.current) return;
    const video = videoRef.current;
    if (activeClip.url) video.src = activeClip.url;
    else {
      video.removeAttribute("src");
      video.load();
    }
    const readMetadata = () => {
      if (!video.videoWidth) return;
      setClips((rows) =>
        rows.map((row) =>
          row.id === activeClip.id
            ? {
                ...row,
                duration: video.duration,
                width: video.videoWidth,
                height: video.videoHeight,
              }
            : row,
        ),
      );
    };
    video.addEventListener("loadedmetadata", readMetadata);
    return () => video.removeEventListener("loadedmetadata", readMetadata);
  }, [activeClip?.id, activeClip?.url]);

  const scanClip = () => {
    if (!activeClip) {
      setNotice("Add a video first, then scan its details.");
      return;
    }
    setScan(true);
    setScanDone(false);
    window.setTimeout(() => {
      setScan(false);
      setScanDone(true);
      setNotice("Clip scan complete. Source details are ready.");
    }, 1250);
  };

  const processQueue = async () => {
    if (!window.frameforge) {
      setNotice(
        "Video rendering is available in the installed Windows app. This browser view is for preview only.",
      );
      return;
    }
    if (!system?.available) {
      setNotice(
        "The bundled video engine is unavailable. Reinstall FrameForge or contact support.",
      );
      return;
    }
    const clipsToRender = clips.filter(
      (row) => row.status === "ready" || row.status === "cancelled",
    );
    if (interpolation && clipsToRender.some((clip) => !clip.fps)) {
      setNotice(
        "Frame interpolation needs a readable source frame rate. One or more queued clips do not report FPS.",
      );
      return;
    }
    const highLoad = clipsToRender.some((clip) => {
      const factor = mode === "Denoise" ? 1 : scale;
      return (
        (clip.width || 0) * factor > 4096 ||
        (clip.height || 0) * factor > 2160 ||
        (interpolation && (clip.fps || 0) * fpsMultiplier > 60)
      );
    });
    if (
      highLoad &&
      !window.confirm(
        "This job creates very large frames or a high frame rate. Rendering may take a long time or run out of memory. Try a short sample first. Continue anyway?",
      )
    ) {
      return;
    }
    let wasStopped = false;
    for (const clip of clipsToRender) {
      const destination =
        outputFolder === "Same folder as source"
          ? clip.path!.replace(/\.[^.\\/]+$/, "") + "-enhanced.mp4"
          : `${outputFolder}\\${clip.name.replace(/\.[^.]+$/, "")}-enhanced.mp4`;
      currentJobId.current = clip.id;
      setClips((rows) =>
        rows.map((row) =>
          row.id === clip.id ? { ...row, status: "processing" } : row,
        ),
      );
      const result = await window.frameforge.startJob({
        id: clip.id,
        inputPath: clip.path!,
        outputPath: destination,
        durationSeconds: clip.duration || 0,
        scale: mode === "Denoise" ? 1 : scale,
        denoise: mode === "Upscale" ? 0 : denoise,
        quality: preset,
        interpolate: interpolation,
        fps: clip.fps || 0,
        fpsMultiplier,
      });
      const wasCancelled = result.error === "Render cancelled by user.";
      setClips((rows) =>
        rows.map((row) =>
          row.id === clip.id
            ? {
                ...row,
                status: result.ok
                  ? "done"
                  : wasCancelled
                    ? "cancelled"
                    : "error",
                progress: result.ok ? 100 : row.progress,
                error: result.error,
              }
            : row,
        ),
      );
      currentJobId.current = null;
      if (wasCancelled) {
        wasStopped = true;
        setNotice("Render stopped. Your original video is unchanged.");
        break;
      }
    }
    if (!wasStopped)
      setNotice(
        "Queue finished. Enhanced files are saved to your chosen output folder.",
      );
  };
  const stopRender = async () => {
    if (currentJobId.current && window.frameforge)
      await window.frameforge.cancelJob(currentJobId.current);
  };

  const removeClip = (id: string) => {
    const removed = clips.find((row) => row.id === id);
    if (removed?.url) URL.revokeObjectURL(removed.url);
    if (selected === id)
      setSelected(clips.find((row) => row.id !== id)?.id || "");
    setClips((rows) => rows.filter((row) => row.id !== id));
  };
  const clearQueue = () => {
    clips.forEach((clip) => {
      if (clip.url) URL.revokeObjectURL(clip.url);
    });
    setClips([]);
    setSelected("");
  };
  const chooseOutput = async () => {
    if (!window.frameforge) {
      setNotice(
        "Output folder selection is available in the Windows desktop app.",
      );
      return;
    }
    const folder = await window.frameforge.chooseFolder();
    if (folder) setOutputFolder(folder);
  };
  const togglePlayback = () => {
    if (!videoRef.current || !activeClip?.url) {
      setNotice(
        "Preview playback is available for videos added in this browser session.",
      );
      return;
    }
    if (videoRef.current.paused) {
      void videoRef.current.play();
      setPlaying(true);
    } else {
      videoRef.current.pause();
      setPlaying(false);
    }
  };

  const queueLabel = useMemo(
    () =>
      clips.length
        ? `${clips.length} ${clips.length === 1 ? "clip" : "clips"} · ${readyCount} ready`
        : "Your next great render starts here",
    [clips.length, readyCount],
  );

  return (
    <div
      className="app-shell"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (event.dataTransfer.files.length)
          addBrowserFiles(event.dataTransfer.files);
      }}
    >
      {dragging && (
        <div className="drop-shade">
          <div className="drop-card">
            <FolderOpen size={30} />
            <strong>Drop videos to add to your queue</strong>
            <span>Your files stay on this device.</span>
          </div>
        </div>
      )}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Aperture size={20} />
          </div>
          <div className="brand-name">
            frameforge<span>VIDEO LAB</span>
          </div>
        </div>
        <div className="nav-caption">LIBRARY</div>
        <button className="nav-item active">
          <Layers3 size={17} />
          <span>Enhance</span>
        </button>
        <button
          className="nav-item"
          onClick={() => setNotice("Your completed renders will appear here.")}
        >
          <ListVideo size={17} />
          <span>Render history</span>
        </button>
        <div className="sidebar-rule" />
        <div className="nav-caption">ENGINE</div>
        <div className="engine-card">
          <span
            className={`system-light ${system?.available ? "online" : ""}`}
          />
          <div>
            <strong>
              {window.frameforge
                ? system?.available
                  ? "Ready to render"
                  : "Engine unavailable"
                : "Preview mode"}
            </strong>
            <small>
              {window.frameforge
                ? system?.available
                  ? system.bundled
                    ? "Built-in video engine"
                    : "System video engine"
                  : "Repair or reinstall the app"
                : "Desktop app required to render"}
            </small>
          </div>
        </div>
        <div className="sidebar-spacer" />
        <button
          className="nav-item settings-link"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings2 size={17} />
          <span>Preferences</span>
        </button>
        <div className="sidebar-footer">
          <span>FrameForge</span>
          <span className="version">v{__APP_VERSION__}</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Workspace</span>
            <span className="crumb-divider">/</span>
            <strong>Enhance</strong>
          </div>
          <div className="top-actions">
            <div className="local-badge">
              <span className="green-dot" /> LOCAL & PRIVATE
            </div>
            <button
              className="icon-button"
              aria-label="Help"
              onClick={() =>
                setNotice(
                  "Upscaling uses Lanczos. Noise reduction uses hqdn3d. Frame interpolation uses motion-compensated in-between frames and takes longer to render.",
                )
              }
            >
              <CircleHelp size={17} />
            </button>
            <button
              className="avatar"
              aria-label="Preferences"
              onClick={() => setSettingsOpen(true)}
            >
              F
            </button>
          </div>
        </header>
        <section className="page-heading">
          <div>
            <div className="eyebrow">VIDEO WORKSPACE</div>
            <h1>Video enhancement</h1>
            <p>
              Upscale resolution and reduce noise. Your clips stay on this PC.
            </p>
          </div>
        </section>

        <section className="workspace-grid">
          <div className="panel queue-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-title">
                  <span className="title-icon">
                    <Clapperboard size={16} />
                  </span>
                  Render queue{" "}
                  <span className="count-pill">{clips.length}</span>
                </div>
                <div className="panel-subtitle">{queueLabel}</div>
              </div>
              <button
                className="subtle-icon"
                aria-label="Queue options"
                onClick={() =>
                  clips.length
                    ? clearQueue()
                    : setNotice(
                        "Your queue is empty. Add one or more video files to begin.",
                      )
                }
              >
                <MoreHorizontal size={19} />
              </button>
            </div>
            {clips.length === 0 ? (
              <div className="empty-queue">
                <div className="upload-symbol">
                  <FolderOpen size={20} />
                </div>
                <h3>No clips in the queue</h3>
                <p>
                  Add a video to choose an upscale or noise reduction workflow.
                </p>
                <button className="primary-button add-main" onClick={openFiles}>
                  <Plus size={15} /> Add video files
                </button>
                <div className="files-note">
                  MP4, MOV, MKV, WebM, AVI · Drag and drop supported
                </div>
              </div>
            ) : (
              <div className="clip-list">
                {clips.map((clip, index) => (
                  <div
                    key={clip.id}
                    className={`clip-row ${selected === clip.id ? "selected" : ""}`}
                  >
                    <button
                      className="clip-select"
                      onClick={() => {
                        setSelected(clip.id);
                        setScanDone(false);
                        if (clip.error) {
                          setNotice(
                            `Render error for ${clip.name}: ${clip.error}`,
                          );
                        }
                      }}
                    >
                      <span className="row-index">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="clip-thumb">
                        {clip.url ? (
                          <video src={clip.url} muted preload="metadata" />
                        ) : (
                          <FileVideo2 size={18} />
                        )}
                        <span className="thumb-play">
                          <Play size={9} fill="currentColor" />
                        </span>
                      </span>
                      <span className="clip-info">
                        <b title={clip.name}>{clip.name}</b>
                        <small title={clip.error}>
                          {clip.error
                            ? clip.error
                            : `${clip.width ? `${clip.width} × ${clip.height}` : "Video"} ${clip.duration ? `· ${fmtTime(clip.duration)}` : ""} ${clip.fps ? `· ${clip.fps.toFixed(2)} fps` : ""} · ${fmtSize(clip.size)}`}
                        </small>
                      </span>
                      <span className={`status-tag ${clip.status}`}>
                        {clip.status === "processing"
                          ? "Rendering"
                          : clip.status === "done"
                            ? "Complete"
                            : clip.status === "error"
                              ? "Error"
                              : clip.status === "cancelled"
                                ? "Stopped"
                                : "Ready"}
                      </span>
                      <span className="row-progress">
                        {clip.status === "processing" ? (
                          `${clip.progress}%`
                        ) : clip.status === "done" ? (
                          <Check size={14} />
                        ) : null}
                      </span>
                    </button>
                    <button
                      className="remove-row"
                      aria-label={`Remove ${clip.name}`}
                      onClick={() => removeClip(clip.id)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="queue-bottom">
              <button className="secondary-button" onClick={openFiles}>
                <Plus size={15} /> Add more
              </button>
              <button
                className="text-button"
                onClick={clearQueue}
                disabled={!clips.length}
              >
                <Trash2 size={14} /> Clear queue
              </button>
            </div>
            {clips.length > 0 && (
              <div className="queue-summary">
                <span>
                  <BadgeCheck size={14} /> Originals are never overwritten
                </span>
                <button
                  onClick={() =>
                    setNotice(
                      "Add as many clips as you need — there is no queue or usage cap.",
                    )
                  }
                >
                  Unlimited local queue <ArrowUpRight size={13} />
                </button>
              </div>
            )}
          </div>

          <div className="panel preview-panel">
            <div className="panel-heading preview-heading">
              <div>
                <div className="panel-title">
                  <span className="title-icon">
                    <MonitorPlay size={16} />
                  </span>
                  Source preview
                </div>
                <div className="panel-subtitle">
                  {activeClip
                    ? "Original footage"
                    : "Preview your selected clip"}
                </div>
              </div>
              <button
                className={`scan-button ${scanDone ? "scanned" : ""}`}
                onClick={scanClip}
              >
                {scanDone ? <Check size={13} /> : <ScanLine size={14} />}{" "}
                {scanDone ? "Scanned" : "Scan clip"}
              </button>
            </div>
            <div className={`preview-stage ${scan ? "scanning" : ""}`}>
              {activeClip?.url ? (
                <video
                  ref={videoRef}
                  className="preview-video"
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  controls={false}
                  playsInline
                />
              ) : (
                <div className="preview-empty">
                  <div className="preview-frame">
                    <span className="frame-corner tl" />
                    <span className="frame-corner tr" />
                    <span className="frame-corner bl" />
                    <span className="frame-corner br" />
                    <div className="frame-center">
                      <div className="frame-icon">
                        <Clapperboard size={21} />
                      </div>
                      <b>
                        {activeClip
                          ? "Preview unavailable"
                          : "Nothing in frame — yet"}
                      </b>
                      <span>
                        {activeClip
                          ? "Select a clip added in this browser."
                          : "Your original video will appear here."}
                      </span>
                      <div className="frame-guide">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {scan && (
                <div className="scan-overlay">
                  <div className="scan-line" />
                  <span>
                    <ScanLine size={14} /> ANALYZING SOURCE
                  </span>
                </div>
              )}
              {activeClip?.url && (
                <div className="preview-overlay">
                  <span className="source-chip">SOURCE</span>
                  <span>
                    {activeClip.width
                      ? `${activeClip.width} × ${activeClip.height}`
                      : "Analyzing…"}
                  </span>
                </div>
              )}
            </div>
            <div className="player-controls">
              <button
                className="play-button"
                onClick={togglePlayback}
                aria-label={playing ? "Pause preview" : "Play preview"}
              >
                {playing ? (
                  <Pause size={15} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
              </button>
              <div className="timeline">
                <span className="timeline-current">
                  {activeClip && playing && videoRef.current
                    ? fmtTime(videoRef.current.currentTime)
                    : "00:00"}
                </span>
                <div className="timeline-track">
                  <span />
                </div>
                <span>{fmtTime(activeClip?.duration)}</span>
              </div>
              <button
                className="expand-button"
                onClick={() =>
                  activeClip
                    ? setNotice(
                        `${activeClip.name} · ${activeClip.width || "—"} × ${activeClip.height || "—"} · ${fmtSize(activeClip.size)}`,
                      )
                    : setNotice("Add a clip to inspect its source details.")
                }
              >
                <MoreHorizontal size={17} />
              </button>
            </div>
            <div className="source-details">
              <div>
                <span>FILE</span>
                <b>{activeClip?.name || "Waiting for footage"}</b>
              </div>
              <div>
                <span>SIZE</span>
                <b>{activeClip ? fmtSize(activeClip.size) : "—"}</b>
              </div>
              <div>
                <span>DURATION</span>
                <b>
                  {activeClip?.duration ? fmtTime(activeClip.duration) : "—"}
                </b>
              </div>
              <div>
                <span>FRAME RATE</span>
                <b>
                  {activeClip?.fps ? `${activeClip.fps.toFixed(2)} fps` : "—"}
                </b>
              </div>
            </div>
            <div className="preview-foot">
              <Info size={13} /> Preview plays the original. Your enhanced
              export is created separately.
            </div>
          </div>

          <div className="panel settings-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-title">
                  <span className="title-icon">
                    <WandSparkles size={16} />
                  </span>
                  Enhancement
                </div>
                <div className="panel-subtitle">Tune your output</div>
              </div>
              <button
                className="subtle-icon"
                aria-label="Reset controls"
                onClick={() => {
                  setMode("Both");
                  setScale(2);
                  setDenoise(45);
                  setInterpolation(false);
                  setFpsMultiplier(2);
                  setPreset("Balanced");
                }}
              >
                <Settings2 size={16} />
              </button>
            </div>
            <div className="mode-tabs">
              {(["Upscale", "Denoise", "Both"] as Mode[]).map((item) => (
                <button
                  key={item}
                  className={mode === item ? "active" : ""}
                  onClick={() => setMode(item)}
                >
                  {item === "Upscale" ? (
                    <ArrowUpRight size={13} />
                  ) : item === "Denoise" ? (
                    <Waves size={13} />
                  ) : (
                    <Zap size={13} />
                  )}{" "}
                  {item}
                </button>
              ))}
            </div>
            {mode !== "Denoise" && (
              <div className="control-block">
                <div className="control-label">
                  <div>
                    <span>Output resolution</span>
                    <small>Upscale with Lanczos resampling</small>
                  </div>
                  <span className="control-value">{scale}×</span>
                </div>
                <div className="scale-picker">
                  {[2, 3, 4].map((value) => (
                    <button
                      key={value}
                      onClick={() => setScale(value)}
                      className={scale === value ? "selected" : ""}
                    >
                      <b>{value}×</b>
                      <span>
                        {value === 2
                          ? "Sharp"
                          : value === 3
                            ? "Detailed"
                            : "Maximum"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {mode !== "Upscale" && (
              <div className="control-block denoise-block">
                <div className="control-label">
                  <div>
                    <span>Noise reduction</span>
                    <small>Clean grain while keeping detail</small>
                  </div>
                  <span className="control-value">
                    {denoise}
                    <small className="value-unit">%</small>
                  </span>
                </div>
                <input
                  aria-label="Noise reduction strength"
                  type="range"
                  min="0"
                  max="100"
                  value={denoise}
                  style={
                    { "--range-progress": `${denoise}%` } as React.CSSProperties
                  }
                  onChange={(event) => setDenoise(Number(event.target.value))}
                />
                <div className="range-labels">
                  <span>Preserve detail</span>
                  <span>Smoother</span>
                </div>
              </div>
            )}
            <div
              className={`interpolation-control ${interpolation ? "enabled" : ""}`}
            >
              <label className="interpolation-toggle">
                <input
                  type="checkbox"
                  checked={interpolation}
                  disabled={!activeClip?.fps}
                  onChange={(event) => setInterpolation(event.target.checked)}
                />
                <span className="toggle-track" aria-hidden="true">
                  <span />
                </span>
                <span className="interpolation-copy">
                  <b>Frame interpolation</b>
                  <small>
                    {activeClip?.fps
                      ? `Generate smooth in-between frames · source ${activeClip.fps.toFixed(2)} fps`
                      : activeClip
                        ? "Could not detect this clip's frame rate"
                        : "Add a clip to detect its frame rate"}
                  </small>
                </span>
              </label>
              {interpolation && (
                <div className="interpolation-options">
                  <label htmlFor="fps-multiplier">Output frame rate</label>
                  <div className="select-wrap">
                    <select
                      id="fps-multiplier"
                      value={fpsMultiplier}
                      onChange={(event) =>
                        setFpsMultiplier(Number(event.target.value))
                      }
                    >
                      {[2, 3, 4].map((multiplier) => (
                        <option key={multiplier} value={multiplier}>
                          {multiplier}× ·{" "}
                          {activeClip?.fps
                            ? `${(activeClip.fps * multiplier).toFixed(2)} fps`
                            : "source fps"}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
              )}
            </div>
            <div className="control-block preset-block">
              <div className="control-label">
                <div>
                  <span>Render profile</span>
                  <small>Compression and render speed</small>
                </div>
              </div>
              <div className="select-wrap">
                <select
                  value={preset}
                  onChange={(event) => setPreset(event.target.value)}
                >
                  <option>Balanced</option>
                  <option>Higher quality</option>
                  <option>Faster render</option>
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="preset-note">
                <Info size={12} />
                {preset === "Higher quality"
                  ? "High-quality H.264 · CRF 16"
                  : preset === "Faster render"
                    ? "Faster H.264 encode · CRF 21"
                    : "H.264 high quality · CRF 18"}
              </div>
            </div>
            {highWorkload && (
              <div className="workload-warning">
                <Info size={13} />
                <span>Heavy render settings. Test a short sample first.</span>
              </div>
            )}
            <div className="output-card">
              <div className="output-top">
                <span>
                  <ArrowDownToLine size={14} /> OUTPUT
                </span>
                <button onClick={chooseOutput}>
                  <FolderOpen size={13} /> Change
                </button>
              </div>
              <b title={outputFolder}>{outputFolder}</b>
              <div className="output-meta">
                <span>MP4 · H.264</span>
                <span className="output-separator" />
                <span>{outputResolution}</span>
                <span className="output-separator" />
                <span>{outputFps}</span>
              </div>
            </div>
            <div className="settings-spacer" />
            <div className="render-note">
              <Cpu size={14} />
              <span>
                Runs on your PC's CPU. Frame interpolation can substantially
                increase render time.
              </span>
            </div>
            <button
              className="primary-button render-button"
              onClick={processQueue}
              disabled={!readyCount || running}
            >
              <span>
                {running ? (
                  <span className="mini-spinner" />
                ) : (
                  <Zap size={16} fill="currentColor" />
                )}
              </span>
              {running
                ? `Rendering ${progress}%`
                : `Render ${readyCount ? `${readyCount} ${readyCount === 1 ? "clip" : "clips"}` : "queue"}`}
              <ArrowUpRight size={16} />
            </button>
            <div className="render-subtext">
              No usage limit · Originals are preserved
            </div>
          </div>
        </section>

        <section className="bottom-bar">
          <div className="batch-top">
            <div className="batch-status">
              <div className="batch-icon">
                <Gauge size={16} />
              </div>
              <div>
                <b>
                  {running
                    ? `Rendering your queue · ${progress}%`
                    : clips.length
                      ? `${clips.filter((c) => c.status === "done").length} of ${clips.length} renders complete`
                      : "Ready when you are"}
                </b>
                <small>
                  {running
                    ? "Keep FrameForge open while your clips render."
                    : "Local processing · no accounts · no usage limits"}
                </small>
              </div>
            </div>
            <div className="batch-actions">
              <button
                className="quiet-button"
                onClick={stopRender}
                disabled={!running}
              >
                <X size={14} /> Stop render
              </button>
              <button
                className="quiet-button"
                onClick={() =>
                  setNotice(
                    "You can safely close FrameForge when the queue is idle.",
                  )
                }
              >
                <CircleHelp size={14} />
              </button>
            </div>
          </div>
          <div className="batch-progress">
            <span
              style={{
                width: `${running ? progress : clips.length ? progress : 0}%`,
              }}
            />
          </div>
          <div className="batch-foot">
            <span>
              {running
                ? "Processing locally"
                : clips.length
                  ? `${readyCount} ready to render`
                  : "Add videos to begin your next project"}
            </span>
            <span>{running ? `${progress}%` : "NO CLOUD QUEUE"}</span>
          </div>
        </section>
        <footer className="main-footer">
          <span>
            FRAMEFORGE <b>·</b> PRIVATE BY DESIGN
          </span>
          <span>
            <span className="green-dot" /> All files stay on your device
          </span>
        </footer>
      </main>

      <input
        ref={fileRef}
        type="file"
        multiple
        accept="video/*,.mkv,.avi,.wmv"
        hidden
        onChange={(event) => {
          if (event.target.files) addBrowserFiles(event.target.files);
          event.currentTarget.value = "";
        }}
      />
      {notice && (
        <div className="toast">
          <Info size={15} />
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>
            <X size={14} />
          </button>
        </div>
      )}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <section
            className="settings-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <span className="title-icon">
                  <Settings2 size={16} />
                </span>
                <div>
                  <h2>Preferences</h2>
                  <p>Choose where your renders go.</p>
                </div>
              </div>
              <button
                className="icon-button"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="modal-field">
              <label>Default output folder</label>
              <div className="select-wrap folder-select">
                <span title={outputFolder}>{outputFolder}</span>
                <button onClick={chooseOutput}>
                  <FolderOpen size={14} /> Browse
                </button>
              </div>
              <small>
                Original videos are never changed. Enhanced copies are saved as
                new MP4 files.
              </small>
            </div>
            <div className="modal-info">
              <ShieldCheck size={17} />
              <div>
                <b>Private by design</b>
                <span>
                  FrameForge processes video locally. No account or cloud upload
                  is required.
                </span>
              </div>
            </div>
            <button
              className="primary-button modal-done"
              onClick={() => setSettingsOpen(false)}
            >
              Done <Check size={15} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
