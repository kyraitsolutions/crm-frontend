import { useCallback, useEffect, useState } from "react";

/** Seconds countdown (e.g. "Resend in 0:30"). `start(n)` restarts it; `left` hits 0 when done. */
export const useCountdown = (initialSeconds = 0) => {
  const [left, setLeft] = useState(initialSeconds);

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const start = useCallback((seconds: number) => setLeft(seconds), []);
  const label = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return { left, label, start, running: left > 0 };
};
