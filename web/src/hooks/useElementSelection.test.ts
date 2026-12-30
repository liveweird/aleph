import { afterEach, describe, expect, test } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useElementSelection } from "./useElementSelection";

function focused(tag: string, id: string): HTMLElement {
  const element = document.body.appendChild(document.createElement(tag));
  element.id = id;
  element.tabIndex = -1;
  element.focus();
  return element;
}

/** A panel opened from [opener], closed after [meanwhile]. */
async function openAndClose(meanwhile: () => void) {
  const { result } = renderHook(() => useElementSelection(5));
  act(() => result.current.open(7));
  (document.activeElement as HTMLElement).blur();
  meanwhile();
  act(() => result.current.close());
}

describe("useElementSelection", () => {
  afterEach(() => document.body.replaceChildren());

  test("gives the focus back to what opened the panel", async () => {
    focused("main", "main-content");
    const opener = focused("button", "row");

    await openAndClose(() => {});

    await waitFor(() => expect(opener).toHaveFocus());
  });

  test("gives it to the page where what opened the panel has left its list", async () => {
    const main = focused("main", "main-content");
    const opener = focused("button", "row");

    await openAndClose(() => opener.remove());

    await waitFor(() => expect(main).toHaveFocus());
  });
});
