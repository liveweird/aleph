import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { fireEvent, renderWithProviders, screen } from "../test/render";
import { InElementPages } from "../test/sourceScope";
import ElementLink from "./ElementLink";

const PAGE = "/repositories/1/element?revision=5&id=7";

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

const address = () => screen.getByTestId("address").textContent;

const render = (link: ReactNode) =>
  renderWithProviders(
    <InElementPages>
      <Routes>
        <Route path="*" element={link} />
      </Routes>
      <Address />
    </InElementPages>,
    { route: "/list" },
  );

describe("the name of an element as a link", () => {
  /** Whether the app had taken the last click over, read where the browser would act on it, which is then stopped. */
  let takenOver: boolean | undefined;
  const record = (event: Event) => {
    takenOver = event.defaultPrevented;
    event.preventDefault();
  };

  beforeEach(() => {
    takenOver = undefined;
    document.addEventListener("click", record);
  });
  afterEach(() => document.removeEventListener("click", record));

  test("is a link to the element's page, whatever a plain click does", () => {
    render(<ElementLink element={{ id: 7, name: "Cart" }} onOpen={() => {}} />);
    expect(screen.getByRole("link", { name: "Cart" })).toHaveAttribute("href", PAGE);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("opens the element in place on a plain click and on Enter", async () => {
    const onOpen = vi.fn();
    render(<ElementLink element={{ id: 7, name: "Cart" }} onOpen={onOpen} />);

    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Cart" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(7);
    expect(address()).toBe("/list");

    await userEvent.click(screen.getByRole("link", { name: "Cart" }));
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(address()).toBe("/list");
  });

  test.each([
    ["Cmd", { metaKey: true }],
    ["Ctrl", { ctrlKey: true }],
    ["Shift", { shiftKey: true }],
    ["Alt", { altKey: true }],
    ["the middle button", { button: 1 }],
  ])("leaves a click with %s to the browser", (_, how) => {
    const onOpen = vi.fn();
    render(<ElementLink element={{ id: 7, name: "Cart" }} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole("link", { name: "Cart" }), how);
    expect(onOpen).not.toHaveBeenCalled();
    expect(takenOver).toBe(false);
    expect(address()).toBe("/list");
  });

  test("goes to the page where the view opens nothing", async () => {
    render(<ElementLink element={{ id: 7, name: "Cart" }} />);
    await userEvent.click(screen.getByRole("link", { name: "Cart" }));
    expect(address()).toBe(PAGE);
  });

  test("names what has no name in words", () => {
    render(<ElementLink element={{ id: 7, name: "" }} />);
    expect(screen.getByRole("link", { name: "(no name)" })).toHaveAttribute("href", PAGE);
  });

  test("writes other words in place of the name", () => {
    render(
      <ElementLink element={{ id: 7, name: "Cart" }}>Open Cart</ElementLink>,
    );
    expect(screen.getByRole("link", { name: "Open Cart" })).toHaveAttribute("href", PAGE);
  });

  test("hands the written name to a link that holds more than it", () => {
    render(
      <ElementLink element={{ id: 7, name: "" }} variant="row">
        {(name) => (
          <>
            <span>{name}</span> 9.3
          </>
        )}
      </ElementLink>,
    );
    expect(screen.getByRole("link", { name: "(no name) 9.3" })).toHaveAttribute("href", PAGE);
  });

  test("is only the name where elements have no page", () => {
    renderWithProviders(<ElementLink element={{ id: 7, name: "Cart" }} onOpen={() => {}} />);
    expect(screen.getByText("Cart")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
