import type { ElementCategory } from "../utils/graphModel";
import CodeText from "./CodeText";
import SourcePlace from "./SourcePlace";

/** An element's qualified name. Of a file of the repository that is its path, which is written as a place. */
export default function QualifiedName({
  element,
}: {
  element: { category: ElementCategory; qualifiedName: string; external: boolean };
}) {
  const { category, qualifiedName, external } = element;
  if (category === "FILE" && !external) return <SourcePlace path={qualifiedName} />;
  return <CodeText text={qualifiedName} />;
}
