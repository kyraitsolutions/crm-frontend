import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { server } from "@/test/msw/server";
import { ResetPasswordPage } from "../reset-password.page";

// Link from the email: /reset-password#token=… → reset-password/check → form → reset-password.

const CHECK_URL = "*/auth/reset-password/check";
const RESET_URL = "*/auth/reset-password";
const STRONG = "Kyra#2026pass";

const ok = (doc: unknown = {}, status = 200) =>
  HttpResponse.json({ success: true, responseStatusCode: status, responseMessage: "ok", result: { doc } }, { status });
const fail = (status: number, code?: string) =>
  HttpResponse.json({ success: false, responseStatusCode: status, responseMessage: "Error", code }, { status });

const openLink = (url: string) => {
  window.history.replaceState(null, "", url);
  return render(
    <MemoryRouter initialEntries={["/reset-password"]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/forgot-password" element={<p>Forgot password page</p>} />
        <Route path="/login" element={<p>Sign in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
};

describe("Reset password page (email link)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("checks the link, hides the token from the URL, and updates the password", async () => {
    let checkBody: unknown;
    let resetBody: unknown;
    server.use(
      http.post(CHECK_URL, async ({ request }) => {
        checkBody = await request.json();
        return ok({ email: "priya@aarohi.in" });
      }),
      http.post(RESET_URL, async ({ request }) => {
        resetBody = await request.json();
        return ok({ email: "priya@aarohi.in" }, 201);
      }),
    );
    openLink("/reset-password#token=link-token-1");
    expect(window.location.hash).toBe("");

    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("New password"), STRONG);
    await user.type(screen.getByLabelText("Confirm new password"), STRONG);
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("heading", { name: "Password updated" })).toBeInTheDocument();
    expect(checkBody).toEqual({ resetToken: "link-token-1" });
    expect(resetBody).toEqual({ resetToken: "link-token-1", newPassword: STRONG });
  });

  it("explains an expired link and offers a new one", async () => {
    server.use(http.post(CHECK_URL, () => fail(401, "RESET_LINK_EXPIRED")));
    openLink("/reset-password#token=old");

    expect(await screen.findByRole("alert")).toHaveTextContent("This link has expired");
    await userEvent.setup().click(screen.getByRole("button", { name: "Request a new link" }));
    expect(await screen.findByText("Forgot password page")).toBeInTheDocument();
  });

  it("treats a link without a token as invalid (no API call)", async () => {
    let called = false;
    server.use(
      http.post(CHECK_URL, () => {
        called = true;
        return ok();
      }),
    );
    openLink("/reset-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("This link isn't valid");
    expect(called).toBe(false);
  });

  it("switches to 'already used' if the link dies before submit", async () => {
    server.use(
      http.post(CHECK_URL, () => ok({ email: "priya@aarohi.in" })),
      http.post(RESET_URL, () => fail(401, "RESET_LINK_USED")),
    );
    openLink("/reset-password#token=link-token-1");

    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("New password"), STRONG);
    await user.type(screen.getByLabelText("Confirm new password"), STRONG);
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This link was already used");
  });
});
