import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const snack = vi.hoisted(() => ({ enqueue: vi.fn(), close: vi.fn() }));
vi.mock("notistack", () => ({ enqueueSnackbar: snack.enqueue, closeSnackbar: snack.close }));

// Quill needs a real layout engine; a textarea stands in for it here.
vi.mock("react-quill-new", () => ({
  default: ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) => (
    <textarea aria-label="Message body" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const api = vi.hoisted(() => ({ send: vi.fn(), uploadUrl: vi.fn(), cancel: vi.fn(), templates: vi.fn(), ai: vi.fn(), sender: vi.fn() }));
vi.mock("../compose.api", async (orig) => ({ ...(await orig<typeof import("../compose.api")>()), composeApi: api }));

const plus = vi.hoisted(() => ({ signatures: vi.fn() }));
vi.mock("@/pages/EmailMarketing/services/email-plus.api", () => ({ emailPlusApi: plus }));

import { useAuthStore } from "@/stores";
import { sanitizeHtml } from "@/utils/sanitize-html";
import { composeProblems, EmailComposeWindow } from "../EmailComposeWindow";
import { draftKey, emptyDraft, isDraftEmpty, useEmailCompose } from "../compose.store";
import { addRecipients, parseRecipients } from "../recipient-field";
import { schedulePresets } from "../schedule-menu";

/** The window links to Templates and Signatures, so it needs a router. */
const renderCompose = () => render(<EmailComposeWindow />, { wrapper: MemoryRouter });

const ready = () => ({ ...emptyDraft(), to: [{ email: "asha@acme.com" }], subject: "Hello", html: "<p>Hi</p>" });

describe("compose helpers", () => {
  it("parses pasted recipient lists, names included", () => {
    expect(parseRecipients('Asha Rao <asha@acme.com>, ben@acme.com; "Cy" <cy@acme.io>')).toEqual([
      { email: "asha@acme.com", name: "Asha Rao" },
      { email: "ben@acme.com" },
      { email: "cy@acme.io", name: "Cy" },
    ]);
  });

  it("does not add the same address twice", () => {
    expect(addRecipients([{ email: "a@x.com" }], [{ email: "A@X.com" }, { email: "b@x.com" }]).map((r) => r.email)).toEqual(["a@x.com", "b@x.com"]);
  });

  it("explains what is missing before sending", () => {
    expect(composeProblems(emptyDraft())).toMatchObject({ to: expect.any(String), subject: expect.any(String), html: expect.any(String) });
    expect(composeProblems({ ...ready(), to: [{ email: "not-an-email" }] })?.to).toMatch(/red/);
    expect(composeProblems({ ...ready(), attachments: [{ id: "1", key: "k", name: "a.pdf", size: 1, contentType: "application/pdf", progress: 40 }] })?.attachments).toMatch(/uploading/);
    expect(composeProblems(ready())).toBeNull();
  });

  it("offers tomorrow morning / afternoon / Monday", () => {
    const wed = new Date(2026, 11, 9, 15, 0);
    const presets = schedulePresets(wed);
    expect(presets.map((p) => p.when.getDay())).toEqual([4, 4, 1]);
    expect(presets[0].when.getHours()).toBe(8);
    expect(presets[1].when.getHours()).toBe(13);
  });

  it("keys drafts by workspace and lead", () => {
    expect(draftKey("acc1", { leadId: "L1" })).toBe("kyra-email-draft:acc1:L1");
    expect(isDraftEmpty({ ...emptyDraft(), to: [{ email: "a@x.com" }], html: "<p><br></p>" })).toBe(true);
  });

  it("strips scripts and javascript: links from email HTML", () => {
    const out = sanitizeHtml('<p onclick="x()">Hi <a href="javascript:alert(1)">x</a><script>alert(1)</script><img src="https://a.com/i.png" onerror="y()"></p>');
    expect(out).not.toMatch(/script|onclick|onerror|javascript/);
    expect(out).toContain("https://a.com/i.png");
  });
});

describe("EmailComposeWindow", () => {
  beforeEach(() => {
    localStorage.clear();
    snack.enqueue.mockReset();
    api.send.mockReset().mockResolvedValue({ data: { doc: { id: "e1", status: "queued", scheduledAt: null } } });
    useAuthStore.setState({ accountId: "acc1", accountName: "Northstar", user: { email: "asha@kyra.test", firstName: "Asha", lastName: "Rao" } as never });
    useEmailCompose.setState({ open: false, mode: "normal", context: {}, draft: emptyDraft(), session: 0 });
    plus.signatures.mockReset().mockResolvedValue({ data: { docs: [] } });
    api.templates.mockReset().mockResolvedValue({ data: { docs: [] } });
    api.sender.mockReset().mockReturnValue(new Promise(() => undefined));
  });
  afterEach(() => vi.useRealTimers());

  const openFor = () => act(() => useEmailCompose.getState().openCompose({ leadId: "L1", title: "Email to Ben", to: [{ email: "ben@acme.com", name: "Ben" }] }));

  it("opens with the lead filled in, sender and reply-to shown", () => {
    renderCompose();
    openFor();
    expect(screen.getByRole("dialog", { name: "Email to Ben" })).toBeInTheDocument();
    expect(screen.getByText("ben@acme.com")).toBeInTheDocument();
    expect(screen.getByText("Asha Rao via Northstar")).toBeInTheDocument();
    expect(screen.getByText(/replies go to asha@kyra.test/)).toBeInTheDocument();
  });

  it("won't send without a subject and message, and says why", async () => {
    renderCompose();
    openFor();
    await userEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Add a subject.");
    expect(api.send).not.toHaveBeenCalled();
  });

  it("sends after the undo window, and Undo brings the message back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderCompose();
    openFor();
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Quote" } });
    fireEvent.change(screen.getByLabelText("Message body"), { target: { value: "<p>Hi {{name}}</p>" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(snack.enqueue).toHaveBeenCalledWith("Sending…", expect.objectContaining({ autoHideDuration: 5000 }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(api.send).toHaveBeenCalledWith("acc1", expect.objectContaining({ to: ["ben@acme.com"], subject: "Quote", leadId: "L1", scheduledAt: null }));

    // Second message: undo it.
    openFor();
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Oops" } });
    fireEvent.change(screen.getByLabelText("Message body"), { target: { value: "<p>Wrong</p>" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    const action = snack.enqueue.mock.calls.at(-1)![1].action as (k: string) => React.ReactElement;
    render(action("k"));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(api.send).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Subject")).toHaveValue("Oops");
  });

  it("puts the message back if sending fails", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.send.mockRejectedValue({ message: "SES is down" });
    renderCompose();
    openFor();
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Quote" } });
    fireEvent.change(screen.getByLabelText("Message body"), { target: { value: "<p>Hi</p>" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(screen.getByLabelText("Subject")).toHaveValue("Quote");
    expect(snack.enqueue).toHaveBeenLastCalledWith("SES is down", expect.objectContaining({ variant: "error" }));
  });

  it("minimises to a bar and restores; Ctrl+Enter sends", async () => {
    renderCompose();
    openFor();
    await userEvent.click(screen.getByRole("button", { name: "Minimise" }));
    expect(screen.queryByLabelText("Subject")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Quote" } });
    const body = screen.getByLabelText("Message body");
    fireEvent.change(body, { target: { value: "<p>Hi</p>" } });
    body.focus();
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    expect(snack.enqueue).toHaveBeenCalledWith("Sending…", expect.anything());
  });

  it("keeps an unsent draft for the lead and offers it back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { unmount } = renderCompose();
    openFor();
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Half written" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    act(() => useEmailCompose.getState().close());
    unmount();

    renderCompose();
    openFor();
    expect(screen.getByLabelText("Subject")).toHaveValue("Half written");
    expect(screen.getByText(/unsent draft is back/)).toBeInTheDocument();
  });

  it("adds the default signature under the message when sending", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    plus.signatures.mockResolvedValue({ data: { docs: [{ id: "s1", name: "Main", html: "<p>Asha Rao, Northstar</p>", isDefault: true }] } });
    renderCompose();
    openFor();
    expect(await screen.findByText("Asha Rao, Northstar")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Quote" } });
    fireEvent.change(screen.getByLabelText("Message body"), { target: { value: "<p>Hi</p>" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(api.send.mock.calls[0][1].html).toBe("<p>Hi</p><p><br></p><div>-- <br><p>Asha Rao, Northstar</p></div>");
  });

  it("offers to add a signature when there is none", async () => {
    renderCompose();
    openFor();
    expect(await screen.findByRole("link", { name: /Add a signature/ })).toHaveAttribute("href", expect.stringMatching(/acc1.*\/email-marketing\/signatures$/));
  });

  it("links straight to a new template when there are none", async () => {
    renderCompose();
    openFor();
    await userEvent.click(screen.getByRole("button", { name: "Insert template" }));
    expect(await screen.findByRole("link", { name: /Create a template/ })).toHaveAttribute("href", expect.stringMatching(/acc1.*\/email-marketing\/templates\?new=1$/));
  });

  it("says when mail goes from the shared address and links to connecting your own", async () => {
    api.sender.mockResolvedValue({
      data: { doc: { status: "not_connected", fromName: "Asha Rao via Northstar", fromEmail: "support@kyra.test", replyTo: "asha@northstar.in", sharedEmail: "support@kyra.test", ownEmail: "asha@northstar.in", domain: "northstar.in" } },
    });
    renderCompose();
    openFor();
    const link = await screen.findByRole("link", { name: "Send from your own email" });
    expect(link).toHaveAttribute("href", expect.stringMatching(/deliverability\?domain=northstar\.in$/));
    expect(screen.getByRole("note")).toHaveTextContent("People see “Asha Rao via Northstar” <support@kyra.test>.");
  });

  it("shows your own address with a check once it's connected", async () => {
    api.sender.mockResolvedValue({
      data: { doc: { status: "connected", fromName: "Asha Rao", fromEmail: "asha@northstar.in", replyTo: "asha@northstar.in", sharedEmail: "support@kyra.test", ownEmail: "asha@northstar.in", domain: "northstar.in" } },
    });
    renderCompose();
    openFor();
    expect(await screen.findByLabelText("Your own address is connected")).toBeInTheDocument();
    expect(screen.getByText("<asha@northstar.in>", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Send from your own email" })).not.toBeInTheDocument();
  });
});
