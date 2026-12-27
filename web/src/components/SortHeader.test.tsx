import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { Table } from "@mantine/core";
import SortHeader, { type SortDir } from "./SortHeader";
import { renderWithProviders, screen } from "../test/render";

type Field = "name" | "email";

function renderHeader(activeField: Field, activeDir: SortDir, onToggle: (field: Field) => void = vi.fn()) {
  return renderWithProviders(
    <Table>
      <Table.Thead>
        <Table.Tr>
          <SortHeader<Field> field="name" label="Name" activeField={activeField} activeDir={activeDir} onToggle={onToggle} />
        </Table.Tr>
      </Table.Thead>
    </Table>,
  );
}

describe("SortHeader", () => {
  test.each([
    ["name", "asc", "ascending"],
    ["name", "desc", "descending"],
    ["email", "asc", "none"],
  ] as const)("sorted by %s %s, the cell reads aria-sort=%s", (field, dir, expected) => {
    renderHeader(field, dir);
    expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", expected);
  });

  test("holds a second control beside its button, and is still named by its label alone", () => {
    renderWithProviders(
      <Table>
        <Table.Thead>
          <Table.Tr>
            <SortHeader<Field>
              field="name"
              label="Name"
              activeField="name"
              activeDir="asc"
              onToggle={vi.fn()}
              help={<button type="button">About Name</button>}
            />
          </Table.Tr>
        </Table.Thead>
      </Table>,
    );
    expect(screen.getByRole("columnheader", { name: "Name" })).toContainElement(
      screen.getByRole("button", { name: "About Name" }),
    );
  });

  test("its button toggles its field", async () => {
    const onToggle = vi.fn();
    renderHeader("email", "asc", onToggle);
    await userEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(onToggle).toHaveBeenCalledWith("name");
  });
});
