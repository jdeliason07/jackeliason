"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { aspectRatio, youtubeEmbed, youtubeWatch } from "@/lib/works/media";
import { readMarks, saveMark } from "@/lib/progress";
import { signal } from "@/lib/signals";

export type Film = {
  title: string;
  youtube?: string;
  video?: string;
  captions?: string;
  poster?: string;
  posterAlt?: string;
  aspect?: string;
};

export function PlayMark() {
  return (
    <span className="play-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M8 5.2v13.6L19 12z" />
      </svg>
    </span>
  );
}

/**
 * The film: its still and a play button. Nothing from YouTube loads until someone presses play,
 * and nothing plays by itself, on arrival or after. Without the script, the still is a plain link
 * to the video.
 */
export default function Player({ film, refName }: { film: Film; refName?: string }) {
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const href = film.youtube ? youtubeWatch(film.youtube) : film.video;
  const ratio = (film.aspect && aspectRatio(film.aspect)) || "16 / 9";

  useEffect(() => {
    if (playing) (frame.current ?? video.current)?.focus({ preventScroll: true });
  }, [playing]);

  const keep = (done = false) => {
    if (!refName) return;
    const seconds = video.current?.currentTime;
    saveMark(localStorage, refName, { title: film.title, at: Date.now(), ...(seconds ? { seconds: Math.floor(seconds) } : {}), done });
  };

  function play(event: React.MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    setPlaying(true);
    if (refName) {
      signal("Episode play requested", { work: refName });
      if (film.youtube) keep();
    }
  }

  return (
    <div className="player" style={{ "--ratio": ratio } as React.CSSProperties}>
      <div className="screen">
        {!playing ? (
          <a className="still" href={href} onClick={play} aria-label={`Play ${film.title || "this episode"}`}>
            {film.poster ? (
              <Image src={film.poster} alt={film.posterAlt ?? ""} fill preload sizes="(min-width: 1280px) 1200px, 100vw" />
            ) : (
              <span className="still-title">{film.title}</span>
            )}
            <PlayMark />
          </a>
        ) : film.youtube ? (
          <iframe
            ref={frame}
            src={youtubeEmbed(film.youtube)}
            title={film.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <video
            ref={video}
            src={film.video}
            poster={film.poster}
            controls
            autoPlay
            playsInline
            preload="metadata"
            onLoadedMetadata={(event) => {
              const before = refName && readMarks(localStorage)[refName]?.seconds;
              const { duration } = event.currentTarget;
              if (before && before > 10 && before < duration - 15) event.currentTarget.currentTime = before;
            }}
            onPause={() => keep()}
            onEnded={() => keep(true)}
            onError={() => setBroken(true)}
          >
            {film.captions && <track kind="captions" src={film.captions} srcLang="en" label="English" default />}
          </video>
        )}
      </div>
      <p className="watch-link">
        {broken && <strong role="alert">The video didn’t load here. </strong>}
        <a href={href} target="_blank" rel="noopener">
          {film.youtube ? "Watch on YouTube" : "Open the video file"}
        </a>
      </p>
    </div>
  );
}
