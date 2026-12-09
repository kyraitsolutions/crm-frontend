import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { KyraDateTimePicker, nextSlot, timeForDay } from "../date-time/kyra-date-time-picker";

function Harness({ initial = null, min }: { initial?: Date | null; min?: Date }) {
  const [value, setValue] = useState<Date | null>(initial);
  return (
    <>
      <KyraDateTimePicker value={value} onChange={setValue} min={min} />
      <output data-testid="value">{value ? `${value.getFullYear()}-${value.getMonth() + 1}-${value.getDate()} ${value.getHours()}:${String(value.getMinutes()).padStart(2, "0")}` : "none"}</output>
    </>
  );
}

const value = () => screen.getByTestId("value").textContent;

describe("KyraDateTimePicker", () => {
  it("picks a day at 10:00 AM, then keeps the time when the day changes", async () => {
    const user = userEvent.setup();
    render(<Harness initial={null} min={new Date(2026, 11, 9, 8, 0)} />);
    // Opens on the min month.
    expect(screen.getByRole("grid", { name: "December 2026" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Friday 11 December 2026/ }));
    expect(value()).toBe("2026-12-11 10:00");
    await user.click(screen.getByRole("button", { name: "3:00 PM" }));
    expect(value()).toBe("2026-12-11 15:00");
    await user.click(screen.getByRole("button", { name: /Monday 14 December 2026/ }));
    expect(value()).toBe("2026-12-14 15:00");
  });

  it("disables days before min and doesn't page before its month", async () => {
    render(<Harness min={new Date(2026, 11, 9, 8, 0)} />);
    expect(screen.getByRole("button", { name: /Tuesday 8 December 2026/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Wednesday 9 December 2026/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
  });

  it("moves between months and across the year", async () => {
    const user = userEvent.setup();
    render(<Harness min={new Date(2026, 11, 9)} />);
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByRole("grid", { name: "January 2027" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Friday 1 January 2027/ }));
    expect(value()).toBe("2027-1-1 10:00");
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByRole("grid", { name: "December 2026" })).toBeInTheDocument();
  });

  it("steps hours and minutes, switches AM/PM and accepts typed digits", async () => {
    const user = userEvent.setup();
    render(<Harness initial={new Date(2026, 11, 10, 10, 0)} min={new Date(2026, 11, 9)} />);
    await user.click(screen.getByRole("button", { name: "Hour up" }));
    expect(value()).toBe("2026-12-10 11:00");
    await user.click(screen.getByRole("button", { name: "Minute up" }));
    expect(value()).toBe("2026-12-10 11:15");
    await user.click(screen.getByRole("button", { name: "Minute down" }));
    await user.click(screen.getByRole("button", { name: "Minute down" }));
    expect(value()).toBe("2026-12-10 10:45"); // wraps into the previous hour
    await user.click(screen.getByRole("radio", { name: "PM" }));
    expect(value()).toBe("2026-12-10 22:45");
    expect(screen.getByRole("spinbutton", { name: "Hour" })).toHaveAttribute("aria-valuetext", "10");

    screen.getByRole("spinbutton", { name: "Minute" }).focus();
    await user.keyboard("07");
    expect(value()).toBe("2026-12-10 22:07");
    screen.getByRole("spinbutton", { name: "Hour" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(value()).toBe("2026-12-10 21:07");
    await user.keyboard("3");
    expect(value()).toBe("2026-12-10 15:07"); // 3 PM: keeps PM
  });

  it("keyboard: arrows move days, Enter picks, PageDown changes month", async () => {
    const user = userEvent.setup();
    render(<Harness initial={new Date(2026, 11, 10, 9, 0)} min={new Date(2026, 11, 9)} />);
    screen.getByRole("button", { name: /Thursday 10 December 2026/ }).focus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(screen.getByRole("button", { name: /Friday 18 December 2026/ })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(value()).toBe("2026-12-18 9:00");
    await user.keyboard("{PageDown}");
    expect(screen.getByRole("grid", { name: "January 2027" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Monday 18 January 2027/ })).toHaveFocus();
    // Never before min.
    await user.keyboard("{PageUp}{PageUp}");
    expect(screen.getByRole("button", { name: /Wednesday 9 December 2026/ })).toHaveFocus();
  });

  it("warns when the chosen time has passed", () => {
    render(<Harness initial={new Date(2026, 11, 9, 7, 0)} min={new Date(2026, 11, 9, 8, 0)} />);
    expect(screen.getByRole("alert")).toHaveTextContent("That time has passed");
  });

  it("works out sensible default times", () => {
    expect(nextSlot(new Date(2026, 0, 1, 14, 7))).toEqual({ h: 14, m: 15 });
    expect(nextSlot(new Date(2026, 0, 1, 14, 15))).toEqual({ h: 14, m: 30 });
    const min = new Date(2026, 11, 9, 16, 40);
    expect(timeForDay(new Date(2026, 11, 9), null, min)).toEqual({ h: 16, m: 45 }); // today, after 10: next slot
    expect(timeForDay(new Date(2026, 11, 10), null, min)).toEqual({ h: 10, m: 0 });
    expect(timeForDay(new Date(2026, 11, 9), null, new Date(2026, 11, 9, 8, 0))).toEqual({ h: 10, m: 0 });
    expect(timeForDay(new Date(2026, 11, 9), null, new Date(2026, 11, 9, 23, 55))).toEqual({ h: 23, m: 45 });
  });
});
