import { Anchor, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { FileDependency, SetAside } from "../api/coChanges";
import {
  DEPENDENCIES,
  DEPENDENCY_LABELS,
  sameChoice,
  SET_ASIDE_LABELS,
  SET_ASIDES,
} from "../utils/coChanges";

/** Whether a choice leaves something out: an empty one and the whole one let everything through. */
const narrows = (chosen: readonly string[], all: readonly string[]) => chosen.length > 0 && chosen.length < all.length;

/**
 * What the list of pairs leaves out, a sentence for each filter that leaves something out, so that nobody takes it for
 * every pair, with the way to show it.
 */
export default function CoChangesLeftOut({
  dependency,
  setAside,
  q,
  onShow,
}: {
  dependency: FileDependency[];
  setAside: SetAside[];
  q: string;
  /** `asides`: the pairs that are set aside, and nothing else changes. `all`: every filter is taken away. */
  onShow: (what: "asides" | "all") => void;
}) {
  const { t } = useTranslation();
  const sentences: string[] = [];
  if (sameChoice(dependency, ["NONE"])) {
    sentences.push(t("coChanges.leftOut.joined"));
  } else if (sameChoice(dependency, ["UNKNOWN"])) {
    sentences.push(t("coChanges.leftOut.told"));
  } else if (narrows(dependency, DEPENDENCIES)) {
    const list = dependency.map((value) => t(DEPENDENCY_LABELS[value])).join(", ");
    sentences.push(t("coChanges.leftOut.dependencies", { list }));
  }
  // Said alone, this is all that the button has to take away.
  const onlyAsides = sameChoice(setAside, ["NONE"]) && sentences.length === 0 && !q;
  if (sameChoice(setAside, ["NONE"])) {
    sentences.push(t("coChanges.leftOut.asidesOut"));
  } else if (narrows(setAside, SET_ASIDES)) {
    const list = setAside.map((value) => t(SET_ASIDE_LABELS[value])).join(", ");
    sentences.push(t("coChanges.leftOut.asides", { list }));
  }
  if (q) sentences.push(t("coChanges.leftOut.path", { value: q }));

  if (sentences.length === 0) return null;
  return (
    <Text size="sm">
      {sentences.map((sentence) => (
        <span key={sentence}>{sentence} </span>
      ))}
      <Anchor
        component="button"
        type="button"
        size="sm"
        underline="always"
        onClick={() => onShow(onlyAsides ? "asides" : "all")}
      >
        {t(onlyAsides ? "coChanges.leftOut.show" : "coChanges.leftOut.showAll")}
      </Anchor>
    </Text>
  );
}
