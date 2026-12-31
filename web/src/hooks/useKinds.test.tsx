import { afterEach, expect, test, vi } from "vitest";
import { listKinds } from "../api/graph";
import { renderWithProviders, screen } from "../test/render";
import { useKinds } from "./useKinds";

vi.mock("../api/graph", () => ({ listKinds: vi.fn() }));

function Words() {
  const { dependencyKindLabel, dependencyKinds } = useKinds();
  if (!dependencyKinds) return null;
  return <p>{["spring.reads_setting", "microprofile.reads_setting", "jakarta.injects", "jakarta.joins", "kotlin.calls", "no.such"].map(dependencyKindLabel).join("; ")}</p>;
}

afterEach(() => vi.restoreAllMocks());

test("words the reads of a setting, the injections and the joins here and every other kind as the server does", async () => {
  vi.mocked(listKinds).mockResolvedValue({
    elementKinds: [],
    dependencyKinds: [
      { kind: "spring.reads_setting", label: "server words", category: "ACCESS" },
      { kind: "microprofile.reads_setting", label: "server words", category: "ACCESS" },
      { kind: "jakarta.injects", label: "server words", category: "WIRING" },
      { kind: "jakarta.joins", label: "server words", category: "WIRING" },
      { kind: "kotlin.calls", label: "calls", category: "CALL" },
    ],
  } as unknown as Awaited<ReturnType<typeof listKinds>>);

  renderWithProviders(<Words />);

  expect(await screen.findByText("reads setting; reads setting; injects; joins; calls; no.such")).toBeInTheDocument();
});
