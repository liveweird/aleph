import { describe, expect, test } from "vitest";
import userEvent from "@testing-library/user-event";
import { useNavigationType } from "react-router-dom";
import { renderWithProviders, screen } from "../test/render";
import RepositoryNav from "./RepositoryNav";

function Arrived() {
  return <output>{useNavigationType()}</output>;
}

describe("RepositoryNav", () => {
  // A second entry for the page one is on would make the first Back seem to do nothing.
  test.each([
    ["/repositories/3/elements", "REPLACE"],
    ["/repositories/3/elements?external=on", "REPLACE"],
    // A query is a place of its own, which Back returns to.
    ["/repositories/3/elements#query=x", "PUSH"],
    ["/repositories/3/elements?external=on#query=x", "PUSH"],
    ["/repositories/3/files", "PUSH"],
    // With a period, which the link carries: still the page one is on, in whatever order the address says the two.
    ["/repositories/3/elements?last=30d", "REPLACE"],
    ["/repositories/3/elements?last=30d&external=on", "REPLACE"],
    ["/repositories/3/elements?external=on&since=2024-01-01", "REPLACE"],
    ["/repositories/3/elements?last=30d&external=on#query=x", "PUSH"],
    ["/repositories/3/elements?last=30d&external=on&view=x", "PUSH"],
  ])("follows the link to the elements from %s by %s", async (route, how) => {
    renderWithProviders(
      <>
        <RepositoryNav repositoryId={3} />
        <Arrived />
      </>,
      { route },
    );

    await userEvent.click(screen.getByRole("link", { name: "Elements" }));

    expect(screen.getByRole("status")).toHaveTextContent(how);
  });

  test("writes the period into its links, and leaves libraries to the pages", () => {
    renderWithProviders(<RepositoryNav repositoryId={3} />, { route: "/repositories/3/elements?external=on&last=30d" });

    expect(screen.getByRole("link", { name: "Files" })).toHaveAttribute("href", "/repositories/3/files?last=30d");
  });
});
