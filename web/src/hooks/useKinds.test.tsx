import { afterEach, expect, test, vi } from "vitest";
import { listKinds } from "../api/graph";
import { renderWithProviders, screen } from "../test/render";
import { useKinds } from "./useKinds";

vi.mock("../api/graph", () => ({ listKinds: vi.fn() }));

function Words() {
  const { dependencyKindLabel, dependencyKinds } = useKinds();
  if (!dependencyKinds) return null;
  return <p>{["spring.reads_setting", "microprofile.reads_setting", "jakarta.injects", "jakarta.joins", "exposed.reads_table", "exposed.writes_table", "kotlin.reads", "no.such", "no.constructor"].map(dependencyKindLabel).join("; ")}</p>;
}

afterEach(() => vi.restoreAllMocks());

test("words the reads of a setting, the injections, the joins and what reads or writes a table here and every other kind as the server does", async () => {
  vi.mocked(listKinds).mockResolvedValue({
    elementKinds: [],
    dependencyKinds: [
      { kind: "spring.reads_setting", label: "server words", category: "ACCESS" },
      { kind: "microprofile.reads_setting", label: "server words", category: "ACCESS" },
      { kind: "jakarta.injects", label: "server words", category: "WIRING" },
      { kind: "jakarta.joins", label: "server words", category: "WIRING" },
      { kind: "exposed.reads_table", label: "server words", category: "ACCESS" },
      { kind: "exposed.writes_table", label: "server words", category: "ACCESS" },
      { kind: "kotlin.reads", label: "reads", category: "ACCESS" },
    ],
  } as unknown as Awaited<ReturnType<typeof listKinds>>);

  renderWithProviders(<Words />);

  expect(await screen.findByText("reads setting; reads setting; injects; joins; reads table; writes table; reads; no.such; no.constructor")).toBeInTheDocument();
});
