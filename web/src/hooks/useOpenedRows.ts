import { useState } from "react";
import { branchesTo, type ModuleTree } from "../utils/endpoints";

/**
 * Which rows of the tree of paths were opened or closed by hand, kept while the other picture is shown. The rows over the
 * chosen endpoint are opened when it is chosen, or asked for again ([revealed]), and stay so until closed.
 */
export function useOpenedRows(trees: readonly ModuleTree[], chosen: number | undefined, revealed: number) {
  const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [openedFor, setOpenedFor] = useState("");
  const asked = `${chosen} ${revealed}`;
  if (chosen !== undefined && asked !== openedFor) {
    setOpenedFor(asked);
    setChoices(new Map([...choices, ...branchesTo(trees, chosen).map((node) => [node.key, true] as const)]));
  }
  return { choices, setChoices, asked };
}
