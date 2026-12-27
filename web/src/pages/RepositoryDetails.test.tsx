import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Route, Routes } from "react-router-dom";
import { repositoryResponse } from "../test/fixtures";
import { jsonResponse, mockFetch } from "../test/http";
import { renderWithProviders, screen } from "../test/render";
import { signInAsUser } from "../test/session";
import RepositoryDetails from "./RepositoryDetails";

function renderPage(route = "/repositories/3") {
  return renderWithProviders(
    <Routes>
      <Route path="/repositories/:id" element={<RepositoryDetails />} />
      <Route path="/repositories" element={<p>the list</p>} />
    </Routes>,
    { route },
  );
}

const stubRead = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", mockFetch([{ match: "/api/v1/repositories/3", respond: () => jsonResponse(status, body) }]));

describe("Repository page", () => {
  beforeEach(() => signInAsUser());

  afterEach(() => vi.unstubAllGlobals());

  test("shows the name, the folder and when it was added", async () => {
    stubRead(200, repositoryResponse());
    renderPage();
    expect(screen.getByRole("heading", { level: 2, name: "Repository" })).toBeInTheDocument();
    expect(screen.getByLabelText("Loading…")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { level: 2, name: "Shop" })).toBeInTheDocument();
    expect(screen.getByText("Folder").nextElementSibling).toHaveTextContent("kotlin/shop");
    // The day depends on the time zone of the run; the year does not.
    expect(screen.getByText("Added").nextElementSibling).toHaveTextContent("2026");
    expect(screen.getByRole("link", { name: "Back to repositories" })).toHaveAttribute("href", "/repositories");
  });

  test("says that a removed repository no longer exists", async () => {
    stubRead(404, { title: "Not Found" });
    renderPage();
    expect(await screen.findByText("This repository no longer exists.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to repositories" })).toHaveAttribute("href", "/repositories");
  });

  test("tags any other failure with its status", async () => {
    stubRead(500, { title: "Server error" });
    renderPage();
    expect(await screen.findByText("Load failed (500)")).toBeInTheDocument();
  });

  test("an address that names no id goes to the list", () => {
    vi.stubGlobal("fetch", mockFetch([]));
    renderPage("/repositories/shop");
    expect(screen.getByText("the list")).toBeInTheDocument();
  });
});
