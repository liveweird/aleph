import { Anchor, Box, Breadcrumbs, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ElementRef } from "../api/graph";
import CodeText from "./CodeText";

/** Where the graph stands: the whole repository, then each element around the scope, the scope last. */
export default function ScopeBreadcrumbs({
  scoped,
  path,
  onOpen,
}: {
  /** Whether there is a scope, which [path] does not show while it is still unknown. */
  scoped: boolean;
  /** The outermost first; the last is the scope itself. */
  path: ElementRef[];
  /** `undefined` for the whole repository. */
  onOpen: (element: ElementRef | undefined) => void;
}) {
  const { t } = useTranslation();
  const whole = t("graph.scope.whole");
  const crumbs = [undefined, ...path];
  return (
    <Box component="nav" aria-label={t("graph.scope.label")}>
      <Breadcrumbs
        style={{ flexWrap: "wrap", rowGap: 4 }}
        styles={{ breadcrumb: { whiteSpace: "normal", overflowWrap: "anywhere", textAlign: "left", minWidth: 0 } }}
      >
        {crumbs.map((element, index) => {
          let name = <>{whole}</>;
          if (element) name = element.name ? <CodeText text={element.name} /> : <>{t("graph.anonymous")}</>;
          return index === crumbs.length - 1 && (index > 0 || !scoped) ? (
            <Text key={element?.id ?? "whole"} size="sm" fw={600} aria-current="location" tabIndex={-1}>
              {name}
            </Text>
          ) : (
            <Anchor key={element?.id ?? "whole"} component="button" type="button" size="sm" onClick={() => onOpen(element)}>
              {name}
            </Anchor>
          );
        })}
      </Breadcrumbs>
    </Box>
  );
}
