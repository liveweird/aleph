// WCAG contrast arithmetic for the colour tests, and the colours each scheme ends up with: Mantine's
// CSS variables with the app's over them, as MantineProvider publishes them.
import { DEFAULT_THEME, defaultCssVariablesResolver, mergeMantineTheme } from "@mantine/core";
import { theme } from "../theme";
import { cssVariablesResolver } from "../themeVariables";

export type Scheme = "light" | "dark";


/** Relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio of two `#rrggbb` colours (1..21), order-independent. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function schemeVariables(scheme: Scheme): Record<string, string> {
  const merged = mergeMantineTheme(DEFAULT_THEME, theme);
  const [mantine, app] = [defaultCssVariablesResolver(merged), cssVariablesResolver(merged)];
  return { ...mantine.variables, ...mantine[scheme], ...app.variables, ...app[scheme] };
}

const hexByte = (value: number) => Math.round(value).toString(16).padStart(2, "0");

/**
 * The `#rrggbb` a CSS colour comes to in one scheme. It follows `var()` references and takes the
 * forms Mantine writes: 3 or 6 hex digits and opaque `rgba()`. Anything else fails the test.
 */
export function resolveColor(variables: Record<string, string>, value: string): string {
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  if (reference) {
    const next = variables[reference[1]];
    if (next === undefined) throw new Error(`${reference[1]} is not defined`);
    return resolveColor(variables, next);
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(value)) return value.toLowerCase().replace(/[0-9a-f]/g, "$&$&");
  const rgb = /^rgba\((\d+), (\d+), (\d+), 1\)$/.exec(value);
  if (rgb) return `#${rgb.slice(1).map((channel) => hexByte(Number(channel))).join("")}`;
  throw new Error(`not an opaque colour: ${value}`);
}
