import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Interface mode: one saved preference (light / dark / system), applied only while a
// Kyra-token screen is mounted. Fresh modules per test: the theme keeps module state.

let osDark = false;
const mediaListeners = new Set<() => void>();

const setOsDark = (dark: boolean) => {
  osDark = dark;
  mediaListeners.forEach((listener) => listener());
};

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  osDark = false;
  mediaListeners.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("dark") && osDark;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => mediaListeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => mediaListeners.delete(listener),
  }));
});

afterEach(() => vi.unstubAllGlobals());

const load = async () => {
  const { ThemeUtils } = await import("../theme.utils");
  const { useThemedScreen } = await import("@/hooks/use-theme");
  const { KyraThemeToggle } = await import("@/components/kyra/kyra-theme-toggle");
  const Screen = ({ kind = "on" as "on" | "inherit" | "dashboard" }) => {
    useThemedScreen(kind);
    return <KyraThemeToggle />;
  };
  return { ThemeUtils, Screen };
};

const isDark = () => document.documentElement.classList.contains("dark");
const flush = () => act(async () => await Promise.resolve());

describe("interface mode", () => {
  it("follows the device by default, live", async () => {
    osDark = true;
    const { ThemeUtils, Screen } = await load();
    expect(ThemeUtils.getMode()).toBe("system");
    render(<Screen />);
    expect(isDark()).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    act(() => setOsDark(false));
    expect(isDark()).toBe(false);
  });

  it("keeps the old sign-in choice as the starting preference", async () => {
    localStorage.setItem("_kyra-auth-mode", JSON.stringify("dark"));
    const { ThemeUtils, Screen } = await load();
    expect(ThemeUtils.getMode()).toBe("dark");
    render(<Screen />);
    expect(isDark()).toBe(true);
  });

  it("one button switches light ↔ dark, saves it, and stops following the OS", async () => {
    localStorage.setItem("_kyra-auth-mode", JSON.stringify("light"));
    const { Screen } = await load();
    const user = userEvent.setup();
    render(<Screen />);

    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(toggle);
    expect(isDark()).toBe(true);
    expect(localStorage.getItem("_kyra-theme-mode")).toBe('"dark"');
    expect(localStorage.getItem("_kyra-auth-mode")).toBeNull();
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toHaveAttribute("aria-pressed", "true");

    act(() => setOsDark(false));
    expect(isDark()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(isDark()).toBe(false);
    expect(localStorage.getItem("_kyra-theme-mode")).toBe('"light"');
  });

  it("from System, a click picks the opposite of what the device shows", async () => {
    osDark = true;
    const { Screen } = await load();
    const user = userEvent.setup();
    render(<Screen />);
    expect(isDark()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(isDark()).toBe(false);
    expect(localStorage.getItem("_kyra-theme-mode")).toBe('"light"');
  });

  it("follows a change made in another tab", async () => {
    const { Screen } = await load();
    render(<Screen />);
    expect(isDark()).toBe(false);
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("dark"));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "_kyra-theme-mode" }));
    });
    expect(isDark()).toBe(true);
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("is light outside Kyra screens (the dashboard isn't dark-ready yet)", async () => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("dark"));
    const { Screen } = await load();
    const { unmount } = render(<Screen />);
    expect(isDark()).toBe(true);
    unmount();
    await flush();
    expect(isDark()).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("");
  });

  it("keeps a dark page dark through the loader to the next screen", async () => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("dark"));
    const { Screen } = await load();

    // Sign-in (dark) → loader → onboarding → dashboard shell: dark the whole way.
    const view = render(<Screen />);
    view.rerender(<Screen key="loader" kind="inherit" />);
    await flush();
    expect(isDark()).toBe(true);
    view.rerender(<Screen key="onboarding" />);
    await flush();
    expect(isDark()).toBe(true);
    view.rerender(<Screen key="dashboard" kind="dashboard" />);
    await flush();
    expect(isDark()).toBe(true);

    // A page outside any Kyra screen is light.
    view.rerender(<p key="plain">Plain</p>);
    await flush();
    expect(isDark()).toBe(false);
  });

  it("dashboard: light until the user picks a mode, even on a dark OS", async () => {
    setOsDark(true);
    const { Screen } = await load();
    render(<Screen kind="dashboard" />);
    await flush();
    expect(isDark()).toBe(false);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();

    // The toggle saves a choice and the dashboard follows it.
    await userEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(isDark()).toBe(true);
    expect(JSON.parse(localStorage.getItem("_kyra-theme-mode") || "null")).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(isDark()).toBe(false);
  });

  it("dashboard: a saved System follows the OS", async () => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("system"));
    setOsDark(true);
    const { Screen } = await load();
    render(<Screen kind="dashboard" />);
    await flush();
    expect(isDark()).toBe(true);
  });

  it("sign-in screens keep following the device by default", async () => {
    setOsDark(true);
    const { Screen } = await load();
    render(<Screen />);
    await flush();
    expect(isDark()).toBe(true);
  });

  it("starts themed on a sign-in URL, and drops it if that page redirects to the dashboard", async () => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("dark"));
    window.history.pushState({}, "", "/login");
    const { ThemeUtils, Screen } = await load();
    ThemeUtils.init();
    expect(isDark()).toBe(true);

    // Signed in: /login redirects, no themed screen mounts.
    ThemeUtils.settle();
    await flush();
    expect(isDark()).toBe(false);

    // Not signed in: the sign-in screen keeps it.
    ThemeUtils.init();
    render(<Screen />);
    ThemeUtils.settle();
    await flush();
    expect(isDark()).toBe(true);
    window.history.pushState({}, "", "/");
  });

  it("dashboard URL: dark before React starts when Dark was chosen, light when nothing was chosen", async () => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("dark"));
    window.history.pushState({}, "", "/dashboard");
    let mod = await load();
    mod.ThemeUtils.init();
    expect(isDark()).toBe(true);

    // Refresh with no choice saved on a dark OS: light, and the loader keeps it light.
    vi.resetModules();
    localStorage.clear();
    document.documentElement.className = "";
    setOsDark(true);
    mod = await load();
    mod.ThemeUtils.init();
    expect(isDark()).toBe(false);
    const view = render(<mod.Screen kind="inherit" />);
    mod.ThemeUtils.settle();
    await flush();
    expect(isDark()).toBe(false);
    view.rerender(<mod.Screen key="shell" kind="dashboard" />);
    await flush();
    expect(isDark()).toBe(false);
    window.history.pushState({}, "", "/");
  });
});
