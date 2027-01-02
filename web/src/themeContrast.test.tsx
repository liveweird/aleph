// The pairs axe checks in the browser, checked here without one. Each component is rendered and the
// colours it writes are resolved through the variables of both schemes, so a library upgrade that
// picks another shade fails here.
import { Alert, Badge, Button, DEFAULT_THEME, Menu, Text } from "@mantine/core";
import { describe, expect, it } from "vitest";
import GraphCategoryChips from "./components/GraphCategoryChips";
import { contrast, resolveColor, schemeVariables, type Scheme } from "./test/contrast";
import { renderWithProviders, screen } from "./test/render";

const AA = 4.5;
const { gray, dark } = DEFAULT_THEME.colors;
// White, the canvas (theme.module.css `.appMain`), the table head and the hovered row.
const SURFACES: Record<Scheme, string[]> = {
  light: ["#ffffff", "#f5f6f8", gray[0], gray[1]],
  // Canvas, body, table head and hovered row.
  dark: [dark[8], dark[7], dark[6], dark[5]].map((hex) => hex.toLowerCase()),
};

/** A component's own custom property, or the value of the plain style it sets. */
const written = (element: HTMLElement, property: string) => element.style.getPropertyValue(property);

function expectReadable(scheme: Scheme, ink: string, surface: string) {
  const variables = schemeVariables(scheme);
  const pair = [resolveColor(variables, ink), resolveColor(variables, surface)] as const;
  expect(contrast(...pair), `${ink} ${pair[0]} on ${surface} ${pair[1]}`).toBeGreaterThanOrEqual(AA);
}

describe.each(["light", "dark"] as const)("the %s scheme's greys and reds (WCAG AA)", (scheme) => {
  const variables = schemeVariables(scheme);
  const resolved = (value: string) => resolveColor(variables, value);

  it("dimmed text is readable on every surface, and quieter than body text", () => {
    renderWithProviders(<Text c="dimmed">quiet</Text>);
    const ink = written(screen.getByText("quiet"), "color");
    for (const surface of [...SURFACES[scheme], "var(--mantine-color-body)"]) {
      expectReadable(scheme, ink, surface);
      const body = contrast(resolved("var(--mantine-color-text)"), resolved(surface));
      expect(body / contrast(resolved(ink), resolved(surface)), surface).toBeGreaterThanOrEqual(1.4);
    }
  });

  it("the words of a query are readable in its editor, comments and faults too", () => {
    for (const ink of ["code-keyword", "code-string", "code-number"].map((name) => `--aleph-${name}`)) {
      expectReadable(scheme, `var(${ink})`, "var(--mantine-color-body)");
    }
    // A comment and a fault in the editor; the hint and the findings on the section's panel around it.
    for (const surface of ["var(--mantine-color-body)", "var(--mantine-color-default-hover)"]) {
      expectReadable(scheme, "var(--mantine-color-dimmed)", surface);
      expectReadable(scheme, "var(--mantine-color-error)", surface);
    }
  });

  it("the line under a name that is a link is seen on every surface", () => {
    for (const surface of [...SURFACES[scheme], "var(--mantine-color-body)"]) {
      const pair = [resolved("var(--aleph-link-line)"), resolved(surface)] as const;
      expect(contrast(...pair), `${pair[0]} on ${surface} ${pair[1]}`).toBeGreaterThanOrEqual(3);
    }
  });

  // A table's own cell has a grey of its own (components/Tables.module.css).
  it("the marks of the tables stand out against a cell, the table's own one included", () => {
    const own = scheme === "light" ? "var(--mantine-color-gray-1)" : "var(--mantine-color-dark-5)";
    for (const ink of ["var(--aleph-chart-bar)", "var(--aleph-table-write)"]) {
      for (const surface of ["var(--mantine-color-body)", own]) {
        const pair = [resolved(ink), resolved(surface)] as const;
        expect(contrast(...pair), `${ink} ${pair[0]} on ${surface} ${pair[1]}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  // A frame and no fill, on the ground a cell has (components/Endpoints.module.css).
  it("the frame of the chosen endpoint stands out against a cell", () => {
    const pair = [resolved("var(--aleph-accent-ink)"), resolved("var(--mantine-color-body)")] as const;
    expect(contrast(...pair), `${pair[0]} on ${pair[1]}`).toBeGreaterThanOrEqual(3);
  });

  it("what is written on every shade of the code map is readable", () => {
    for (const shade of [0, 1, 2, 3, 4, 5]) {
      expectReadable(scheme, `var(--aleph-map-ink-${shade})`, `var(--aleph-map-${shade})`);
    }
  });

  it("error text and the required mark are readable on every surface", () => {
    for (const surface of [...SURFACES[scheme], "var(--mantine-color-body)"]) {
      expectReadable(scheme, "var(--mantine-color-error)", surface);
    }
  });

  it("a red menu item is readable at rest, hovered and focused", () => {
    renderWithProviders(
      <Menu opened withinPortal={false}>
        <Menu.Dropdown>
          <Menu.Item color="red">leave</Menu.Item>
        </Menu.Dropdown>
      </Menu>,
    );
    const item = screen.getByRole("menuitem", { name: "leave" });
    const ink = written(item, "--menu-item-color");
    // The dropdown is white, and dark-6 in the dark scheme.
    expectReadable(scheme, ink, scheme === "light" ? "var(--mantine-color-white)" : "var(--mantine-color-dark-6)");
    expectReadable(scheme, ink, written(item, "--menu-item-hover"));
  });

  it("white text is readable on the destructive button and on the New badge", () => {
    renderWithProviders(
      <>
        <Button color="red">destroy</Button>
        <Badge color="red" variant="filled">
          fresh
        </Badge>
      </>,
    );
    const button = screen.getByRole("button", { name: "destroy" });
    const badge = screen.getByText("fresh").parentElement!;
    for (const fill of [written(button, "--button-bg"), written(button, "--button-hover")]) {
      expectReadable(scheme, written(button, "--button-color"), fill);
    }
    expectReadable(scheme, written(badge, "--badge-color"), written(badge, "--badge-bg"));
  });

  // Readable only because of the theme's primary shade: Mantine takes the outline from it, and its gray-6 would not be.
  it("the words of an outline gray badge are readable on every surface", () => {
    renderWithProviders(
      <Badge color="gray" variant="outline">
        public
      </Badge>,
    );
    const badge = screen.getByText("public").parentElement!;
    for (const surface of [...SURFACES[scheme], "var(--mantine-color-body)"]) {
      expectReadable(scheme, written(badge, "--badge-color"), surface);
    }
  });

  it("the badges of an index job are readable on their tints", () => {
    renderWithProviders(
      <>
        {(["gray", "aleph", "teal", "red"] as const).map((color) => (
          <Badge key={color} color={color} variant="light">
            {color}
          </Badge>
        ))}
      </>,
    );
    for (const color of ["gray", "aleph", "teal", "red"]) {
      const badge = screen.getByText(color).parentElement!;
      expectReadable(scheme, written(badge, "--badge-color"), written(badge, "--badge-bg"));
    }
  });

  it("a red alert's title is readable on its tint", () => {
    renderWithProviders(
      <Alert color="red" variant="light" title="failed">
        why
      </Alert>,
    );
    const alert = screen.getByRole("alert");
    expectReadable(scheme, written(alert, "--alert-color"), written(alert, "--alert-bg"));
  });
});

// The dependency graph's own colours. Glyphs, edges and box outlines are graphics (3:1); its words are text (4.5:1).
describe.each(["light", "dark"] as const)("the %s scheme's graph colours", (scheme) => {
  const variables = schemeVariables(scheme);
  const resolved = (value: string) => resolveColor(variables, value);
  // A node and an edge label sit on the body; an edge also crosses a frame's tint of it (theme.module.css).
  const body = "var(--mantine-color-body)";
  const frame = scheme === "light" ? "#f9f9f9" : "#2b2b2b";

  it("every category glyph and every line stands out against the canvas and a frame", () => {
    for (const name of ["container", "type", "callable", "value", "line"]) {
      for (const surface of [resolved(body), frame]) {
        const pair = [resolved(`var(--aleph-graph-${name})`), surface] as const;
        expect(contrast(...pair), `${name} ${pair[0]} on ${surface}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("the accent that marks a selection stands out too", () => {
    for (const surface of [resolved(body), frame]) {
      expect(contrast(resolved("var(--aleph-accent-ink)"), surface), surface).toBeGreaterThanOrEqual(3);
    }
  });

  it("names, kinds and edge counts are readable on a node, an external one included, and so are its glyphs", () => {
    const external = scheme === "light" ? "var(--mantine-color-gray-1)" : "var(--mantine-color-dark-8)";
    for (const surface of [body, external]) {
      expectReadable(scheme, "var(--mantine-color-text)", surface);
      expectReadable(scheme, "var(--mantine-color-dimmed)", surface);
    }
    expectReadable(scheme, "var(--mantine-color-dimmed)", frame);
    for (const name of ["container", "type", "callable", "value"]) {
      const ink = resolved(`var(--aleph-graph-${name})`);
      expect(contrast(ink, resolved(external)), name).toBeGreaterThanOrEqual(3);
    }
  });

  // The cells of the groups picture (components/FileGroups.module.css).
  it("every square of the groups picture stands out against its cell", () => {
    const cell = resolved(scheme === "light" ? "var(--mantine-color-gray-0)" : "var(--mantine-color-dark-8)");
    for (const name of ["container", "type", "callable", "value"]) {
      expect(contrast(resolved(`var(--aleph-graph-${name})`), cell), name).toBeGreaterThanOrEqual(3);
    }
  });

  it("a switched-on dependency chip is readable on its tint", () => {
    renderWithProviders(<GraphCategoryChips hidden={new Set()} onHiddenChange={() => {}} />);
    const chip = screen.getByRole("checkbox", { name: "Wiring" }).parentElement!;
    expectReadable(scheme, written(chip, "--chip-color"), written(chip, "--chip-bg"));
  });
});
