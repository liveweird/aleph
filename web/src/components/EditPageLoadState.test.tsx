import { describe, expect, test } from "vitest";
import EditPageLoadState from "./EditPageLoadState";
import { renderWithProviders, screen } from "../test/render";

const state = (isLoading: boolean) => (
  <EditPageLoadState isLoading={isLoading} message="User not found." backTo="/users" backLabel="Back to users" />
);

describe("EditPageLoadState", () => {
  test("shows the spinner while loading", () => {
    renderWithProviders(state(true));
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("then the failure with a way back", () => {
    renderWithProviders(state(false));
    expect(screen.getByRole("alert")).toHaveTextContent("User not found.");
    expect(screen.getByRole("link", { name: "Back to users" })).toHaveAttribute("href", "/users");
  });
});
