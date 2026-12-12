import { useCallback, useEffect, useRef, useState } from "react";

const isWindow = (root: HTMLElement | Window): root is Window => !("getBoundingClientRect" in root);

function scrollParent(el: HTMLElement | null): HTMLElement | Window {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return window;
}

/**
 * Which in-page section is being read: the last section (in `ids` order) whose top has passed
 * `offset` px below the top of the scroll area; the last one once the page is scrolled to the end.
 * `jump(id)` scrolls there smoothly and marks it active straight away (and keeps it while the
 * smooth scroll runs, so side-by-side sections don't flicker).
 */
export function useScrollSpy(ids: readonly string[], { offset = 96, enabled = true }: { offset?: number; enabled?: boolean } = {}) {
  const [active, setActive] = useState<string>(ids[0] ?? "");
  const lock = useRef<number | null>(null);
  const key = ids.join("|");

  const compute = useCallback(() => {
    if (lock.current) return;
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const root = scrollParent(els[0]);
    const top = isWindow(root) ? 0 : root.getBoundingClientRect().top;
    const atEnd = isWindow(root)
      ? window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      : root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
    const scrolled = isWindow(root) ? window.scrollY > 0 : root.scrollTop > 0;
    let current = els[0].id;
    if (atEnd && scrolled) current = els[els.length - 1].id;
    else for (const el of els) if (el.getBoundingClientRect().top - top <= offset) current = el.id;
    setActive((prev) => (prev === current ? prev : current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, offset]);

  useEffect(() => {
    if (!enabled) return;
    const first = ids.map((id) => document.getElementById(id)).find(Boolean) ?? null;
    if (!first) return;
    const root = scrollParent(first);
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(compute);
    };
    compute();
    root.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, compute, enabled]);

  const jump = useCallback((id: string) => {
    const el = document.getElementById(id);
    setActive(id);
    if (!el) return;
    if (lock.current) window.clearTimeout(lock.current);
    lock.current = window.setTimeout(() => (lock.current = null), 900);
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  useEffect(() => () => {
    if (lock.current) window.clearTimeout(lock.current);
  }, []);

  return { active, jump };
}
