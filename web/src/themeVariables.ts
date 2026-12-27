import type { CSSVariablesResolver } from "@mantine/core";

/**
 * The brand hue where it must be PERCEIVED against the page: nav marker, link underline, focus
 * ring. In the dark scheme Mantine's own choice for accent text and links is shade 4, which has
 * only 4.3:1 on raised dark surfaces, so shade 3 replaces it. `theme.test.ts` guards the ratios.
 */
export const ACCENT_INK = { light: "var(--mantine-color-aleph-7)", dark: "var(--mantine-color-aleph-3)" } as const;

/*
 * Mantine's own dimmed greys, text reds and light red fill miss 4.5:1. The values below replace
 * them; `themeContrast.test.tsx` checks each against the surfaces it lands on.
 */

/** Secondary text: quieter than body text, still readable on every surface. */
const DIMMED_INK = { light: "#636a72", dark: "#a6a6a6" } as const;

/** Red that is text: field errors, the required mark and coloured menu items. */
const RED_INK = { light: "var(--mantine-color-red-9)", dark: "var(--mantine-color-red-4)" } as const;

/** Red that carries white text: the destructive button and the "New" badge, in both schemes. */
const RED_FILL = { rest: "var(--mantine-color-red-9)", hover: "#b02525" } as const;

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
  light: { ...corrections("light"), "--aleph-accent-ink": ACCENT_INK.light },
  dark: {
    ...corrections("dark"),
    "--aleph-accent-ink": ACCENT_INK.dark,
    "--mantine-color-anchor": ACCENT_INK.dark,
    "--mantine-color-aleph-text": ACCENT_INK.dark,
    "--mantine-color-aleph-outline": ACCENT_INK.dark,
  },
});
