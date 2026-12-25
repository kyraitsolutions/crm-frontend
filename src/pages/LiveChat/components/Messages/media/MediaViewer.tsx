import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Download, ExternalLink, X } from "lucide-react";
import { useEffect } from "react";

import { cn } from "@/lib/utils";
import { formatTime } from "@/utils/date-utils";
import { useMediaViewer } from "../../../store/media-viewer.store";
import { downloadFile, fileNameFor } from "../../../utils/media.utils";

/**
 * Full-screen photo / video viewer, like WhatsApp: dark backdrop, the file as large as fits,
 * caption below, ← / → (or the side arrows) for the chat's other photos and videos, Esc or a
 * click on the backdrop to close, Download and Open in a new tab.
 */
export function MediaViewer() {
  const { items, index, open, go, close } = useMediaViewer();
  const item = items[index];
  const many = items.length > 1;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const iconButton =
    "grid size-10 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-30";

  return (
    <DialogPrimitive.Root open={open && Boolean(item)} onOpenChange={(next) => !next && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/90 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[91] flex flex-col outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          {item && (
            <>
              <div className="flex items-center gap-2 px-3 py-2 text-white sm:px-5">
                <div className="min-w-0 flex-1">
                  <DialogPrimitive.Title className="truncate text-sm font-medium">
                    {item.kind === "image" ? "Photo" : "Video"}
                    {many && <span className="ml-2 text-white/60">{index + 1} of {items.length}</span>}
                  </DialogPrimitive.Title>
                  {item.at && <p className="text-xs text-white/60">{item.fromCustomer === false ? "Sent" : "Received"} at {formatTime(item.at)}</p>}
                </div>
                <button type="button" className={iconButton} aria-label="Download" onClick={() => downloadFile(item.src, fileNameFor(item.kind, item.at))}>
                  <Download className="size-5" aria-hidden />
                </button>
                <a className={iconButton} href={item.src} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab">
                  <ExternalLink className="size-5" aria-hidden />
                </a>
                <DialogPrimitive.Close className={iconButton} aria-label="Close">
                  <X className="size-5" aria-hidden />
                </DialogPrimitive.Close>
              </div>

              <div
                className="relative flex min-h-0 flex-1 items-center justify-center px-14 pb-4 sm:px-20"
                onClick={(e) => {
                  if (e.target === e.currentTarget) close();
                }}
              >
                {many && (
                  <button type="button" className={cn(iconButton, "absolute left-2 bg-white/10 sm:left-5")} aria-label="Previous" disabled={index === 0} onClick={() => go(-1)}>
                    <ChevronLeft className="size-6" aria-hidden />
                  </button>
                )}
                {item.kind === "image" ? (
                  <img key={item.key} src={item.src} alt={item.caption || "Photo"} className="max-h-full max-w-full rounded-sm object-contain shadow-2xl select-none" draggable={false} />
                ) : (
                  <video key={item.key} src={item.src} controls autoPlay playsInline className="max-h-full max-w-full rounded-sm bg-black shadow-2xl" />
                )}
                {many && (
                  <button type="button" className={cn(iconButton, "absolute right-2 bg-white/10 sm:right-5")} aria-label="Next" disabled={index === items.length - 1} onClick={() => go(1)}>
                    <ChevronRight className="size-6" aria-hidden />
                  </button>
                )}
              </div>

              {item.caption && (
                <p className="mx-auto mb-5 max-w-2xl px-6 text-center text-sm whitespace-pre-wrap text-white/90 [overflow-wrap:anywhere]">{item.caption}</p>
              )}
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
