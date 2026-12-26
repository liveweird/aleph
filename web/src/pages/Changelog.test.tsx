import { afterEach, describe, expect, test } from "vitest";
import Changelog from "./Changelog";
import { CHANGELOG } from "../changelog/entries";
import { APP_VERSION } from "../changelog/version";
import i18n from "../i18n";
import { renderWithProviders, screen } from "../test/render";

const STORAGE_KEY = "aleph.changelog";

describe("Changelog page", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  test("renders one timeline entry per release with version and date", () => {
    renderWithProviders(<Changelog />);
    for (const entry of CHANGELOG) {
      expect(screen.getByText(`v${entry.version}`)).toBeInTheDocument();
      expect(screen.getAllByText(entry.date).length).toBeGreaterThan(0);
    }
  });

  test("shows the English bodies by default", () => {
    renderWithProviders(<Changelog />);
    expect(screen.getByRole("heading", { level: 2, name: "Changelog" })).toBeInTheDocument();
    expect(screen.getByText("The first version of Aleph")).toBeInTheDocument();
  });

  test("shows the Polish bodies when the UI language is Polish", async () => {
    await i18n.changeLanguage("pl");
    renderWithProviders(<Changelog />);
    expect(screen.getByRole("heading", { level: 2, name: "Historia zmian" })).toBeInTheDocument();
    expect(screen.getByText("Pierwsza wersja Aleph")).toBeInTheDocument();
    expect(screen.queryByText("The first version of Aleph")).not.toBeInTheDocument();
  });

  test("marks the current version as seen on mount", () => {
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    renderWithProviders(<Changelog />);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({ seenVersion: APP_VERSION });
  });

  test.each(["{not valid json", JSON.stringify({ seenVersion: 3 })])(
    "tolerates the stored state %s and still marks seen",
    (stored) => {
      localStorage.setItem(STORAGE_KEY, stored);
      renderWithProviders(<Changelog />);
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({ seenVersion: APP_VERSION });
    },
  );
});
