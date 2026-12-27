// Every journey is also written down for a reader: each spec has a scenario file whose
// `## Scenario:` headings are its test() titles, word for word, and a line in the coverage map of
// .claude/docs/testing.md. A title built in a loop is written with its variable in angle brackets:
// `the ${scheme} scheme` has the heading "the <scheme> scheme".
import { readdirSync, readFileSync } from "node:fs";

const e2e = new URL("../", import.meta.url);
/** @param {string} path */
const read = (path) => readFileSync(new URL(path, e2e), "utf8");
/** @param {string} folder @param {string} suffix */
const names = (folder, suffix) =>
  readdirSync(new URL(folder, e2e))
    .filter((name) => name.endsWith(suffix))
    .map((name) => name.slice(0, -suffix.length));

/** A test title in any of the three quotes, on the line of `test(` or on the next. */
const TITLE = /(?<![.\w])test\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
const HEADING = /^## Scenario: (.+?)\s*$/gm;
const MAP_LINK = /\]\(\.\.\/\.\.\/e2e\/scenarios\/([\w-]+)\.md\)/g;

const specs = names("tests/", ".spec.ts");
const scenarios = names("scenarios/", ".md");
const mapped = [...read("../.claude/docs/testing.md").matchAll(MAP_LINK)].map((match) => match[1]);
const problems = [];

/** @param {string[]} wanted @param {string[]} there @param {(name: string) => string} say */
const missing = (wanted, there, say) => problems.push(...wanted.filter((name) => !there.includes(name)).map(say));

missing(specs, scenarios, (name) => `tests/${name}.spec.ts has no scenarios/${name}.md`);
missing(scenarios, specs, (name) => `scenarios/${name}.md has no tests/${name}.spec.ts`);
missing(specs, mapped, (name) => `tests/${name}.spec.ts has no line in the coverage map`);
missing(mapped, specs, (name) => `the coverage map names ${name}, which has no spec`);

for (const name of specs.filter((spec) => scenarios.includes(spec))) {
  const titles = [...read(`tests/${name}.spec.ts`).matchAll(TITLE)].map((match) =>
    match[2].replace(/\$\{(\w+)\}/g, "<$1>"),
  );
  const headings = [...read(`scenarios/${name}.md`).matchAll(HEADING)].map((match) => match[1]);
  if (titles.length === 0) problems.push(`tests/${name}.spec.ts: no test() title found`);
  missing(titles, headings, (title) => `scenarios/${name}.md has no heading for "${title}"`);
  missing(headings, titles, (heading) => `tests/${name}.spec.ts has no test called "${heading}"`);
}

if (problems.length > 0) {
  console.error(`The journeys and their scenarios differ:\n${problems.map((line) => `  - ${line}`).join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`${specs.length} specs, their scenarios and the coverage map agree.`);
}
