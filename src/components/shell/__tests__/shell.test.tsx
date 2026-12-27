import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { PERMISSIONS } from "@/rbac";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useAccountsStore } from "@/stores/accounts.store";
import { useAuthStore } from "@/stores";

import { buildNav, findActive } from "../nav-config";
import { highestUsage, KyraSidebar, trialElapsed } from "../kyra-sidebar";
import { greetingFor, hourIn, titleFromPath } from "../kyra-topbar";

const ACC = "/dashboard/account/a1";
const ALL = Object.values(PERMISSIONS).flatMap((group) => Object.values(group as Record<string, string>));

describe("buildNav", () => {
  it("shows only what the user may open", () => {
    const nav = buildNav("a1", [PERMISSIONS.LEADS.VIEW]);
    const ids = nav.flatMap((section) => section.items.map((item) => item.id));
    expect(ids).toEqual(["dashboard", "leads"]);
    expect(nav.map((section) => section.id)).toEqual(["home", "crm"]);
  });

  it("drops sub-pages the user may not open and points the group at the first one left", () => {
    const nav = buildNav("a1", [PERMISSIONS.WHATSAPP_MARKETING.VIEW]);
    const wa = nav.flatMap((section) => section.items).find((item) => item.id === "whatsapp-marketing");
    expect(wa?.children?.map((child) => child.id)).toEqual(["wa-overview", "wa-campaigns", "wa-templates"]);
    expect(wa?.to).toBe(`${ACC}/broadcast/whatsapp`);
  });

  it("links into the selected workspace", () => {
    const nav = buildNav("a1", ALL);
    expect(nav[0].items[0].to).toBe(ACC);
    expect(nav[1].items[0].to).toBe(`${ACC}/leads`);
  });
});

describe("findActive", () => {
  const nav = buildNav("a1", ALL);

  it("matches the dashboard only on its own URL", () => {
    expect(findActive(nav, ACC)?.item.id).toBe("dashboard");
    expect(findActive(nav, `${ACC}/`)?.item.id).toBe("dashboard");
    expect(findActive(nav, `${ACC}/something-new`)).toBeUndefined();
  });

  it("picks the deepest match, including detail pages", () => {
    expect(findActive(nav, `${ACC}/leads/123`)?.item.id).toBe("leads");
    const hit = findActive(nav, `${ACC}/email-marketing/campaigns/new`);
    expect(hit?.item.id).toBe("email-marketing");
    expect(hit?.child?.id).toBe("em-campaigns");
  });

  it("matches a group overview exactly", () => {
    const hit = findActive(nav, `${ACC}/email-marketing`);
    expect(hit?.child?.id).toBe("em-overview");
  });

  it("finds tool pages that live under /settings", () => {
    const hit = findActive(nav, "/dashboard/settings/whatsapp/overview");
    expect(hit?.item.id).toBe("channels");
    expect(hit?.child?.id).toBe("ch-whatsapp");
    expect(findActive(nav, "/dashboard/settings/whatsapp/template-messages")?.child?.id).toBe("ch-whatsapp");
    expect(findActive(nav, "/dashboard/settings/chatflows")?.item.id).toBe("chatflows");
    // Facebook is a channel like WhatsApp: all its pages light up Channels › Facebook.
    for (const page of ["overview", "posts", "lead-forms", "setting"]) {
      const fb = findActive(nav, `/dashboard/settings/facebook/${page}`);
      expect(fb?.item.id).toBe("channels");
      expect(fb?.child?.id).toBe("ch-facebook");
    }
    // A more specific link still wins.
    const canned = findActive(nav, "/dashboard/settings/whatsapp/canned-messages/create");
    expect(canned?.item.id).toBe("whatsapp-marketing");
    expect(canned?.child?.id).toBe("wa-canned");
  });

  it("shows channels and bots in the sidebar, but not set-up-only pages", () => {
    const ids = nav.flatMap((section) => section.items.map((item) => item.id));
    expect(ids).toEqual(expect.arrayContaining(["channels", "chatbots", "chatflows", "ai-agent"]));
    expect(ids).not.toContain("integrations");
    expect(ids).not.toContain("webhooks");
  });

  it("falls back to Settings for settings pages the menu does not list", () => {
    expect(findActive(nav, "/dashboard/settings/activity-logs")?.item.id).toBe("settings");
    // Integrations, webhooks and developer pages are Settings-only.
    expect(findActive(nav, "/dashboard/settings/integrations")?.item.id).toBe("settings");
    expect(findActive(nav, "/dashboard/settings/webhook")?.item.id).toBe("settings");
  });
});

describe("plan card maths", () => {
  it("reports the allowance closest to running out and skips unlimited ones", () => {
    expect(
      highestUsage(
        { leads: 50, whatsappMessages: 900, aiConversations: 5 },
        { leadsPerMonth: 100, whatsappMessagesPerMonth: 1000, aiConversationsPerMonth: -1 },
      ),
    ).toEqual({ label: "WhatsApp messages", percent: 90 });
    expect(highestUsage({ leads: 10 }, { leadsPerMonth: 0 })).toBeUndefined();
    expect(highestUsage({ leads: 500 }, { leadsPerMonth: 100 })?.percent).toBe(100);
  });

  it("measures the trial from its real dates", () => {
    const start = "2026-01-01T00:00:00Z";
    const end = "2026-01-11T00:00:00Z";
    expect(trialElapsed(start, end, Date.parse("2026-01-06T00:00:00Z"))).toBe(50);
    expect(trialElapsed(start, end, Date.parse("2026-02-01T00:00:00Z"))).toBe(100);
    expect(trialElapsed(null, end)).toBe(0);
  });
});

describe("greetingFor", () => {
  it("follows the time of day", () => {
    expect(greetingFor(6).text).toBe("Good morning");
    expect(greetingFor(11).text).toBe("Good morning");
    expect(greetingFor(12).text).toBe("Good afternoon");
    expect(greetingFor(17).text).toBe("Good evening");
    expect(greetingFor(23).text).toBe("Good evening");
    expect(greetingFor(2).phase).toBe(greetingFor(22).phase);
    expect(greetingFor(13).phase).toBe("afternoon");
  });

  it("reads the hour in the user's own time zone", () => {
    const at = new Date("2026-12-09T13:30:00Z");
    expect(hourIn("Europe/London", at)).toBe(13);
    expect(hourIn("Asia/Kolkata", at)).toBe(19);
    expect(greetingFor(hourIn("Europe/London", at)).text).toBe("Good afternoon");
    expect(greetingFor(hourIn("Asia/Kolkata", at)).text).toBe("Good evening");
    expect(hourIn("Not/AZone", at)).toBe(at.getHours());
  });
});

describe("titleFromPath", () => {
  it("turns the last segment into a title and ignores ids", () => {
    expect(titleFromPath("/dashboard/settings/activity-logs")).toBe("Activity logs");
    expect(titleFromPath("/dashboard/account/6650f0a1b2c3d4e5f6a7b8c9")).toBe("Dashboard");
    expect(titleFromPath("/dashboard")).toBe("Dashboard");
  });
});

describe("KyraSidebar", () => {
  beforeEach(() => {
    useAuthStore.setState({ accountId: "a1", user: { firstName: "Asha", lastName: "Rao", email: "asha@example.com" } as never });
    useAccountAccessStore.setState({ permissions: ALL } as never);
    useAccountsStore.setState({ accounts: [{ id: "a1", accountName: "Acme Sales", email: "", status: "active" }] } as never);
  });

  const renderAt = (path: string, collapsed = false) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <KyraSidebar collapsed={collapsed} />
      </MemoryRouter>,
    );

  it("marks the current page and opens its group", () => {
    renderAt(`${ACC}/email-marketing/templates`);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Templates", current: "page" })).toHaveAttribute("href", `${ACC}/email-marketing/templates`);
    expect(within(nav).getByRole("button", { name: /Email Marketing/ })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav).getByRole("button", { name: /WhatsApp Marketing/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Acme Sales")).toBeInTheDocument();
  });

  it("expands and folds a group", async () => {
    renderAt(ACC);
    const channels = screen.getByRole("button", { name: /^Channels/ });
    expect(screen.queryByRole("link", { name: "Facebook" })).not.toBeInTheDocument();
    await userEvent.click(channels);
    expect(screen.getByRole("link", { name: "Facebook" })).toBeInTheDocument();
    await userEvent.click(channels);
    expect(screen.queryByRole("link", { name: "Facebook" })).not.toBeInTheDocument();
  });

  it("rail shows icons with names for screen readers", () => {
    renderAt(`${ACC}/leads`, true);
    expect(screen.getByRole("link", { name: "Leads Centre", current: "page" })).toBeInTheDocument();
    expect(screen.queryByText("Kyra")).not.toBeInTheDocument();
  });
});
