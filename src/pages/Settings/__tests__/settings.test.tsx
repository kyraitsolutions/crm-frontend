import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toasts = vi.hoisted(() => [] as { message: string; variant?: string }[]);
vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: (message: string, options?: { variant?: string }) => toasts.push({ message, variant: options?.variant }),
}));

import { PERMISSIONS } from "@/rbac";
import { server } from "@/test/msw/server";
import { SettingLayout } from "@/layouts/setting.layout";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useAuthStore } from "@/stores";
import { ThemeUtils } from "@/utils/theme.utils";

import { activeSettingsLink, apiDocsUrl, settingsGroupsFor } from "../settings-nav";
import ProfileSettingsPage, { splitName, timeZoneOptions } from "../profile/ProfileSettingsPage";
import AppearanceSettingsPage from "../appearance/AppearanceSettingsPage";

const ok = (result: unknown) => HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

describe("settings menu", () => {
  it("hides pages the user may not open and empty groups", () => {
    const groups = settingsGroupsFor([]);
    expect(groups.map((group) => group.id)).toEqual(["account", "billing"]);
    const withUsers = settingsGroupsFor([PERMISSIONS.TEAMS.VIEW]);
    expect(withUsers.find((group) => group.id === "workspace")?.links.map((link) => link.id)).toEqual(["users"]);
  });

  it("opens the API reference on the backend's /api/docs", () => {
    expect(apiDocsUrl({ VITE_API_URL: "https://api.example.com/" })).toBe("https://api.example.com/api/docs");
    expect(apiDocsUrl({ VITE_API_URL: "http://localhost:3000" })).toBe("http://localhost:3000/api/docs");
    expect(apiDocsUrl({ VITE_API_DOCS_URL: "https://docs.example.com", VITE_API_URL: "x" })).toBe("https://docs.example.com");
    expect(apiDocsUrl({})).toBe("https://api.kyraitsolutions.com/api/docs");
  });

  it("knows which pages belong to it", () => {
    expect(activeSettingsLink("/dashboard/settings/profile")?.id).toBe("profile");
    expect(activeSettingsLink("/dashboard/settings/profile/")?.id).toBe("profile");
    expect(activeSettingsLink("/dashboard/settings")).toBeUndefined();
    expect(activeSettingsLink("/dashboard/settings/whatsapp/overview")).toBeUndefined();
    expect(activeSettingsLink("/dashboard/settings/configuration/automations")?.id).toBe("automations");
    expect(settingsGroupsFor([PERMISSIONS.CONFIGURATION.VIEW]).find((group) => group.id === "configuration")?.links.map((link) => link.id)).toEqual([
      "lead-statuses",
      "conversation-statuses",
      "automations",
    ]);
  });

  it("frames menu pages and leaves tool pages as they were", () => {
    useAccountAccessStore.setState({ permissions: [] } as never);
    const at = (path: string) =>
      render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/dashboard/settings" element={<SettingLayout />}>
              <Route path="appearance" element={<p>appearance body</p>} />
              <Route path="chatflows" element={<p>chatflows body</p>} />
            </Route>
          </Routes>
        </MemoryRouter>,
      );
    const first = at("/dashboard/settings/appearance");
    expect(screen.getByRole("navigation", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Appearance" })[0]).toHaveAttribute("aria-current", "page");
    first.unmount();
    at("/dashboard/settings/chatflows");
    expect(screen.queryByRole("navigation", { name: "Settings" })).not.toBeInTheDocument();
    expect(screen.getByText("chatflows body")).toBeInTheDocument();
  });

  it("folds groups and the whole panel, and remembers both", async () => {
    localStorage.clear();
    useAccountAccessStore.setState({ permissions: [] } as never);
    const view = () =>
      render(
        <MemoryRouter initialEntries={["/dashboard/settings/my-plan"]}>
          <Routes>
            <Route path="/dashboard/settings" element={<SettingLayout />}>
              <Route path="my-plan" element={<p>plan body</p>} />
            </Route>
          </Routes>
        </MemoryRouter>,
      );
    const first = view();
    const panel = () => screen.getByRole("navigation", { name: "Settings" });
    const account = screen.getByRole("button", { name: "Account" });
    expect(account).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(account);
    expect(account).toHaveAttribute("aria-expanded", "false");
    expect(panel()).not.toHaveTextContent("Profile");

    await userEvent.click(screen.getByRole("button", { name: "Collapse settings menu" }));
    expect(screen.getByRole("button", { name: "Expand settings menu" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account" })).not.toBeInTheDocument();
    // Rail: icons only, still every page, named for screen readers.
    expect(screen.getAllByRole("link", { name: "Profile" }).length).toBeGreaterThan(0);
    first.unmount();

    view();
    expect(screen.getByRole("button", { name: "Expand settings menu" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Expand settings menu" }));
    expect(screen.getByRole("button", { name: "Account" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Billing" })).toHaveAttribute("aria-expanded", "true");
  });
});

describe("profile helpers", () => {
  it("splits a full name into first and last", () => {
    expect(splitName("  Asha  Rao Kumar ")).toEqual({ firstName: "Asha", lastName: "Rao Kumar" });
    expect(splitName("Asha")).toEqual({ firstName: "Asha", lastName: "" });
  });

  it("lists time zones with their UTC offset", () => {
    const zones = timeZoneOptions();
    const kolkata = zones.find((zone) => zone.value === "Asia/Kolkata");
    expect(kolkata?.hint).toBe("UTC+05:30");
    // Old names are folded into the current ones but still searchable.
    expect(zones.some((zone) => zone.value === "Asia/Calcutta")).toBe(false);
    expect(kolkata?.keywords).toContain("Asia/Calcutta");
  });
});

describe("ProfileSettingsPage", () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { id: 1, email: "asha@example.com", userProfile: { firstName: "Asha", lastName: "Rao", phone: "+919876543210", address: { city: "Kolkata" } } } as never,
    });
  });

  it("sends only the profile fields and updates the signed-in user", async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post("*/user/profile/update", async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return ok({ doc: { firstName: "Asha", lastName: "Sen", phone: "+919876543210" } });
      }),
    );
    render(<ProfileSettingsPage />);
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    expect(screen.getByLabelText("Work email")).toHaveAttribute("readonly");

    const name = screen.getByLabelText("Full name");
    await userEvent.clear(name);
    await userEvent.type(name, "Asha Sen");
    await userEvent.click(save);

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toEqual({ firstName: "Asha", lastName: "Sen", phone: "+919876543210", timeZone: "", avatar: "" });
    expect(body).not.toHaveProperty("city");
    await waitFor(() => expect(useAuthStore.getState().user?.userProfile.lastName).toBe("Sen"));
    await waitFor(() => expect(toasts).toContainEqual({ message: "Profile saved.", variant: "success" }));
    // The address already on the profile is kept.
    expect((useAuthStore.getState().user?.userProfile as unknown as { address?: { city?: string } }).address?.city).toBe("Kolkata");
  });

  it("needs a name", async () => {
    render(<ProfileSettingsPage />);
    await userEvent.clear(screen.getByLabelText("Full name"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveAttribute("aria-invalid", "true");
  });

  it("shows the server's phone message on the phone field", async () => {
    server.use(
      http.post("*/user/profile/update", () =>
        HttpResponse.json({ success: false, responseStatusCode: 400, responseMessage: "This phone number isn't valid.", code: "INVALID_PHONE" }, { status: 400 }),
      ),
    );
    render(<ProfileSettingsPage />);
    await userEvent.type(screen.getByLabelText("Full name"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("This phone number isn't valid.")).toBeInTheDocument();
    expect(toasts.filter((toast) => toast.variant === "success")).toHaveLength(1); // only the earlier save
  });
});

describe("AppearanceSettingsPage", () => {
  it("changes the mode and brand colour at once", async () => {
    render(<AppearanceSettingsPage />);
    await userEvent.click(screen.getByRole("radio", { name: /Dark/ }));
    expect(ThemeUtils.getMode()).toBe("dark");
    expect(screen.getByRole("radio", { name: /Dark/ })).toHaveAttribute("aria-checked", "true");

    await userEvent.click(screen.getByRole("radio", { name: "Blue" }));
    expect(ThemeUtils.getBrand()).toBe("blue");
    expect(document.documentElement.getAttribute("data-brand")).toBe("blue");

    await userEvent.click(screen.getByRole("button", { name: /Reset to default/ }));
    expect(ThemeUtils.getBrand()).toBe("pink");
    expect(ThemeUtils.getMode()).toBe("system");
  });
});
