import type { Named } from "../utils/fileGroups";
import CodeText from "./CodeText";
import ElementLink from "./ElementLink";

/**
 * A package's name as it is shown, with its module where another package reads the same. With `leadsTo` the package's
 * name is the way to it; in the picture, where it is pressed for its colour, it is not.
 */
export default function PackageName({
  named,
  form,
  leadsTo,
}: {
  named: Named;
  form: "full" | "short";
  leadsTo?: { id: number; onOpen: (elementId: number) => void; current?: boolean; place?: string };
}) {
  return (
    <>
      {leadsTo ? (
        <ElementLink
          element={{ id: leadsTo.id, name: named[form] }}
          onOpen={leadsTo.onOpen}
          current={leadsTo.current}
          place={leadsTo.place}
          inherit
        />
      ) : (
        <CodeText text={named[form]} />
      )}
      {named.module !== undefined && (
        <>
          {" · "}
          <CodeText text={named.module} />
        </>
      )}
    </>
  );
}
