import { MapPin } from "lucide-react";

import type { TMessage } from "../../types/message.type";

/**
 * A shared location, like WhatsApp: a map with a pin (OpenStreetMap tiles, no API key), the
 * place's name and address; it opens in Google Maps. Live locations show their last position.
 */

type TLocation = { latitude?: number; longitude?: number; name?: string; address?: string; url?: string };

const ZOOM = 15;
const TILE = 256;
const VIEW_W = 330;
const VIEW_H = 150;

/** Web-Mercator tile coordinates (fractional) of a point at ZOOM. */
function tileXY(lat: number, lng: number) {
  const n = 2 ** ZOOM;
  const x = ((lng + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function MapPreview({ lat, lng }: { lat: number; lng: number }) {
  const { x, y } = tileXY(lat, lng);
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  // 3×3 tiles around the point, shifted so the point sits in the middle of the view (any width).
  const pointX = (x - tx) * TILE + TILE;
  const pointY = (y - ty) * TILE + TILE;
  const max = 2 ** ZOOM;
  const tiles = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = (((tx + dx) % max) + max) % max;
      const cy = ty + dy;
      if (cy < 0 || cy >= max) continue;
      tiles.push(
        <img
          key={`${dx}:${dy}`}
          src={`https://tile.openstreetmap.org/${ZOOM}/${cx}/${cy}.png`}
          alt=""
          loading="lazy"
          draggable={false}
          className="absolute size-64 max-w-none select-none"
          style={{ left: (dx + 1) * TILE, top: (dy + 1) * TILE }}
        />,
      );
    }
  }
  return (
    <div className="relative overflow-hidden bg-[var(--ky-chat-card)]" style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }} aria-hidden>
      <div className="absolute" style={{ width: TILE * 3, height: TILE * 3, left: `calc(50% - ${pointX}px)`, top: `calc(50% - ${pointY}px)` }}>
        {tiles}
      </div>
      <MapPin className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-full fill-[#ea4335] text-white drop-shadow-md" strokeWidth={1.5} />
      <span className="absolute right-1 bottom-0.5 rounded-sm bg-white/80 px-1 text-[9px] text-neutral-700">© OpenStreetMap</span>
    </div>
  );
}

const LocationMessage = ({ message }: { message: TMessage }) => {
  const m = message as TMessage & { location?: TLocation; body?: { text?: string } };
  const loc = m.location;
  const lat = Number(loc?.latitude);
  const lng = Number(loc?.longitude);
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const mapsUrl = hasPoint ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : loc?.url || "";
  const title = loc?.name || (hasPoint ? "Location" : m.body?.text || "Location");

  const content = (
    <>
      {hasPoint ? (
        <MapPreview lat={lat} lng={lng} />
      ) : (
        <div className="grid h-24 place-items-center bg-[var(--ky-chat-card)] text-[var(--ky-chat-meta)]">
          <MapPin className="size-7" aria-hidden />
        </div>
      )}
      <span className="block px-2 py-1.5">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <MapPin className="size-3.5 shrink-0 text-[#ea4335]" aria-hidden />
          <span className="truncate">{title}</span>
        </span>
        {loc?.address && <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--ky-chat-meta)]">{loc.address}</span>}
        {!loc?.address && hasPoint && <span className="mt-0.5 block text-xs text-[var(--ky-chat-meta)] tabular-nums">{lat.toFixed(5)}, {lng.toFixed(5)}</span>}
      </span>
    </>
  );

  return mapsUrl ? (
    <a
      href={mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${title} in Google Maps`}
      className="block w-[min(330px,68vw)] max-w-full overflow-hidden rounded-md bg-[var(--ky-chat-card)] focus-visible:outline-2 focus-visible:outline-[var(--ky-chat-link)]"
    >
      {content}
    </a>
  ) : (
    <div className="w-[min(330px,68vw)] max-w-full overflow-hidden rounded-md bg-[var(--ky-chat-card)]">{content}</div>
  );
};

export default LocationMessage;
