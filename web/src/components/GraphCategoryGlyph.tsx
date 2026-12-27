import type { ElementCategory } from "../utils/graphModel";
import classes from "../theme.module.css";

// One silhouette per category, so that a category is told apart without its colour.
const SHAPES: Record<ElementCategory, string> = {
  MODULE: "M2 2h12v12H2z M4 4v2.5h8V4z",
  NAMESPACE: "M1 2.5h5l2 2h7v9H1z",
  FILE: "M3 1h6v5h4v9H3z M10.5 1.5v3h3z",
  TYPE: "M8 1l6 3.5v7L8 15l-6-3.5v-7z",
  EXTENSION: "M6 1h4v5h5v4h-5v5H6v-5H1V6h5z",
  CALLABLE: "M8 1a7 7 0 1 1 0 14a7 7 0 1 1 0-14z",
  VALUE: "M8 0.5L15.5 8L8 15.5L0.5 8z",
};

/** A category's marker: decoration beside a word that names it. */
export default function GraphCategoryGlyph({ category, size = 16 }: { category: ElementCategory; size?: number }) {
  return (
    <svg
      className={classes.graphGlyph}
      data-category={category}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <path d={SHAPES[category]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
