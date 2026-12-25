import { create } from "zustand";

import type { TViewerItem } from "../utils/media.utils";

/** The full-screen photo / video viewer of the inbox (one for the whole page). */
type TMediaViewerState = {
  items: TViewerItem[];
  index: number;
  open: boolean;
  /** Opens on `src` among `items` (the chat's media); a single item when it isn't in the list. */
  show: (items: TViewerItem[], src: string, fallback: TViewerItem) => void;
  go: (delta: number) => void;
  close: () => void;
};

export const useMediaViewer = create<TMediaViewerState>((set, get) => ({
  items: [],
  index: 0,
  open: false,
  show: (items, src, fallback) => {
    const at = items.findIndex((item) => item.src === src);
    if (at >= 0) set({ items, index: at, open: true });
    else set({ items: [fallback], index: 0, open: true });
  },
  go: (delta) => {
    const { items, index } = get();
    const next = index + delta;
    if (next >= 0 && next < items.length) set({ index: next });
  },
  close: () => set({ open: false }),
}));
