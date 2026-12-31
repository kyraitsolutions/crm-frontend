import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import Tags, { tagColor } from "../Tags";

const open = async (user: ReturnType<typeof userEvent.setup>, name = "Edit tags") => {
  await user.click(screen.getByRole("button", { name }));
  return screen.findByRole("dialog", { name: "Edit tags" });
};

describe("Tags", () => {
  it("shows the tags, and nothing to edit without permission", () => {
    render(<Tags tags={[{ label: "enterprise" }, { label: "demo" }]} canEdit={false} onSave={vi.fn()} />);
    const list = screen.getByRole("list", { name: "Tags" });
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["enterprise", "demo"]);
    expect(screen.queryByRole("button", { name: /tag/i })).not.toBeInTheDocument();
  });

  it("adds with Enter, removes, and saves the whole list", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(true);
    render(<Tags tags={[{ label: "demo" }]} onSave={onSave} />);

    const dialog = await open(user);
    await user.type(within(dialog).getByRole("textbox", { name: "New tag" }), "Follow up{Enter}");
    await user.click(within(dialog).getByRole("button", { name: "Remove tag demo" }));
    expect(within(within(dialog).getByRole("list", { name: "Tags on this record" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Follow up"]);

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith([{ label: "Follow up" }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps a tag still in the box when Save is pressed, and splits a comma list", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Tags tags={[]} onSave={onSave} />);

    const dialog = await open(user, "Add tag");
    await user.type(within(dialog).getByRole("textbox", { name: "New tag" }), "vip, goa ,  vip");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith([{ label: "vip" }, { label: "goa" }]);
  });

  it("says when a tag is already there, and Cancel throws the draft away", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Tags tags={[{ label: "Demo" }]} onSave={onSave} />);

    let dialog = await open(user);
    await user.type(within(dialog).getByRole("textbox", { name: "New tag" }), "demo");
    expect(within(dialog).getByText("“demo” is already on the list.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Add this tag" })).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: "Remove tag Demo" }));
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(within(screen.getByRole("list", { name: "Tags" })).getByText("Demo")).toBeInTheDocument();

    dialog = await open(user);
    expect(within(dialog).getByRole("button", { name: "Remove tag Demo" })).toBeInTheDocument();
  });

  it("stays open when saving fails", async () => {
    const user = userEvent.setup();
    render(<Tags tags={[]} onSave={vi.fn().mockResolvedValue(false)} />);
    const dialog = await open(user, "Add tag");
    await user.type(within(dialog).getByRole("textbox", { name: "New tag" }), "hot");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(screen.getByRole("dialog", { name: "Edit tags" })).toBeInTheDocument();
  });

  it("offers suggestions and a colour for chat tags", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Tags tags={[{ label: "warm", color: "#eab308" }]} withColors suggestions={["hot", "warm", "cold"]} onSave={onSave} />);

    const dialog = await open(user);
    expect(within(dialog).queryByRole("button", { name: "warm" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Pink" }));
    await user.click(within(dialog).getByRole("button", { name: "hot" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith([{ label: "warm", color: "#eab308" }, { label: "hot", color: "#ec4899" }]);
  });

  it("gives a tag the same colour every time", () => {
    expect(tagColor("Enterprise")).toBe(tagColor("enterprise"));
  });
});
