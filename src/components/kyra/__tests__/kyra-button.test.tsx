import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Link } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { KyraButton, kyraButtonClass } from "../kyra-button";

describe("KyraButton", () => {
  it("is a type=button by default and clicks", async () => {
    const onClick = vi.fn();
    render(<KyraButton onClick={onClick}>New lead</KyraButton>);
    const button = screen.getByRole("button", { name: "New lead" });
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("loading: spinner, busy, disabled, loading text", async () => {
    const onClick = vi.fn();
    render(
      <KyraButton loading loadingText="Saving…" onClick={onClick}>
        Save
      </KyraButton>,
    );
    const button = screen.getByRole("button", { name: "Saving…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-loading", "true");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps the label while loading when no loading text is given", () => {
    render(<KyraButton loading>Save</KyraButton>);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("styles a router link with asChild", () => {
    render(
      <MemoryRouter>
        <KyraButton asChild variant="secondary">
          <Link to="/x">Open</Link>
        </KyraButton>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Open" });
    expect(link).toHaveAttribute("href", "/x");
    expect(link.className).toContain("border");
  });

  it("gives each variant its own look", () => {
    expect(kyraButtonClass()).toContain("bg-[var(--ky-brand-solid)]");
    expect(kyraButtonClass({ variant: "danger" })).toContain("bg-[var(--ky-danger-bg)]");
    expect(kyraButtonClass({ variant: "danger-solid" })).toContain("bg-[var(--ky-danger)]");
    expect(kyraButtonClass({ variant: "link" })).not.toContain("h-10");
    expect(kyraButtonClass({ size: "icon-sm" })).toContain("size-9");
    expect(kyraButtonClass({ className: "w-full" })).toContain("w-full");
  });
});
