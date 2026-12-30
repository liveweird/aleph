/* eslint-disable react-refresh/only-export-components */
// -- test scaffolding: the wrapper exports helpers beside the component; fast-refresh is irrelevant under vitest
import { type ReactElement } from "react";
import { render, screen, within, type RenderOptions } from "@testing-library/react";
import { expect } from "vitest";
import { MantineProvider } from "@mantine/core";
import { MemoryRouter, type MemoryRouterProps } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PeriodProvider } from "../hooks/usePeriod";
import { theme } from "../theme";

/** The app theme with reduced motion respected — paired with setup.ts's `matchMedia` wrapper (which answers the reduced-motion query Mantine's real `useReducedMotion` reads), every Transition completes synchronously. */
const TEST_THEME = { ...theme, respectReducedMotion: true };

interface Options extends Omit<RenderOptions, "wrapper"> {
  route?: NonNullable<MemoryRouterProps["initialEntries"]>[number];
  /** A client the test owns, to inspect its cache or observers; default a fresh one with retries off. */
  queryClient?: QueryClient;
}

export function renderWithProviders(ui: ReactElement, options: Options = {}) {
  const { route = "/", queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }), ...rest } = options;
  return render(ui, {
    wrapper: ({ children }) => (
      <MantineProvider env="test" theme={TEST_THEME}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={[route]}>
            <PeriodProvider>{children}</PeriodProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    ),
    ...rest,
  });
}

/** The footer **Close** button of an open dialog. Both it and the header × are named "Close"
 *  (theme.ts names the ×), so it is told apart by its visible text. */
export function footerClose(container: HTMLElement = screen.getByRole("dialog")): HTMLElement {
  const [button, ...rest] = within(container)
    .getAllByRole("button", { name: "Close" })
    .filter((candidate) => candidate.textContent?.trim() === "Close");
  expect(rest).toHaveLength(0);
  return button;
}

export * from "@testing-library/react";
