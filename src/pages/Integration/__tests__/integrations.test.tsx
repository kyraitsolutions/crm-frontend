import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: () => undefined,
}));

import { AlertDialog } from "@/components/common/AlertDialogPopup";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { server } from "@/test/msw/server";

import IntegrationDetail from "../IntegrationDetail";
import Integrations from "../Integrations";
import { CATALOG } from "../integrations.model";

const ok = (result: unknown) => HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

const overview = (whatsapp: Record<string, unknown> = {}) => ({
  checkedAt: "2026-12-09T10:00:00.000Z",
  items: {
    whatsapp: {
      status: "connected",
      integrationId: "int-wa",
      connectedAt: "2026-11-02T10:00:00.000Z",
      details: { phone: "+91 98765 43210", verifiedName: "Northstar", qualityRating: "GREEN", messagingLimit: "TIER_1K", business: "Northstar Pvt Ltd", waba: "Northstar WABA" },
      stats: { chats30d: 412, leads30d: 58 },
      ...whatsapp,
    },
    facebook: { status: "not_connected", integrationId: null, details: null, stats: { leads30d: 0, chats30d: 0 } },
    instagram: { status: "not_connected", integrationId: null, details: null, stats: { chats30d: 0, leads30d: 0 } },
    website_chat: { status: "built_in", details: { chatbots: 3, live: 2 }, stats: { chats30d: 90, leads30d: 14 } },
    lead_forms: { status: "built_in", details: { forms: 2, live: 1 }, stats: { leads30d: 31 } },
    webhooks: { status: "not_connected", details: { tokens: 0, active: 0, lastUsedAt: null }, stats: { leads30d: 0 } },
    email: { status: "built_in", details: { sender: "kyra" }, stats: {} },
  },
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard/settings/integrations" element={<><Integrations /><AlertDialog /></>} />
        <Route path="/dashboard/settings/integrations/:integrationKey" element={<><IntegrationDetail /><AlertDialog /></>} />
      </Routes>
    </MemoryRouter>,
  );

let disconnects: unknown[];
let data: ReturnType<typeof overview>;

beforeEach(() => {
  disconnects = [];
  data = overview();
  useAuthStore.setState({ accountId: "acc1" } as never);
  useAccountAccessStore.setState({ permissions: ["*"] } as never);
  server.use(
    http.get("*/integration/:accountId", () => ok({ doc: data })),
    http.post("*/integration/whatsapp/disconnect", async ({ request }) => {
      disconnects.push(await request.json());
      data = overview({ status: "not_connected", integrationId: null, details: null });
      return ok({});
    }),
  );
});

describe("catalog", () => {
  it("only lists CRM tools: no Zoho, Bigin or SMS gateways", () => {
    const names = CATALOG.map((item) => item.name).join(" ");
    expect(names).not.toMatch(/Zoho|Bigin|Salesforce|MessageBird/);
    expect(CATALOG.filter((item) => item.planned).map((item) => item.key)).toEqual(["email_domain", "exotel", "google_ads", "google_sheets"]);
  });
});

describe("Integrations page", () => {
  it("shows live status, what each is connected to and 30-day numbers", async () => {
    renderAt("/dashboard/settings/integrations");
    const card = (await screen.findByRole("link", { name: "WhatsApp Business" })).closest("li")!;
    await waitFor(() => expect(within(card).getByText("Connected")).toBeInTheDocument());
    expect(within(card).getByText("+91 98765 43210 · Northstar")).toBeInTheDocument();
    expect(within(card).getByText("Last 30 days: 412 chats · 58 leads")).toBeInTheDocument();
    const facebook = screen.getByRole("link", { name: "Facebook Pages & Lead Ads" }).closest("li")!;
    expect(within(facebook).getByRole("link", { name: "Connect" })).toHaveAttribute("href", "/dashboard/settings/facebook/overview");
    expect(screen.getByText((_, el) => el?.tagName === "P" && el.textContent === "1 connected · 3 built in · 4 coming soon")).toBeInTheDocument();
  });

  it("filters by status and category, and searches", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/settings/integrations");
    await screen.findByRole("link", { name: "WhatsApp Business" });
    await user.click(screen.getByRole("radio", { name: "Coming soon" }));
    expect(screen.queryByRole("link", { name: "WhatsApp Business" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Exotel calling" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "All" }));
    await user.click(screen.getByRole("radio", { name: "Calling" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await user.click(screen.getByRole("radio", { name: "All categories" }));
    await user.type(screen.getByRole("searchbox", { name: "Search integrations" }), "sheets");
    expect(screen.getByRole("link", { name: "Google Sheets" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("asks before disconnecting, then shows it as not connected", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/settings/integrations");
    const card = (await screen.findByRole("link", { name: "WhatsApp Business" })).closest("li")!;
    await user.click(await within(card).findByRole("button", { name: "Disconnect" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Disconnect WhatsApp Business?");
    await user.click(within(dialog).getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(disconnects).toEqual([{ accountId: "acc1", integrationId: "int-wa" }]));
    await waitFor(() => expect(within(card).getByText("Not connected")).toBeInTheDocument());
  });

  it("hides connect and disconnect without permission", async () => {
    useAccountAccessStore.setState({ permissions: ["integrations.view"] } as never);
    renderAt("/dashboard/settings/integrations");
    const card = (await screen.findByRole("link", { name: "WhatsApp Business" })).closest("li")!;
    await within(card).findByText("Connected");
    expect(within(card).queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Connect" })).not.toBeInTheDocument();
  });
});

describe("Manage page", () => {
  it("shows the connection records for WhatsApp", async () => {
    renderAt("/dashboard/settings/integrations/whatsapp");
    expect(await screen.findByRole("heading", { name: "WhatsApp Business" })).toBeInTheDocument();
    const connection = await screen.findByRole("region", { name: "Connection" });
    await waitFor(() => expect(within(connection).getByText("+91 98765 43210")).toBeInTheDocument());
    expect(within(connection).getByText("High")).toBeInTheDocument();
    expect(within(connection).getByText("1K customers / day")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Last 30 days" })).getByText("412")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open setup/ })).toHaveAttribute("href", "/dashboard/settings/whatsapp/overview");
  });

  it("warns when the number's quality is low", async () => {
    data = overview({ status: "needs_attention", details: { phone: "+91 1", qualityRating: "RED" } });
    renderAt("/dashboard/settings/integrations/whatsapp");
    expect(await screen.findByText(/quality as low/)).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
  });

  it("explains a planned integration", async () => {
    renderAt("/dashboard/settings/integrations/exotel");
    expect(await screen.findByRole("heading", { name: "Exotel calling" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Coming soon" })).toBeInTheDocument();
    expect(screen.getByText(/Exotel balance and recharge/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
  });
});
