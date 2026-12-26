import { describe, expect, it } from "vitest";

// Guards against dead i18n keys: every EN key must be reachable from application source,
// either as a literal string/template segment `t("area.key")` (or the `ParseKeys`-typed
// object literals in utils/navigation.ts etc.). This static scan cannot see a key built at run
// time (`t(\`area.sub.${x}\`)`): the first such call site adds an allowlist of prefixes here,
// ported from Toadie. Loads everything through Vite's import.meta.glob — no Node fs/types needed,
// the locales/parity.test.ts idiom for loading JSON, extended to source files via the
// `?raw` query.

type Json = Record<string, unknown>;
type JsonModule = { default: Json };

const EN_MODULES = import.meta.glob<JsonModule>("./en/*.json", { eager: true });
const SOURCE_MODULES = import.meta.glob("../**/*.{ts,tsx}", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

// CLDR plural categories: i18next appends `_<category>` at lookup time, so a call site
// passes the BASE key (e.g. `t("area.key", { count })`), never the
// suffixed one — mirrors locales/parity.test.ts's own stripping.
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const pluralBase = (key: string): string => key.replace(PLURAL_SUFFIX, "");

function flatten(obj: unknown, prefix = ""): string[] {
  if (obj !== null && typeof obj === "object") {
    return Object.entries(obj as Json).flatMap(([k, v]) =>
      flatten(v, prefix ? `${prefix}.${k}` : k),
    );
  }
  return [prefix];
}

const ALL_KEYS: string[] = [];
for (const [path, mod] of Object.entries(EN_MODULES)) {
  const match = /^\.\/en\/([^/]+)\.json$/.exec(path);
  if (!match) continue;
  const [, area] = match;
  for (const key of flatten(mod.default)) ALL_KEYS.push(`${area}.${key}`);
}

// Every non-test source file outside locales/ itself, concatenated into one haystack.
// Paths are relative to this file (src/locales/), so "../locales/" is this directory.
const SOURCE_TEXT = Object.entries(SOURCE_MODULES)
  .filter(([path]) => !path.includes(".test.") && !path.startsWith("../locales/"))
  .map(([, text]) => text)
  .join("\n");

function usedLiterally(key: string): boolean {
  return (
    SOURCE_TEXT.includes(`"${key}"`) ||
    SOURCE_TEXT.includes(`'${key}'`) ||
    SOURCE_TEXT.includes(`\`${key}\``)
  );
}

describe("locale keys are reachable from source (no dead i18n keys)", () => {
  it.each(ALL_KEYS)("%s", (key) => {
    const base = pluralBase(key);
    const reachable = usedLiterally(key) || usedLiterally(base);
    expect(reachable, `unused key: ${key} — remove it (EN+PL)`).toBe(true);
  });
});
