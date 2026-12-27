import { DEFAULT_THEME, mergeMantineTheme } from "@mantine/core";
import { describe, expect, it } from "vitest";
import i18n from "./i18n";
import { contrast } from "./test/contrast";
import { theme } from "./theme";
import { ACCENT_INK, cssVariablesResolver } from "./themeVariables";

// Mantine's own `darken(color, alpha)`: each channel scaled by (1 - alpha), rounded — the dark
// scheme's light-variant surface is `darken(<hue>-9, 0.5)` (get-css-color-variables.mjs).
function darken(hex: string, alpha: number): string {
  const scaled = [1, 3, 5].map((o) => Math.round(Number.parseInt(hex.slice(o, o + 2), 16) * (1 - alpha)));
  return `#${scaled.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const AA = 4.5;
const WHITE = "#ffffff";
// theme.module.css `.appMain`.
const LIGHT_CANVAS = "#f5f6f8";
// dark-8 = the canvas, dark-7 = body, header and navbar, dark-6 and dark-5 = raised surfaces.
const DARK_SURFACES = [8, 7, 6, 5].map((shade) => DEFAULT_THEME.colors.dark[shade]);
const aleph = theme.colors!.aleph!;

describe("the aleph palette", () => {
  it("is the agreed tuple, used as shade 7 in light and 8 in dark", () => {
    expect(aleph).toEqual([
      "#faf2fb", "#f3e1f5", "#e6c3ea", "#d59cdb", "#c274ca",
      "#ae50b8", "#9a34a5", "#86198f", "#6f1477", "#55105b",
    ]);
    expect(theme.primaryColor).toBe("aleph");
    expect(theme.primaryShade).toEqual({ light: 7, dark: 8 });
    expect(theme.autoContrast).toBe(true);
  });
});

describe("accent contrast (WCAG AA)", () => {
  it("white text clears 4.5:1 on both primary fills", () => {
    expect(contrast(aleph[7], WHITE)).toBeGreaterThanOrEqual(AA);
    expect(contrast(aleph[8], WHITE)).toBeGreaterThanOrEqual(AA);
  });

  it("the light accent ink is readable on white and on the canvas", () => {
    for (const surface of [WHITE, LIGHT_CANVAS, DEFAULT_THEME.colors.gray[0]]) {
      expect(contrast(aleph[7], surface), `shade 7 on ${surface}`).toBeGreaterThanOrEqual(AA);
    }
  });

  it("both light-variant pairs (the active nav item, the avatar) are readable", () => {
    expect(contrast(aleph[9], aleph[1])).toBeGreaterThanOrEqual(AA);
    expect(contrast(aleph[0], darken(aleph[9], 0.5))).toBeGreaterThanOrEqual(AA);
  });

  it("the dark accent ink is shade 3, readable on every dark surface", () => {
    for (const surface of DARK_SURFACES) {
      expect(contrast(aleph[3], surface), `shade 3 on ${surface}`).toBeGreaterThanOrEqual(AA);
    }
    // Why not Mantine's own shade 4: it misses on raised surfaces.
    expect(contrast(aleph[4], DEFAULT_THEME.colors.dark[6])).toBeLessThan(AA);
  });

  it("publishes the ink per scheme, and replaces Mantine's shade-4 text and links in dark", () => {
    const vars = cssVariablesResolver(mergeMantineTheme(DEFAULT_THEME, theme));
    expect(ACCENT_INK).toEqual({ light: "var(--mantine-color-aleph-7)", dark: "var(--mantine-color-aleph-3)" });
    expect((vars.light as Record<string, string>)["--aleph-accent-ink"]).toBe(ACCENT_INK.light);
    expect(vars.light).not.toHaveProperty("--mantine-color-anchor");
    for (const name of ["--aleph-accent-ink", "--mantine-color-anchor", "--mantine-color-aleph-text", "--mantine-color-aleph-outline"]) {
      expect((vars.dark as Record<string, string>)[name], name).toBe(ACCENT_INK.dark);
    }
  });
});

describe("the names Mantine does not translate", () => {
  it("names the password reveal toggle in the current language", async () => {
    const defaults = () =>
      (theme.components!.PasswordInput!.defaultProps as () => { visibilityToggleButtonProps: Record<string, string> })()
        .visibilityToggleButtonProps["aria-label"];
    expect(defaults()).toBe("Show password");
    await i18n.changeLanguage("pl");
    expect(defaults()).toBe("Pokaż hasło");
  });
});

describe("Mantine's stylesheets", () => {
  it("are all imported in their layered form, so that the app's own styles win over them", () => {
    const sources = import.meta.glob("./**/*.tsx", { eager: true, query: "?raw", import: "default" });
    const imports = Object.values(sources).join("\n").match(/@mantine\/[a-z-]+\/[\w./]*\.css/g) ?? [];
    expect(imports).toContain("@mantine/charts/styles.layer.css");
    expect(imports.filter((path) => !path.endsWith(".layer.css"))).toEqual([]);
  });
});
