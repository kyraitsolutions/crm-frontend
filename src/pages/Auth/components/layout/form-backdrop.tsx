import { memo } from "react";

/** Quiet backdrop behind the form: dot grid + two rings, faded toward the edges. One static SVG. */
export const FormBackdrop = memo(() => (
  <div
    aria-hidden
    className="pointer-events-none absolute inset-0 overflow-hidden"
    style={{
      backgroundImage:
        "radial-gradient(60% 45% at 100% 0%, color-mix(in srgb, var(--ky-brand-500) 12%, transparent) 0%, transparent 70%)," +
        "radial-gradient(55% 45% at 0% 100%, color-mix(in srgb, var(--ky-brand-400) 9%, transparent) 0%, transparent 70%)," +
        "radial-gradient(40% 30% at 15% 10%, color-mix(in srgb, #6366F1 6%, transparent) 0%, transparent 70%)",
    }}
  >
    <svg
      className="absolute inset-0 size-full text-ky-text opacity-[0.07]"
      style={{ maskImage: "radial-gradient(ellipse 70% 60% at 50% 45%, transparent 35%, #000 85%)" }}
    >
      <defs>
        <pattern id="ky-auth-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.2" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ky-auth-dots)" />
    </svg>
    <svg
      className="absolute -right-24 -top-24 size-[360px] text-ky-primary opacity-[0.14]"
      viewBox="0 0 360 360"
      fill="none"
    >
      <circle cx="180" cy="180" r="120" stroke="currentColor" strokeWidth="1" />
      <circle cx="180" cy="180" r="170" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
    </svg>
    <svg
      className="absolute -bottom-28 -left-28 size-[320px] text-ky-primary opacity-[0.1]"
      viewBox="0 0 320 320"
      fill="none"
    >
      <circle cx="160" cy="160" r="150" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
    </svg>
  </div>
));
FormBackdrop.displayName = "FormBackdrop";
