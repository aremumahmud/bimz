"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlayIcon, PauseIcon, VolumeHighIcon, VolumeOffIcon, FullScreenIcon } from "@hugeicons/core-free-icons";
import type { ProductVideo as Video } from "@/lib/catalog";

/* Product gallery video with Bimz controls instead of the browser's own:
   a big play button in the middle, tap the picture to pause, and a slim bar
   (progress, sound, full screen) that fades away while it plays.
   `autoStart` = the shopper just picked this video: start muted (browsers only
   allow muted autoplay) and offer sound. A press of the big button plays with sound. */
export default function ProductVideo({ video, label, autoStart }: { video: Video; label: string; autoStart: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [muted, setMuted] = useState(autoStart);
  const [progress, setProgress] = useState(0);
  const [ended, setEnded] = useState(false);
  const [active, setActive] = useState(false); // pointer moved recently → show the bar
  const [started, setStarted] = useState(false); // before the first play only the big button shows

  useEffect(() => {
    const v = ref.current;
    if (!v || !autoStart) return;
    v.muted = true;
    v.play().catch(() => { /* blocked: the big play button stays */ });
  }, [autoStart]);

  // Hide the bar ~2 s after the pointer stops while playing.
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setActive(false), 2000);
    return () => clearTimeout(t);
  }, [active]);

  const play = (withSound: boolean) => {
    const v = ref.current;
    if (!v) return;
    if (withSound) { v.muted = false; setMuted(false); }
    if (v.ended) v.currentTime = 0;
    v.play().catch(() => {
      // Sound blocked by the browser: try again muted.
      v.muted = true; setMuted(true); v.play().catch(() => {});
    });
  };
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused || v.ended) play(!playing && v.currentTime === 0 ? true : !v.muted);
    else v.pause();
  };
  const toggleMute = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (v.paused) play(!v.muted);
  };
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const v = ref.current;
    if (!v || !Number.isFinite(v.duration)) return;
    const r = e.currentTarget.getBoundingClientRect();
    v.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * v.duration;
  };
  const fullScreen = () => {
    const v = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    const el = wrap.current;
    if (!v || !el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen?.(); // iPhone Safari
  };

  const showBar = started && (!playing || active || muted);

  return (
    <div
      ref={wrap}
      className={`v5-vid${playing ? " is-playing" : ""}${showBar ? " show-bar" : ""}`}
      onPointerMove={() => setActive(true)}
    >
      <video
        ref={ref}
        className="v5-pd-video"
        playsInline
        muted={muted}
        preload="metadata"
        poster={video.poster}
        aria-label={label}
        onClick={toggle}
        onPlay={() => { setPlaying(true); setEnded(false); setStarted(true); }}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setEnded(true); }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onTimeUpdate={(e) => { const v = e.currentTarget; setProgress(v.duration ? v.currentTime / v.duration : 0); }}
      >
        {video.sources.map((s) => <source key={s.url} src={s.url} type={s.type} />)}
      </video>

      {!playing ? (
        <button type="button" className="v5-vid-play" onClick={toggle} aria-label={ended ? "Play again" : "Play video"}>
          <HugeiconsIcon icon={PlayIcon} size={30} strokeWidth={2} />
        </button>
      ) : waiting ? (
        <span className="v5-vid-wait" aria-hidden="true" />
      ) : null}

      <div className="v5-vid-bar">
        <button type="button" className="v5-vid-btn" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          <HugeiconsIcon icon={playing ? PauseIcon : PlayIcon} size={18} strokeWidth={2} />
        </button>
        <div
          className="v5-vid-track"
          role="slider"
          aria-label="Video progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          tabIndex={0}
          onPointerDown={seek}
          onKeyDown={(e) => {
            const v = ref.current;
            if (!v || !Number.isFinite(v.duration)) return;
            if (e.key === "ArrowRight") v.currentTime = Math.min(v.duration, v.currentTime + 5);
            if (e.key === "ArrowLeft") v.currentTime = Math.max(0, v.currentTime - 5);
          }}
        >
          <span style={{ width: `${progress * 100}%` }} />
        </div>
        <button type="button" className={`v5-vid-btn${muted && playing ? " v5-vid-sound" : ""}`} onClick={toggleMute} aria-label={muted ? "Turn sound on" : "Mute"}>
          <HugeiconsIcon icon={muted ? VolumeOffIcon : VolumeHighIcon} size={18} strokeWidth={2} />
          {muted && playing ? <em>Tap for sound</em> : null}
        </button>
        <button type="button" className="v5-vid-btn" onClick={fullScreen} aria-label="Full screen">
          <HugeiconsIcon icon={FullScreenIcon} size={18} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
