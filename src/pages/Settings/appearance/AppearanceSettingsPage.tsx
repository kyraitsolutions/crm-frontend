import { useState } from "react";
import { Check } from "lucide-react";

import { BRAND_THEMES, DEFAULT_BRAND_THEME, type TBrandTheme, type TThemeMode } from "@/constants/theme.constant";
import { useThemeMode } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";
import { ThemeUtils } from "@/utils/theme.utils";

// Settings → Appearance (Figma 1:462): interface mode and brand colour, saved on this device
// and applied straight away. "Whole workspace" and custom colours need a workspace setting
// on the server, so they are not offered yet.

const MODES: { id: TThemeMode; label: string; hint: string }[] = [
  { id: "light", label: "Light", hint: "Always light" },
  { id: "dark", label: "Dark", hint: "Always dark" },
  { id: "system", label: "System", hint: "Follows your device" },
];

// Fixed colours (inline styles): each preview always shows its own mode, whatever the page is in.
const LOOK = {
  light: { frame: "#fff", ring: "#f3f4f6", side: "#0f172a", body: "#f3f4f6", canvas: "#f9fafb", border: "#e5e7eb", nav: "#0f172a", navText: "#fff", card: "#fff", muted: "#6b7280", text: "#1f2937", bubble: "#d9fdd3", tint: "color-mix(in srgb, var(--ky-brand-500) 12%, white)", tintText: "var(--ky-brand-text-light)" },
  dark: { frame: "#212121", ring: "#212121", side: "#101010", body: "#1a1a1a", canvas: "#171717", border: "#333", nav: "#101010", navText: "#e5e5e5", card: "#212121", muted: "#a3a3a3", text: "#e5e5e5", bubble: "#144d37", tint: "color-mix(in srgb, var(--ky-brand-500) 16%, transparent)", tintText: "var(--ky-brand-text-dark)" },
};

function ModeThumb({ dark }: { dark: boolean }) {
  const c = dark ? LOOK.dark : LOOK.light;
  return (
    <span aria-hidden className="flex h-11 w-full gap-1.5 rounded p-1.5 ring-1" style={{ backgroundColor: c.frame, ["--tw-ring-color" as string]: c.ring }}>
      <span className="h-full w-3.5 rounded-[3px]" style={{ backgroundColor: c.side }} />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-2 rounded-[3px] bg-[var(--ky-brand-700)]" />
        <span className="flex-1 rounded-[3px]" style={{ backgroundColor: c.body }} />
      </span>
    </span>
  );
}

function Preview({ dark }: { dark: boolean }) {
  const c = dark ? LOOK.dark : LOOK.light;
  return (
    <div className="space-y-2 rounded-[10px] border p-2.5" style={{ backgroundColor: c.canvas, borderColor: c.border }}>
      <div className="flex items-center gap-2.5 rounded-md p-2" style={{ backgroundColor: c.nav }}>
        <span className="text-sm font-semibold text-[var(--ky-brand-400)]">K</span>
        <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: c.navText }}>
          {dark ? "Dark preview" : "Light preview"}
        </span>
      </div>
      <div className="flex gap-2">
        <span className="rounded-md bg-[var(--ky-brand-solid)] px-2 py-2 text-xs text-[var(--ky-brand-on-solid)]">New lead</span>
        <span className="rounded-md px-2 py-2 text-xs" style={{ backgroundColor: c.tint, color: c.tintText }}>
          ✓ Enabled
        </span>
      </div>
      <div className="flex items-center justify-between rounded-md p-2" style={{ backgroundColor: c.card }}>
        <span className="text-xs" style={{ color: c.muted }}>Total leads</span>
        <span className="text-base font-semibold" style={{ color: c.text }}>2,480</span>
      </div>
      <div className="flex justify-between rounded-md p-2 text-xs" style={{ backgroundColor: c.bubble, color: c.text }}>
        <span>Thanks for getting in touch!</span>
        <span className="text-[#53bdeb]">✓✓</span>
      </div>
    </div>
  );
}

export default function AppearanceSettingsPage() {
  const { mode, setMode } = useThemeMode();
  const [brand, setBrandState] = useState<TBrandTheme>(() => ThemeUtils.getBrand());

  const setBrand = (next: TBrandTheme) => {
    ThemeUtils.setBrand(next);
    setBrandState(next);
  };

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <section className="min-w-0 flex-1 space-y-5 rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Appearance</h2>
          <p className="mt-1 text-xs text-gray-500">Choose how Kyra looks on this device. Changes apply straight away.</p>
        </div>

        <fieldset>
          <legend className="text-base font-semibold text-gray-900">Interface mode</legend>
          <div role="radiogroup" aria-label="Interface mode" className="mt-3 grid grid-cols-3 gap-2">
            {MODES.map((item) => {
              const selected = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMode(item.id)}
                  className={cn(
                    "flex flex-col gap-2 rounded-[10px] border p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)]",
                    selected ? "border-[var(--ky-brand-700)] bg-[var(--ky-brand-50)]" : "border-gray-200 bg-gray-50 hover:border-gray-300",
                  )}
                >
                  {item.id === "system" ? (
                    <span className="grid grid-cols-2 gap-1">
                      <ModeThumb dark={false} />
                      <ModeThumb dark />
                    </span>
                  ) : (
                    <ModeThumb dark={item.id === "dark"} />
                  )}
                  <span className="flex items-center gap-2 text-sm font-medium text-gray-800">
                    <span className={cn("grid size-3.5 place-items-center rounded-full border", selected ? "border-[var(--ky-brand-700)]" : "border-gray-400")}>
                      {selected && <span className="size-1.5 rounded-full bg-[var(--ky-brand-700)]" />}
                    </span>
                    {item.label}
                  </span>
                  <span className="hidden text-xs text-gray-500 sm:block">{item.hint}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-gray-500">Also in the top bar (sun / moon). Applies to the whole app on this device.</p>
        </fieldset>

        <fieldset>
          <legend className="text-base font-semibold text-gray-900">Brand color</legend>
          <div role="radiogroup" aria-label="Brand color" className="mt-3 grid grid-cols-5 gap-y-3 sm:grid-cols-10">
            {BRAND_THEMES.map((item) => {
              const selected = brand === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={item.label}
                  onClick={() => setBrand(item.id)}
                  className="group flex flex-col items-center gap-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)]"
                >
                  <span
                    className={cn("grid size-8 place-items-center rounded-full transition-transform group-hover:scale-105", selected && "ring-2 ring-white ring-offset-2 ring-offset-gray-400")}
                    style={{ backgroundColor: item.swatch }}
                  >
                    {selected && <Check className="size-4 text-white" strokeWidth={3} />}
                  </span>
                  <span className={cn("text-xs", selected ? "font-semibold text-gray-900" : "text-gray-500")}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-4">
          <p className="text-xs text-gray-500">Saved on this device for your account.</p>
          <button
            type="button"
            disabled={brand === DEFAULT_BRAND_THEME && mode === "system"}
            onClick={() => {
              setBrand(DEFAULT_BRAND_THEME);
              setMode("system");
            }}
            className="text-sm font-medium text-[var(--ky-brand-700)] hover:underline disabled:cursor-default disabled:text-gray-400 disabled:no-underline"
          >
            Reset to default (Pink, System)
          </button>
        </div>
      </section>

      <aside aria-label="Live preview" className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 sm:p-5 xl:w-[340px] xl:shrink-0">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Live preview</h3>
          <p className="mt-1 text-xs text-gray-500">The same controls in Light and Dark.</p>
        </div>
        <Preview dark={false} />
        <Preview dark />
      </aside>
    </div>
  );
}
