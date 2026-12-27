import { Table } from "@mantine/core";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { renderWithProviders, screen } from "../test/render";
import DataTable from "./DataTable";
import ScrollRegion from "./ScrollRegion";

function renderRegion() {
  renderWithProviders(
    <ScrollRegion label="Counts" minWidth={600}>
      <DataTable label="Counts">
        <Table.Tbody />
      </DataTable>
    </ScrollRegion>,
  );
  const region = screen.getByRole("region", { name: "Counts" });
  region.scrollBy = vi.fn();
  return region;
}

const widen = (region: HTMLElement, scrollWidth: number) => {
  Object.defineProperty(region, "scrollWidth", { configurable: true, value: scrollWidth });
  Object.defineProperty(region, "clientWidth", { configurable: true, value: 300 });
};

describe("a scrolled table", () => {
  test("is a keyboard stop that the arrows scroll while it is wider than its box", async () => {
    const region = renderRegion();
    const user = userEvent.setup();
    widen(region, 600);
    await user.tab();
    expect(region).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowLeft}");
    expect(vi.mocked(region.scrollBy).mock.calls).toEqual([[{ left: 40 }], [{ left: -40 }]]);
  });

  test("leaves other keys, and a table that fits, alone", async () => {
    const region = renderRegion();
    const user = userEvent.setup();
    region.focus();
    widen(region, 300);
    await user.keyboard("{ArrowRight}");
    widen(region, 600);
    await user.keyboard("{ArrowDown}{Shift>}{ArrowRight}{/Shift}");
    expect(region.scrollBy).not.toHaveBeenCalled();
  });
});
