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
const yaml = (file) => parse(read(file), { logLevel: "silent", merge: true });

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

  it.each(services)("$id has no capability, cannot gain one and has bounded logs and processes", ({ service }) => {
    expect(service.cap_drop).toEqual(["ALL"]);
    expect(service).not.toHaveProperty("cap_add");
    expect(service).not.toHaveProperty("privileged");
    expect(service.security_opt).toEqual(["no-new-privileges:true"]);
    expect(service.logging.options).toHaveProperty("max-size");
    expect(service.pids_limit).toBeGreaterThan(0);
  });

  it("runs no service of the stack as root, and keeps the server's file systems read-only", () => {
    // `api` and `worker` take the image's own user.
    for (const name of ["net", "postgres"]) expect(base.services[name].user).toMatch(/^(postgres|65534:65534)$/);
    for (const name of ["api", "worker"]) expect(base.services[name].read_only).toBe(true);
    expect(read("Dockerfile")).toMatch(/^USER 10001$/m);
  });

  it("lets the worker leave no core file, which would hold what it read", () => {
    expect(base.services.worker.ulimits).toEqual({ core: 0 });
  });

  it("bounds the memory of the worker, swap included", () => {
    const { mem_limit, memswap_limit } = base.services.worker;
    expect(mem_limit).toBe("${ALEPH_WORKER_MEMORY:-3g}");
    expect(memswap_limit).toBe(mem_limit);
  });

  // Short (`source:target:mode`) or long syntax. A `${NAME:-default}` holds colons of its own.
  const mountsOf = (service) =>
    (service.volumes ?? []).map((volume) => {
      if (typeof volume !== "string") {
        return { source: volume.source, target: volume.target, readOnly: volume.read_only === true };
      }
      const [source, target, mode] = volume.replace(/\$\{(\w+)[^}]*\}/g, "$1").split(":");
      return { source, target, readOnly: mode === "ro" };
    });

  it("gives the repositories folder to the worker alone, read-only", () => {
    const holders = services.flatMap(({ id, service }) =>
      mountsOf(service)
        .filter((mount) => mount.target === "/repos" || mount.source?.includes("ALEPH_REPOS_DIR"))
        .map((mount) => [id, mount.readOnly]),
    );
    expect(holders).toEqual([
      ["docker-compose.yaml worker", true],
      // Fills the test stack's own volume, which is no folder of the host.
      ["e2e/compose.e2e.yaml fixtures", false],
      ["e2e/compose.e2e.yaml worker", true],
    ]);
    const [fixtures] = mountsOf(yaml("e2e/compose.e2e.yaml").services.fixtures).filter((m) => m.target === "/repos");
    // A mistyped folder stops the start, instead of mounting a new, empty one.
    const [host] = base.services.worker.volumes.filter((volume) => volume.target === "/repos");
    expect(host.bind).toEqual({ create_host_path: false });
    expect(fixtures.source).toBe("repos");
    expect(yaml("e2e/compose.e2e.yaml").volumes).toHaveProperty("repos");
  });

  // The files of a repository are written there for the parser (`parser_settings` in the worker), by
  // whichever user the worker runs as.
  it.each(services.filter(({ id }) => id.endsWith(" worker")))(
    "$id has a small scratch folder of its own in memory, from which nothing runs",
    ({ service }) => {
      expect(service.tmpfs).toEqual([expect.stringMatching(/^\/scratch:/)]);
      const options = service.tmpfs[0].slice("/scratch:".length).split(",");
      for (const option of ["mode=1777", "noexec", "nosuid", "nodev"]) expect(options).toContain(option);
      expect(options).toContainEqual(expect.stringMatching(/^size=\d+m$/));
    },
  );

  const databases = services.filter(({ service }) => service.environment?.POSTGRES_USER);

  it.each(databases)("$id listens on loopback inside its namespace", ({ service }) => {
    expect(service.command.slice(0, 3)).toEqual(["postgres", "-c", "listen_addresses=127.0.0.1"]);
  });

  // The words of a query are bound values, and its text is not to reach a log. The test stack takes
  // the command of this file.
  it("logs no value bound to a statement of the stack's database", () => {
    const { command } = base.services.postgres;
    for (const setting of ["log_parameter_max_length=0", "log_parameter_max_length_on_error=0"]) {
      expect(command[command.indexOf(setting) - 1]).toBe("-c");
    }
    expect(yaml("e2e/compose.e2e.yaml").services.postgres).not.toHaveProperty("command");
  });

  it("publishes no database port", () => {
    expect(databases).not.toHaveLength(0);
    for (const { service } of services) for (const port of service.ports ?? []) expect(port).not.toMatch(/:5432$/);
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
