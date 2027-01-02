import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatCount } from "../utils/format";

/** Names in a sentence. The sentence sets it as one thing (`<list/>`), so it takes its items and no children. */
export default function Listed({ items, between, more = 0 }: { items: ReactNode[]; between: string; more?: number }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && between}
          {item}
        </Fragment>
      ))}
      {more > 0 && ` ${t("tables.find.more", { value: formatCount(more, i18n.resolvedLanguage) })}`}
    </>
  );
}
