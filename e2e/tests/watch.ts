/**
 * What no page may do: log a console error, throw, or be refused something by its Content Security
 * Policy. A journey that provokes an error answer from the API names it first, because the browser
 * logs those as console errors too.
 */
import type { BrowserContext } from "@playwright/test";

type ExpectedFailure = { status: number; path: string; seen: boolean };

export type Watch = {
  /** Watches every page of a browser context. Call it before the context opens one. */
  observe: (context: BrowserContext) => Promise<void>;
  /** Allows the answers with this status from this path, and requires at least one. */
  expectFailure: (status: number, path: string) => void;
  /** What went wrong so far, one line each. */
  report: () => string[];
};

export function createWatch(): Watch {
  const problems: string[] = [];
  const expected: ExpectedFailure[] = [];

  function consoleError(text: string, url: string): void {
    const status = /^Failed to load resource: .* status of (\d{3})/.exec(text)?.[1];
    if (!status || !url) {
      problems.push(`console error: ${text}`);
      return;
    }
    const { pathname } = new URL(url);
    const allowed = expected.find((failure) => failure.status === Number(status) && failure.path === pathname);
    if (allowed) allowed.seen = true;
    else problems.push(`console error: ${status} from ${pathname}`);
  }

  return {
    async observe(context) {
      context.on("console", (message) => {
        if (message.type() === "error") consoleError(message.text(), message.location().url);
      });
      context.on("weberror", (failure) => problems.push(`uncaught error: ${failure.error().message}`));
      await context.exposeBinding("reportCspViolation", (_source, violation: string) => {
        problems.push(`CSP violation: ${violation}`);
      });
      await context.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
          const { reportCspViolation } = window as unknown as { reportCspViolation: (violation: string) => void };
          reportCspViolation(`${event.violatedDirective} refused ${event.blockedURI}`);
        });
      });
    },
    expectFailure: (status, path) => void expected.push({ status, path, seen: false }),
    report: () => [
      ...problems,
      ...expected.filter((failure) => !failure.seen).map((f) => `expected a ${f.status} from ${f.path}, none came`),
    ],
  };
}
