import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Message from "../components/Messages/Message";
import MessageWrapper, { linkLabel } from "../components/Messages/MessageWraper";

// Chat bubble: a failed send shows a readable reason (long links shortened) and Retry.

const META =
  "Message failed to send because your WhatsApp Business account currency is not configured. Visit https://business.facebook.com/billing_hub/accounts/details/?business_id=1&asset_id=2&wizard_name=CHANGE_COUNTRY_CURRENCY to resolve this issue.";

describe("chat bubble", () => {
  it("names links instead of printing them", () => {
    expect(linkLabel("https://business.facebook.com/billing_hub/x?y=1")).toBe("Meta Business settings");
    expect(linkLabel("https://www.example.com/a/b")).toBe("example.com");
  });

  it("shows why a message failed, with a short link and Retry", async () => {
    const onRetry = vi.fn();
    render(
      <MessageWrapper isIncoming={false} status="failed" error={{ details: META }} onRetry={onRetry} timestamp="2026-12-11T08:53:00Z">
        <p>Here is sample template message for testing</p>
      </MessageWrapper>,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Message not sent");
    expect(alert).toHaveTextContent("currency is not configured");
    expect(alert).not.toHaveTextContent("billing_hub");
    const link = screen.getByRole("link", { name: /meta business settings/i });
    expect(link).toHaveAttribute("href", expect.stringContaining("business.facebook.com/billing_hub"));
    expect(link).toHaveAttribute("target", "_blank");
    await userEvent.setup().click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("marks read messages and shows no error box when sent", () => {
    render(
      <MessageWrapper isIncoming={false} status="read" timestamp="2026-12-11T08:53:00Z">
        <p>Hi</p>
      </MessageWrapper>,
    );
    expect(screen.getByLabelText("Read")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when a file was deleted to free space", () => {
    render(<Message message={{ messageId: "m1", type: "image", from: "user", createdAt: "2026-12-11T08:53:00Z", media: { type: "image", removedAt: "2026-12-11T09:00:00Z" } } as never} />);
    expect(screen.getByText("Photo removed to free up space")).toBeInTheDocument();
  });
});
