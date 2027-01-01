import type { CSSVariablesResolver } from "@mantine/core";

/**
 * The brand hue where it must be PERCEIVED against the page: nav marker, link underline, focus
 * ring. In the dark scheme Mantine's own choice for accent text and links is shade 4, which has
 * only 4.3:1 on raised dark surfaces, so shade 3 replaces it. `theme.test.ts` guards the ratios.
 */
export const ACCENT_INK = { light: "var(--mantine-color-aleph-7)", dark: "var(--mantine-color-aleph-3)" } as const;

/** The line under a name that is a link: quiet, and still 3:1 against every surface a name stands on. */
const LINK_LINE = { light: "#80878f", dark: "#8a8a8a" } as const;

/** A chart's one series: the accent, at a step that reads as a filled mark on both surfaces. */
const CHART_BAR = { light: "var(--mantine-color-aleph-7)", dark: "var(--mantine-color-aleph-4)" } as const;

/**
 * Writes to a table, beside reads in the chart's accent. A mark of its own shape as well, so colour is never the only
 * sign; 3:1 against every surface it stands on (`themeContrast.test.tsx`).
 */
const TABLE_WRITE = { light: "#d9570f", dark: "#e76624" } as const;

/*
 * Mantine's own dimmed greys, text reds and light red fill miss 4.5:1. The values below replace
 * them; `themeContrast.test.tsx` checks each against the surfaces it lands on.
 */

/** Secondary text: quieter than body text, still readable on every surface. */
const DIMMED_INK = { light: "#636a72", dark: "#a6a6a6" } as const;

/** Red that is text: field errors, the required mark and coloured menu items. */
const RED_INK = { light: "var(--mantine-color-red-9)", dark: "var(--mantine-color-red-4)" } as const;

/** Teal that is text on its own light tint, as in the badge of a job that succeeded. */
const TEAL_INK = "#066649";

/** Red that carries white text: the destructive button and the "New" badge, in both schemes. */
const RED_FILL = { rest: "var(--mantine-color-red-9)", hover: "#b02525" } as const;

/**
 * The dependency graph's colours, one per family of element categories: containers (module, namespace, file) stay
 * neutral, types and extensions share one hue, callables and values have their own. No blue, and nothing near the
 * accent, which marks selection and focus. The box shape and the glyph tell the categories apart too, so colour is
 * never the only sign. The three hues pass the dataviz validator between every pair (`.claude/docs/web/graph.md`).
 */
const GRAPH_INK = {
  light: { container: DIMMED_INK.light, type: "#007a61", callable: "#bd7205", value: "#d96397" },
  dark: { container: DIMMED_INK.dark, type: "#00b692", callable: "#d98201", value: "#ad587b" },
} as const;

/**
 * The words of a query in its editor, each 4.5:1 on the editor's surface in its scheme (`themeContrast.test.tsx`).
 * A comment is written in the dimmed ink and a fault in the red one.
 */
const CODE_INK = {
  light: { keyword: "#8a3800", string: "#0b6b3a", number: "#005f73" },
  dark: { keyword: "#f0a868", string: "#7bd3a0", number: "#6cc7da" },
} as const;

const code = (scheme: "light" | "dark") => ({
  "--aleph-code-keyword": CODE_INK[scheme].keyword,
  "--aleph-code-string": CODE_INK[scheme].string,
  "--aleph-code-number": CODE_INK[scheme].number,
});

/** Edges and box outlines: quiet, and still 3:1 against the canvas. */
const GRAPH_LINE = { light: "var(--mantine-color-gray-6)", dark: "var(--mantine-color-dark-2)" } as const;

const graph = (scheme: "light" | "dark") => ({
  "--aleph-graph-container": GRAPH_INK[scheme].container,
  "--aleph-graph-type": GRAPH_INK[scheme].type,
  "--aleph-graph-callable": GRAPH_INK[scheme].callable,
  "--aleph-graph-value": GRAPH_INK[scheme].value,
  "--aleph-graph-line": GRAPH_LINE[scheme],
});

/**
 * The shades of the code map, from 0 to the strongest, each with the ink that is read on it. One hue, which grows darker
 * on the light surface and lighter on the dark one; 0 is grey. The five pass the dataviz validator as a sequence on both
 * surfaces, and `themeContrast.test.tsx` checks every ink.
 */
const MAP_SHADES = {
  light: [
    ["#e9ecef", "#495057"],
    ["#d59cdb", "#212529"],
    ["#b95fc3", "#111111"],
    ["#9a34a5", "#ffffff"],
    ["#6f1477", "#ffffff"],
    ["#3d0a42", "#ffffff"],
  ],
  dark: [
    ["#3b3b3b", "#c9c9c9"],
    ["#8c3196", "#ffffff"],
    ["#ab52b5", "#ffffff"],
    ["#c47fcc", "#111111"],
    ["#dcaee1", "#111111"],
    ["#f8eefa", "#111111"],
  ],
} as const;

const map = (scheme: "light" | "dark") =>
  Object.fromEntries(
    MAP_SHADES[scheme].flatMap(([fill, ink], shade) => [
      [`--aleph-map-${shade}`, fill],
      [`--aleph-map-ink-${shade}`, ink],
    ]),
  );

const corrections = (scheme: "light" | "dark") => ({
  "--mantine-color-dimmed": DIMMED_INK[scheme],
  "--mantine-color-error": RED_INK[scheme],
  // Mantine writes a coloured menu item with shade 6, inline, so shade 6 is where the ink goes.
  "--mantine-color-red-6": RED_INK[scheme],
  "--mantine-color-red-filled": RED_FILL.rest,
  "--mantine-color-red-filled-hover": RED_FILL.hover,
  // Behind a hovered or focused red menu item: the ink passes on the light tint, not on the next one.
  "--mantine-color-red-light-hover": "var(--mantine-color-red-light)",
});

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    ...corrections("light"),
    ...graph("light"),
    ...map("light"),
    ...code("light"),
    "--aleph-accent-ink": ACCENT_INK.light,
    "--aleph-link-line": LINK_LINE.light,
    "--aleph-chart-bar": CHART_BAR.light,
    "--aleph-table-write": TABLE_WRITE.light,
    "--mantine-color-teal-light-color": TEAL_INK,
  },
  dark: {
    ...corrections("dark"),
    ...graph("dark"),
    ...map("dark"),
    ...code("dark"),
    "--aleph-accent-ink": ACCENT_INK.dark,
    "--aleph-link-line": LINK_LINE.dark,
    "--aleph-chart-bar": CHART_BAR.dark,
    "--aleph-table-write": TABLE_WRITE.dark,
    "--mantine-color-anchor": ACCENT_INK.dark,
    "--mantine-color-aleph-text": ACCENT_INK.dark,
    "--mantine-color-aleph-outline": ACCENT_INK.dark,
  },
});
