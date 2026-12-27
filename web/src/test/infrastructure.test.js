// @vitest-environment node
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// The hard rules of CLAUDE.md that a Compose file, the Dockerfile or the CI workflow could break unnoticed.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (file) => readFileSync(resolve(repoRoot, file), "utf8");
// `!reset` is Compose's own tag; the parser keeps the value and would only warn about it.
const yaml = (file) => parse(read(file), { logLevel: "silent" });

const base = yaml("docker-compose.yaml");
const composeFiles = ["docker-compose.yaml", "docker-compose.tools.yaml", "e2e/compose.e2e.yaml"];
const services = composeFiles.flatMap((file) => {
  const own = yaml(file).services;
  return Object.entries(own).map(([name, service]) => {
    const parent = typeof service.extends === "string" ? service.extends : service.extends?.service;
    // The test stack is an override of the base file, so what it leaves out comes from there.
    const inherited = file.startsWith("e2e/") ? base.services[name] : undefined;
    return { id: `${file} ${name}`, service: { ...inherited, ...own[parent], ...service } };
  });
});

const dockerfiles = [
  ["Dockerfile", read("Dockerfile")],
  ...services
    .filter(({ service }) => service.build?.dockerfile_inline)
    .map(({ id, service }) => [id, service.build.dockerfile_inline]),
];

const captures = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

describe("containers", () => {
  it.each(composeFiles)("%s creates no Docker network", (file) => {
    expect(yaml(file)).not.toHaveProperty("networks");
  });

  it.each(services)("$id names its network mode and publishes on loopback only", ({ service }) => {
    expect(service.network_mode).toMatch(/^(bridge|service:\w+|container:aleph-net)$/);
    expect(service).not.toHaveProperty("networks");
    for (const port of service.ports ?? []) expect(port).toMatch(/^127\.0\.0\.1:\d+:\d+$/);
  });

  it.each(services)("$id uses a pinned image or one built here", ({ service }) => {
    expect(service.image).toMatch(/@sha256:[0-9a-f]{64}$|^aleph(-[\w-]+)?$/);
  });

  it.each(dockerfiles)("%s builds on pinned images only", (_, text) => {
    const stages = new Set(captures(text, /^FROM \S+ AS (\S+)/gm));
    const sources = captures(text, /^FROM (\S+)/gm).filter((name) => !stages.has(name));
    expect(sources).not.toHaveLength(0);
    for (const source of sources) expect(source).toMatch(/@sha256:[0-9a-f]{64}$/);
  });
});

describe("continuous integration", () => {
  const { jobs } = yaml(".github/workflows/ci.yml");
  const steps = Object.values(jobs).flatMap((job) => job.steps);

  it("waits for every other job and checks each result", () => {
    const gate = jobs["quality-gate"];
    const others = Object.keys(jobs).filter((name) => name !== "quality-gate");
    const [step] = gate.steps;
    expect([...gate.needs].sort()).toEqual(others.sort());
    expect(Object.values(step.env).sort()).toEqual(others.map((name) => `\${{ needs.${name}.result }}`).sort());
    for (const variable of Object.keys(step.env)) expect(step.run).toContain(`"$${variable}" = success`);
  });

  it("pins every action to a commit", () => {
    for (const { uses } of steps.filter((step) => step.uses)) expect(uses).toMatch(/@[0-9a-f]{40}$/);
  });

  it("calls only make targets that exist", () => {
    const targets = captures(read("Makefile"), /^([a-z0-9-]+):/gm);
    const called = steps.flatMap((step) => captures(step.run ?? "", /\bmake ([a-z0-9-]+)/g));
    expect(called).not.toHaveLength(0);
    for (const target of called) expect(targets).toContain(target);
  });
});
