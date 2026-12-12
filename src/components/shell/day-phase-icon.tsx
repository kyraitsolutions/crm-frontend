import { useId } from "react";

import type { TDayPhase } from "./kyra-topbar";

/**
 * The greeting's time-of-day icon: small filled glyphs with a soft gradient, in the same
 * colours as the top-bar glow. Dawn: sun rising over the horizon · Morning / Afternoon: sun
 * · Evening: sun setting · Night: crescent moon with stars. Decorative (aria-hidden).
 */

const COLOURS: Record<TDayPhase, [string, string, string]> = {
  // [gradient start, gradient end, rays / horizon]
  dawn: ["#FDBA74", "#F472B6", "#FB923C"],
  morning: ["#FDE047", "#F59E0B", "#F59E0B"],
  afternoon: ["#FBBF24", "#F97316", "#F59E0B"],
  evening: ["#FB923C", "#E11D48", "#F97316"],
  night: ["#C7D2FE", "#6366F1", "#A5B4FC"],
};

export function DayPhaseIcon({ phase, className }: { phase: TDayPhase; className?: string }) {
  const id = useId().replace(/:/g, "");
  const [from, to, accent] = COLOURS[phase];
  const fill = `url(#${id})`;

  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false" data-phase={phase}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>

      {(phase === "morning" || phase === "afternoon") && (
        <>
          <g stroke={accent} strokeWidth="2" strokeLinecap="round">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line key={deg} x1="12" y1="2.5" x2="12" y2="4.5" transform={`rotate(${deg} 12 12)`} />
            ))}
          </g>
          <circle cx="12" cy="12" r="5.25" fill={fill} />
        </>
      )}

      {(phase === "dawn" || phase === "evening") && (
        <>
          <g stroke={accent} strokeWidth="2" strokeLinecap="round">
            <line x1="12" y1="3" x2="12" y2="5.5" />
            <line x1="4.9" y1="6.9" x2="6.6" y2="8.6" />
            <line x1="19.1" y1="6.9" x2="17.4" y2="8.6" />
          </g>
          <path d="M5.5 17.5a6.5 6.5 0 0 1 13 0Z" fill={fill} />
          <line x1="2.5" y1="17.5" x2="21.5" y2="17.5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <line x1="7" y1="21" x2="17" y2="21" stroke={accent} strokeWidth="2" strokeLinecap="round" opacity="0.45" />
        </>
      )}

      {phase === "night" && (
        <>
          <path d="M19.5 14.8A8.2 8.2 0 1 1 9.2 4.5a6.6 6.6 0 0 0 10.3 10.3Z" fill={fill} />
          <path d="M18 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7Z" fill={accent} />
          <path d="M21 9.5l.4.9.9.4-.9.4-.4.9-.4-.9-.9-.4.9-.4Z" fill={accent} opacity="0.8" />
        </>
      )}
    </svg>
  );
}
