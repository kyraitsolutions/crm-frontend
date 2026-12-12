import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/services/leadform.service", () => ({
  LeadFormService: class {
    getLeadFromsList = api.list;
    deleteFormById = api.remove;
    updateLeadFormById = api.update;
  },
}));
vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: () => undefined,
}));

import { AlertDialog } from "@/components/common/AlertDialogPopup";
import { PERMISSIONS } from "@/rbac";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useLeadsStore } from "@/stores/leads.store";
import { LeadFormPage } from "../leadform.page";

const FORM = {
  id: "f1",
  formTitle: "Website enquiry",
  formDescription: "Homepage form",
  status: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-07T10:00:00.000Z",
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/dashboard/account/acc1/lead-forms"]}>
      <Routes>
        <Route path="/dashboard/account/:accountId/lead-forms" element={<><LeadFormPage /><AlertDialog /></>} />
      </Routes>
    </MemoryRouter>,
  );

const ALL = [
  PERMISSIONS.LEADS_FORMS.VIEW,
  PERMISSIONS.LEADS_FORMS.CREATE,
  PERMISSIONS.LEADS_FORMS.UPDATE,
  PERMISSIONS.LEADS_FORMS.DELETE,
];

beforeEach(() => {
  vi.clearAllMocks();
  useLeadsStore.setState({ leadForms: [] } as never);
  useAccountAccessStore.setState({ permissions: ALL } as never);
  api.list.mockResolvedValue({ status: 200, data: { docs: [FORM] } });
});

describe("Lead Forms page", () => {
  it("lists the forms the API returns as `docs` (it used to read `doc` and crash)", async () => {
    renderPage();
    expect(await screen.findByText("Website enquiry")).toBeInTheDocument();
    expect(api.list).toHaveBeenCalledWith("acc1");
  });

  it("shows the empty state when the response has no list", async () => {
    api.list.mockResolvedValue({ status: 200, data: {} });
    renderPage();
    expect(await screen.findByText("No lead form found")).toBeInTheDocument();
  });

  it("asks before deleting, with the form's name, then removes it", async () => {
    const user = userEvent.setup();
    api.remove.mockResolvedValue({ status: 200, data: {} });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Delete Website enquiry" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Delete this lead form?");
    expect(screen.getByRole("alertdialog")).toHaveTextContent("“Website enquiry” will stop accepting submissions");
    await user.click(screen.getByRole("button", { name: "Delete form" }));
    expect(api.remove).toHaveBeenCalledWith("acc1", "f1");
    expect(screen.queryByText("Website enquiry")).not.toBeInTheDocument();
  });

  it("puts the form back if the delete fails", async () => {
    const user = userEvent.setup();
    api.remove.mockRejectedValue({ message: "Lead form not found" });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Delete Website enquiry" }));
    await user.click(screen.getByRole("button", { name: "Delete form" }));
    expect(await screen.findByText("Website enquiry")).toBeInTheDocument();
  });

  it("hides edit and delete without permission", async () => {
    useAccountAccessStore.setState({ permissions: [PERMISSIONS.LEADS_FORMS.VIEW] } as never);
    renderPage();
    await screen.findByText("Website enquiry");
    expect(screen.queryByRole("button", { name: "Delete Website enquiry" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit Website enquiry" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View Website enquiry" })).toBeInTheDocument();
  });
});
