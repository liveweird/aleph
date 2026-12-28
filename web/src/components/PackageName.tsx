import type { Named } from "../utils/fileGroups";
import CodeText from "./CodeText";

/** A package's name as it is shown, with its module where another package reads the same. */
export default function PackageName({ named, form }: { named: Named; form: "full" | "short" }) {
  return (
    <>
      <CodeText text={named[form]} />
      {named.module !== undefined && (
        <>
          {" · "}
          <CodeText text={named.module} />
        </>
      )}
    </>
  );
}
