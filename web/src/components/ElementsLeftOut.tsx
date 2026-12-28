import { Anchor, Text } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import type { ElementOrigin } from "../api/elements";
import { sameCategories } from "../utils/elementViews";
import { CATEGORY_LABELS } from "../utils/graphLabels";
import { ELEMENT_CATEGORIES, type ElementCategory } from "../utils/graphModel";

/** What is written in the code, not what holds it. */
const DECLARATIONS: ElementCategory[] = ["TYPE", "EXTENSION", "CALLABLE", "VALUE"];

/** The narrowings of the category filter that are said in words: what is listed, without and with test code left out. */
const NARROWED: { categories: ElementCategory[]; words: [ParseKeys, ParseKeys] }[] = [
  { categories: ["TYPE"], words: ["elements.leftOut.types", "elements.leftOut.typesNoTests"] },
  { categories: ["CALLABLE"], words: ["elements.leftOut.callables", "elements.leftOut.callablesNoTests"] },
  { categories: ["FILE"], words: ["elements.leftOut.files", "elements.leftOut.filesNoTests"] },
  { categories: DECLARATIONS, words: ["elements.leftOut.containers", "elements.leftOut.both"] },
];

const ORIGIN_WORDS: Record<ElementOrigin, ParseKeys> = {
  WRITTEN: "elements.leftOut.written",
  GENERATED: "elements.leftOut.generated",
  SYNTHESIZED: "elements.leftOut.synthesized",
};

/** Every filter of the list, as it is asked. */
export interface Narrowing {
  categories: ElementCategory[];
  /** The kinds asked for, by their names. */
  kinds: string[];
  name: string;
  declared: "own" | "external" | "any";
  test: "" | "true" | "false";
  origin: ElementOrigin | "";
}

/** The way on: what is shown by it, said on the button. */
export type Show = "all" | "containers" | "tests";

const SHOW_LABELS: Record<Show, ParseKeys> = {
  all: "elements.leftOut.showAll",
  containers: "elements.leftOut.show",
  tests: "elements.leftOut.showTests",
};

/**
 * Where the list leaves out no more than holders of code or test code, the button shows those; where it leaves out
 * anything else, it shows everything. Only what the repository declares being listed needs no button.
 */
function wayOn({ categories, kinds, name, declared, test, origin }: Narrowing): Show | undefined {
  const declarations = sameCategories(categories, DECLARATIONS);
  const everyCategory = categories.length === 0 || categories.length === ELEMENT_CATEGORIES.length;
  const more = [!declarations && !everyCategory, kinds.length, name, declared === "external", test === "true", origin];
  if (more.some(Boolean)) return "all";
  if (declarations) return "containers";
  return test === "false" ? "tests" : undefined;
}

/**
 * What the list leaves out, a sentence for each filter that leaves something out, so that nobody takes it for
 * everything, with the way to show it.
 */
export default function ElementsLeftOut({ narrowing, onShow }: { narrowing: Narrowing; onShow: (show: Show) => void }) {
  const { t } = useTranslation();
  const { categories, kinds, name, declared, test, origin } = narrowing;
  const sentences: string[] = [];
  if (declared === "own") sentences.push(t("elements.ownOnly"));
  if (declared === "external") sentences.push(t("elements.leftOut.external"));

  const narrowed = NARROWED.find((one) => sameCategories(categories, one.categories));
  if (narrowed) {
    sentences.push(t(narrowed.words[test === "false" ? 1 : 0]));
  } else {
    if (categories.length > 0 && categories.length < ELEMENT_CATEGORIES.length) {
      const list = categories.map((category) => t(CATEGORY_LABELS[category])).join(", ");
      sentences.push(t("elements.leftOut.categories", { list }));
    }
    if (test === "false") sentences.push(t("elements.leftOut.tests"));
  }
  if (test === "true") sentences.push(t("elements.leftOut.onlyTests"));
  if (kinds.length > 0) sentences.push(t("elements.leftOut.kinds", { list: kinds.join(", ") }));
  if (name) sentences.push(t("elements.leftOut.name", { value: name }));
  if (origin) sentences.push(t(ORIGIN_WORDS[origin]));

  if (sentences.length === 0) return null;
  const show = wayOn(narrowing);
  return (
    <Text size="sm">
      {sentences.map((sentence) => (
        <span key={sentence}>{sentence} </span>
      ))}
      {show && (
        <Anchor component="button" type="button" size="sm" underline="always" onClick={() => onShow(show)}>
          {t(SHOW_LABELS[show])}
        </Anchor>
      )}
    </Text>
  );
}
