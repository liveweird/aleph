import { describe, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { SourceScope } from "../hooks/useSourceScope";
import i18n from "../i18n";
import { sourceOf } from "../utils/sourceLinks";
import { currentRevision } from "../test/fixtures";
import { renderWithProviders, screen } from "../test/render";
import { InSourceScope } from "../test/sourceScope";
import CommitRef from "./CommitRef";
import QualifiedName from "./QualifiedName";
import SourcePlace, { PlaceLink } from "./SourcePlace";

const SHA = currentRevision.commit.id;
const REPOSITORY = "https://github.com/acme/shop";

describe("the ways to the source control", () => {
  test("stand beside a place, opening a new tab that learns nothing of where it was opened from", () => {
    renderWithProviders(
      <InSourceScope>
        <SourcePlace path="src/Cart.kt" lineStart={3} lineEnd={5} />
      </InSourceScope>,
    );
    const link = screen.getByRole("link", { name: "Open src/Cart.kt:3-5 in github.com/acme/shop" });
    expect(link).toHaveAttribute("href", `${REPOSITORY}/blob/${SHA}/src/Cart.kt#L3-L5`);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("are no part of the link to the element that the words make, and both are reached by keyboard", async () => {
    const onOpen = vi.fn();
    renderWithProviders(
      <InSourceScope>
        <SourcePlace path="src/Cart.kt" elementId={7} onOpen={onOpen} />
      </InSourceScope>,
    );
    // The names of a path stand in elements of their own, so the link's name is read from its end.
    const words = screen.getByRole("link", { name: /Cart\.kt$/ });
    const icon = screen.getByRole("link", { name: "Open src/Cart.kt in github.com/acme/shop" });
    expect(words).toHaveAttribute("href", "/repositories/1/element?revision=5&id=7");
    expect(words).not.toContainElement(icon);
    expect(icon).not.toContainElement(words);

    await userEvent.tab();
    expect(words).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(7);
    await userEvent.tab();
    expect(icon).toHaveFocus();
  });

  test("lead to the whole path where only the file's name is written, and name what cannot be seen", () => {
    renderWithProviders(
      <InSourceScope>
        <SourcePlace path={"src/a\u202ekt.kt"} shown="Cart.kt" lineStart={9} />
      </InSourceScope>,
    );
    expect(screen.getByText("Cart.kt")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open src/a\\u202Ekt.kt:9 in github.com/acme/shop" })).toHaveAttribute(
      "href",
      `${REPOSITORY}/blob/${SHA}/src/a%E2%80%AEkt.kt#L9`,
    );
  });

  test("stand beside a commit, and as an icon alone for a place told in other words", () => {
    renderWithProviders(
      <InSourceScope>
        <CommitRef commit={SHA} />
        <PlaceLink path="src/Cart.kt" />
      </InSourceScope>,
    );
    expect(screen.getByText("0123456789")).toHaveAttribute("title", SHA);
    expect(screen.getByRole("link", { name: "Open commit 0123456789 in github.com/acme/shop" })).toHaveAttribute(
      "href",
      `${REPOSITORY}/commit/${SHA}`,
    );
    expect(screen.getByRole("link", { name: "Open src/Cart.kt in github.com/acme/shop" })).toHaveAttribute(
      "href",
      `${REPOSITORY}/blob/${SHA}/src/Cart.kt`,
    );
  });

  test("of a file's qualified name are those of its path; no other qualified name is a place", () => {
    renderWithProviders(
      <InSourceScope>
        <QualifiedName element={{ category: "FILE", qualifiedName: "src/Cart.kt", external: false }} />
        <QualifiedName element={{ category: "TYPE", qualifiedName: "shop.Cart", external: false }} />
        <QualifiedName element={{ category: "FILE", qualifiedName: "lib/outside", external: true }} />
      </InSourceScope>,
    );
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("aria-label"))).toEqual([
      "Open src/Cart.kt in github.com/acme/shop",
    ]);
  });

  test.each([
    ["en", "Open src/Cart.kt in", "Open commit 0123456789 in"],
    ["pl", "Otwórz src/Cart.kt w repozytorium", "Otwórz commit 0123456789 w repozytorium"],
  ])("name the host and the whole repository, in %s", async (language, place, commit) => {
    await i18n.changeLanguage(language);
    // Another repository on the same host must not read like the right one.
    const url = "https://github.com/someone-else/group/shop";
    renderWithProviders(
      <SourceScope.Provider value={{ source: sourceOf({ choice: "SET", url, host: "GITHUB" }), commit: SHA }}>
        <SourcePlace path="src/Cart.kt" />
        <CommitRef commit={SHA} />
      </SourceScope.Provider>,
    );
    for (const words of [place, commit]) {
      const link = screen.getByRole("link", { name: `${words} github.com/someone-else/group/shop` });
      expect(link).toHaveAttribute("title", `${words} github.com/someone-else/group/shop`);
    }
  });

  test("are not there outside the page of a repository that has an address", () => {
    renderWithProviders(
      <>
        <SourcePlace path="src/Cart.kt" lineStart={3} />
        <CommitRef commit={SHA} />
        <PlaceLink path="src/Cart.kt" />
      </>,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("0123456789")).toBeInTheDocument();
  });
});
