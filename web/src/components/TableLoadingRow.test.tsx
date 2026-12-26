import { Table } from "@mantine/core";
import { describe, expect, test } from "vitest";
import TableLoadingRow from "./TableLoadingRow";
import { renderWithProviders, screen } from "../test/render";

describe("TableLoadingRow", () => {
  test("spans the table with the one spinner", () => {
    renderWithProviders(
      <Table>
        <Table.Tbody>
          <TableLoadingRow colSpan={4} />
        </Table.Tbody>
      </Table>,
    );
    expect(screen.getByRole("cell")).toHaveAttribute("colspan", "4");
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument();
  });
});
