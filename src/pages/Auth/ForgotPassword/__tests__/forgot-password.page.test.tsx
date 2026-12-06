import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { server } from "@/test/msw/server";
import ForgotPasswordPage from "../forgotPassword.page";

// Guards the recovery contract (crm-backend README "Password recovery"):
// forgot-password { email } → verify-otp { email, otp } → doc = token → reset-password { resetToken, newPassword }.

const FORGOT_URL = "*/auth/forgot-password";
const VERIFY_URL = "*/auth/verify-otp";
const RESET_URL = "*/auth/reset-password";
const STRONG = "Kyra#2026pass";

const ok = (doc: unknown = {}, status = 201) =>
  HttpResponse.json({ success: true, responseStatusCode: status, responseMessage: "ok", result: { doc } }, { status });
const fail = (status: number, code?: string, message = "Error") =>
  HttpResponse.json({ success: false, responseStatusCode: status, responseMessage: message, code }, { status });

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/forgot-password"]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/login" element={<p>Sign in page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const requestLink = async (email = "  priya@aarohi.in ") => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Work email"), email);
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
  return user;
};

describe("Forgot password page", () => {
  it("sends the trimmed email and shows Check your inbox", async () => {
    let body: unknown;
    server.use(
      http.post(FORGOT_URL, async ({ request }) => {
        body = await request.json();
        return ok();
      }),
    );
    renderPage();
    await requestLink();

    expect(await screen.findByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    expect(screen.getByText("priya@aarohi.in")).toBeInTheDocument();
    expect(body).toEqual({ email: "priya@aarohi.in" });
    expect(screen.getByRole("button", { name: /Resend reset link in/ })).toBeDisabled();
    // Company domain: we can't know the webmail, so no "Open …" button.
    expect(screen.queryByRole("button", { name: /^Open / })).not.toBeInTheDocument();
  });

  it("offers Open Gmail for a gmail address", async () => {
    server.use(http.post(FORGOT_URL, () => ok()));
    renderPage();
    await requestLink("priya@gmail.com");
    expect(await screen.findByRole("button", { name: "Open Gmail" })).toBeInTheDocument();
  });

  it("validates the email before calling the API", async () => {
    let called = false;
    server.use(
      http.post(FORGOT_URL, () => {
        called = true;
        return ok();
      }),
    );
    renderPage();
    await requestLink("not-an-email");
    expect(await screen.findByText(/Enter a valid email/)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it("shows the rate-limit message", async () => {
    server.use(http.post(FORGOT_URL, () => fail(429, "OTP_RATE_LIMITED", "Too many reset emails requested. Try again in a few minutes.")));
    renderPage();
    await requestLink();
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts");
  });

  it("code path: verifies the code, sets the new password, then Password updated", async () => {
    let verifyBody: unknown;
    let resetBody: unknown;
    server.use(
      http.post(FORGOT_URL, () => ok()),
      http.post(VERIFY_URL, async ({ request }) => {
        verifyBody = await request.json();
        return ok("reset-token-1");
      }),
      http.post(RESET_URL, async ({ request }) => {
        resetBody = await request.json();
        return ok({ email: "priya@aarohi.in" });
      }),
    );
    renderPage();
    const user = await requestLink();

    await user.click(await screen.findByRole("button", { name: "Have a code? Enter it instead" }));
    await user.type(screen.getByLabelText("Digit 1"), "123456");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByRole("heading", { name: "Set new password" })).toBeInTheDocument();
    expect(verifyBody).toEqual({ email: "priya@aarohi.in", otp: "123456" });

    await user.type(screen.getByLabelText("New password"), STRONG);
    await user.type(screen.getByLabelText("Confirm new password"), STRONG);
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("heading", { name: "Password updated" })).toBeInTheDocument();
    expect(resetBody).toEqual({ resetToken: "reset-token-1", newPassword: STRONG });

    await user.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(await screen.findByText("Sign in page")).toBeInTheDocument();
  });

  it("shows Code expired and blocks Continue", async () => {
    server.use(
      http.post(FORGOT_URL, () => ok()),
      http.post(VERIFY_URL, () => fail(400, "OTP_EXPIRED", "Code expired")),
    );
    renderPage();
    const user = await requestLink();
    await user.click(await screen.findByRole("button", { name: "Have a code? Enter it instead" }));
    await user.type(screen.getByLabelText("Digit 1"), "123456");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent("Code expired");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("blocks a weak or mismatched password without calling the API", async () => {
    let called = false;
    server.use(
      http.post(FORGOT_URL, () => ok()),
      http.post(VERIFY_URL, () => ok("reset-token-1")),
      http.post(RESET_URL, () => {
        called = true;
        return ok();
      }),
    );
    renderPage();
    const user = await requestLink();
    await user.click(await screen.findByRole("button", { name: "Have a code? Enter it instead" }));
    await user.type(screen.getByLabelText("Digit 1"), "123456");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await user.type(await screen.findByLabelText("New password"), "short");
    await user.type(screen.getByLabelText("Confirm new password"), "other");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByText("Your password doesn't meet all the rules below.")).toBeInTheDocument();
    expect(screen.getByText("Passwords don't match.")).toBeInTheDocument();
    expect(called).toBe(false);
  });
});
