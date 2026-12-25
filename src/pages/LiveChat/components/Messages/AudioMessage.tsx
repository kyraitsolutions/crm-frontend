import { Mic, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import type { TMessage } from "../../types/message.type";
import { formatDuration, mediaSrc } from "../../utils/media.utils";

const SPEEDS = [1, 1.5, 2] as const;

/**
 * A voice note or audio file, like WhatsApp: round play button, a seek bar, the time, and a
 * speed button (1× · 1.5× · 2×). Only one plays at a time across the chat.
 */
const AudioMessage = ({ message }: { message: TMessage }) => {
  const accountId = useAuthStore((state) => state.accountId);
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [failed, setFailed] = useState(false);

  const audio = message.type === "audio" ? (message.media?.audio as (typeof message.media.audio & { voice?: boolean }) | undefined) : undefined;
  const src = mediaSrc(accountId, audio);

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed;
  }, [speed]);

  if (message.type !== "audio" || !src) return null;

  const toggle = async () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      // Pause any other voice note that is playing.
      document.querySelectorAll<HTMLAudioElement>("audio[data-ky-voice]").forEach((other) => other !== el && other.pause());
      try {
        await el.play();
      } catch {
        setFailed(true);
      }
    } else el.pause();
  };

  const isVoice = audio?.voice !== false;
  const progress = duration ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <div className="flex w-[min(300px,64vw)] items-center gap-2.5 py-1">
      <span className={cn("relative grid size-10 shrink-0 place-items-center rounded-full", isVoice ? "bg-[var(--ky-chat-quote)] text-white" : "bg-[var(--ky-chat-card)] text-[var(--ky-chat-meta)]")}>
        <Mic className="size-5" aria-hidden />
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={failed}
        aria-label={playing ? "Pause" : "Play"}
        className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--ky-chat-meta)] hover:text-[var(--ky-chat-text)] disabled:opacity-40"
      >
        {playing ? <Pause className="size-5 fill-current" aria-hidden /> : <Play className="ml-0.5 size-5 fill-current" aria-hidden />}
      </button>
      <div className="min-w-0 flex-1">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={current}
          disabled={!duration}
          aria-label="Seek"
          onChange={(e) => {
            const t = Number(e.target.value);
            if (ref.current) ref.current.currentTime = t;
            setCurrent(t);
          }}
          className="ky-voice-range block h-1 w-full cursor-pointer appearance-none rounded-full"
          style={{ background: `linear-gradient(to right, var(--ky-chat-quote) ${progress}%, var(--ky-chat-border) ${progress}%)` }}
        />
        <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--ky-chat-meta)] tabular-nums">
          <span>{failed ? "Can't play this file" : formatDuration(playing || current ? current : duration)}</span>
          <button
            type="button"
            onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
            aria-label={`Playback speed ${speed}×`}
            className="rounded-full bg-[var(--ky-chat-card)] px-1.5 py-px font-semibold text-[var(--ky-chat-meta)] hover:text-[var(--ky-chat-text)]"
          >
            {speed}×
          </button>
        </div>
      </div>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        data-ky-voice
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onError={() => setFailed(true)}
        className="hidden"
      />
    </div>
  );
};

export default AudioMessage;
