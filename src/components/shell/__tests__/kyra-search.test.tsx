import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { PERMISSIONS } from "@/rbac";
import { server } from "@/test/msw/server";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { filterPages, KyraSearch } from "../kyra-search";

const ALL = Object.values(PERMISSIONS).flatMap((group) => Object.values(group as Record<string, string>));

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname + loc.search}</output>;
}

function setup() {
  render(
    <MemoryRouter initialEntries={["/start"]}>
      <KyraSearch accountId="a1" />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("filterPages", () => {
  const icon = (() => null) as never;
  const pages = [
    { id: "1", label: "Webhooks", group: "Settings · Developer space", to: "/w", icon, keywords: "settings developer webhooks" },
    { id: "2", label: "Leads Centre", group: "CRM", to: "/l", icon, keywords: "leads centre crm" },
    { id: "3", label: "Lead Forms", group: "CRM", to: "/f", icon, keywords: "lead forms crm" },
  ];

  it("needs every word and ranks label matches first", () => {
    expect(filterPages(pages, "lead").map((p) => p.id)).toEqual(["2", "3"]);
    expect(filterPages(pages, "forms lead").map((p) => p.id)).toEqual(["3"]);
    expect(filterPages(pages, "developer").map((p) => p.id)).toEqual(["1"]);
    expect(filterPages(pages, "nothing-like-this")).toEqual([]);
  });
});

describe("KyraSearch", () => {
  let asked: string[];

  beforeEach(() => {
    asked = [];
    useAccountAccessStore.setState({ permissions: ALL } as never);
    const doc = { leads: [{ _id: "l1", name: "Priya Shah", email: "priya@example.com" }], contacts: [{ _id: "c1", name: "Ravi", email: "ravi@example.com" }] };
    server.use(
      http.get("*/account/a1/search", ({ request }) => {
        asked.push(new URL(request.url).searchParams.get("query") ?? "");
        return HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result: { doc, docs: doc } });
      }),
    );
  });

  it("finds settings pages and opens them", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Search pages/), "webhooks");
    await userEvent.click(await screen.findByRole("option", { name: /Webhooks/ }));
    expect(screen.getByPlaceholderText(/Search pages/)).toHaveValue("");
    expect(screen.getByTestId("where").textContent).toBe("/dashboard/settings/webhook");
  });

  it("is a box in the top bar: Ctrl K focuses it, results drop down, Esc closes them", async () => {
    setup();
    const box = screen.getByPlaceholderText(/Search pages/);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(box).toHaveFocus());
    expect(await screen.findByText("Go to")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Go to")).not.toBeVisible();
  });

  it("lists each page once even when it is in the sidebar and in Settings", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Search pages/), "chatflows");
    expect(await screen.findAllByRole("option", { name: /Chatflows/ })).toHaveLength(1);
  });

  it("searches leads and contacts and links to them", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Search pages/), "pri");
    await userEvent.click(await screen.findByRole("option", { name: /Priya Shah/ }));
    expect(asked).toContain("pri");
    expect(screen.getByTestId("where").textContent).toBe("/dashboard/account/a1/leads/l1/lead-details");
  });

  it("opens a contact as a filtered contacts list", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Search pages/), "ravi");
    await userEvent.click(await screen.findByRole("option", { name: /Ravi/ }));
    expect(screen.getByTestId("where").textContent).toBe("/dashboard/account/a1/contacts?search=ravi%40example.com");
  });

  it("does not search records the user may not view", async () => {
    useAccountAccessStore.setState({ permissions: [PERMISSIONS.LEADS_FORMS.VIEW] } as never);
    setup();
    await userEvent.type(screen.getByPlaceholderText(/Search pages/), "priya");
    await waitFor(() => expect(screen.getByText(/Nothing found/)).toBeInTheDocument(), { timeout: 1500 });
    expect(asked).toEqual([]);
  });
});
