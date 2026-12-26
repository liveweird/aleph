import type { CSSVariablesResolver } from "@mantine/core";

/**
 * The brand hue where it must be PERCEIVED against the page: nav marker, link underline, focus
 * ring. In the dark scheme Mantine's own choice for accent text and links is shade 4, which has
 * only 4.3:1 on raised dark surfaces, so shade 3 replaces it. `theme.test.ts` guards the ratios.
 */
export const ACCENT_INK = { light: "var(--mantine-color-aleph-7)", dark: "var(--mantine-color-aleph-3)" } as const;

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: { "--aleph-accent-ink": ACCENT_INK.light },
  dark: {
    "--aleph-accent-ink": ACCENT_INK.dark,
    "--mantine-color-anchor": ACCENT_INK.dark,
    "--mantine-color-aleph-text": ACCENT_INK.dark,
    "--mantine-color-aleph-outline": ACCENT_INK.dark,
  },
});
