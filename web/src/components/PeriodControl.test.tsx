import { afterEach, describe, expect, test } from "vitest";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import i18n from "../i18n";
import { usePeriodAddress } from "../hooks/usePeriod";
import { act, cleanup, fireEvent, renderWithProviders, screen, waitFor } from "../test/render";
import PeriodControl from "./PeriodControl";
import PeriodLine from "./PeriodLine";

const INDEXED_AT = Date.parse("2024-01-01T12:00:00Z");

function Page() {
  usePeriodAddress();
  return (
    <>
      <PeriodControl commitTime={INDEXED_AT} />
      <PeriodLine commitTime={INDEXED_AT} />
      <output data-testid="address">{useLocation().search}</output>
    </>
  );
}

const render = (search = "") =>
  renderWithProviders(
    <Routes>
      <Route path="/repositories/:id" element={<Page />} />
    </Routes>,
    { route: `/repositories/3${search}` },
  );

const control = () => screen.getByRole("combobox", { name: "Period of history" });
const address = () => screen.getByTestId("address").textContent;
/** A date range is joined by a dash with thin spaces around it. */
const shown = () => (control() as HTMLInputElement).value.replace(/\s/g, " ");
const choose = async (option: string) => {
  await userEvent.click(control());
  await userEvent.click(screen.getByRole("option", { name: option }));
};
const day = (label: "From" | "To") => screen.getByLabelText(label);
const write = (label: "From" | "To", value: string) => fireEvent.change(day(label), { target: { value } });
const apply = () => userEvent.click(screen.getByRole("button", { name: "Apply" }));
const HINT = "UTC days, both included. One side may stay empty.";

describe("the control of the period", () => {
  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("en");
  });

  test("starts on the whole history, with nothing said under it", () => {
    render();

    expect(shown()).toBe("Whole history");
    expect(screen.queryByText(/History numbers count/)).not.toBeInTheDocument();
    expect(address()).toBe("");
  });

  test("chooses the last days, says which they are, and leads back", async () => {
    render();

    await choose("Last 30 days");

    await waitFor(() => expect(address()).toBe("?last=30d"));
    expect(shown()).toBe("Last 30 days");
    expect(screen.getByText(/History numbers count/)).toHaveTextContent(
      "History numbers count Dec 3, 2023 to Jan 1, 2024: counted back from the indexed commit, not from today. In a period every change counts once; nothing fades.",
    );

    await userEvent.click(screen.getByRole("button", { name: "Show the whole history" }));

    await waitFor(() => expect(address()).toBe(""));
    expect(shown()).toBe("Whole history");
    expect(control()).toHaveFocus();
  });

  test("goes back to the whole history from its own list, and ignores what is chosen already", async () => {
    render("?last=90d");

    await choose("Last 90 days");
    expect(address()).toBe("?last=90d");

    await choose("Whole history");
    await waitFor(() => expect(address()).toBe(""));
  });

  test("takes two dates of one's own, starting from the days that are counted", async () => {
    render("?last=30d");

    await choose("Between two dates…");

    const dialog = await screen.findByRole("dialog", { name: "Between two dates…" });
    expect(day("From")).toHaveValue("2023-12-03");
    expect(day("To")).toHaveValue("2024-01-01");
    await waitFor(() => expect(day("From")).toHaveFocus());
    write("From", "2024-01-02");
    write("To", "2024-01-31");
    await apply();

    await waitFor(() => expect(address()).toBe("?since=2024-01-02&until=2024-01-31"));
    expect(dialog).not.toBeInTheDocument();
    expect(shown()).toBe("Jan 2 – 31, 2024");
    expect(screen.getByText(/History numbers count/)).toHaveTextContent(
      "History numbers count Jan 2, 2024 to Jan 31, 2024. In a period",
    );
    expect(control()).toHaveFocus();
  });

  test("leaves a side open, and asks for at least one", async () => {
    render();
    await choose("Between two dates…");

    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
    write("From", "2024-01-02");
    // Enter in a field sends the form.
    await userEvent.type(day("From"), "{Enter}");

    await waitFor(() => expect(address()).toBe("?since=2024-01-02"));
    expect(shown()).toBe("Since Jan 2, 2024");
  });

  test("refuses dates the wrong way round and days that are none, until they are written anew", async () => {
    render();
    await choose("Between two dates…");

    write("From", "2024-02-01");
    write("To", "2024-01-31");
    expect(day("From")).toHaveAccessibleDescription(HINT);
    expect(day("To")).toHaveAccessibleDescription(HINT);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await apply();
    expect(day("To")).toHaveAccessibleDescription(`The first day must not be after the last. ${HINT}`);
    expect(day("To")).toBeInvalid();
    // Said by a screen reader as it appears, wherever the focus is.
    expect(screen.getByRole("alert")).toHaveTextContent("The first day must not be after the last.");

    write("To", "2024-03-01");
    expect(screen.queryByText("The first day must not be after the last.")).not.toBeInTheDocument();

    write("From", "1969-01-01");
    await apply();
    expect(day("From")).toHaveAccessibleDescription(`Write a whole day, from 1970 on. ${HINT}`);
    expect(address()).toBe("");
  });

  test("does not take a half written date for an open side", async () => {
    render();
    await choose("Between two dates…");
    write("From", "2024-01-02");
    Object.defineProperty(day("To"), "validity", { value: { badInput: true } });

    await apply();

    expect(day("To")).toHaveAccessibleDescription(`Write a whole day, from 1970 on. ${HINT}`);
    expect(address()).toBe("");
  });

  test("closes the dates on Escape, and gives the keyboard back to the control", async () => {
    render();
    await choose("Between two dates…");
    await screen.findByRole("dialog");

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(control()).toHaveFocus());
    expect(address()).toBe("");
  });

  test.each([
    ["1d", "Last 1 day"],
    ["2w", "Last 2 weeks"],
    ["18m", "Last 18 months"],
  ])("names what only an address can ask for: %s", (last, words) => {
    render(`?last=${last}`);

    expect(shown()).toBe(words);
  });

  test("speaks Polish", async () => {
    await act(() => i18n.changeLanguage("pl"));
    render("?last=2w");

    expect((screen.getByRole("combobox", { name: "Okres historii" }) as HTMLInputElement).value).toBe(
      "Ostatnie 2 tygodnie",
    );
    expect(screen.getByRole("button", { name: "Pokaż całą historię" })).toBeInTheDocument();
  });
});
