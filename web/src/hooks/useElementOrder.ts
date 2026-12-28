import { awaitsMeasures, ELEMENT_SETTINGS_KEY, ELEMENT_SORT_FIELDS, measuredBy, shownSort, START_VIEW, type ElementSortField } from "../utils/elementViews";
import { usePagedSort } from "./usePagedSort";
import { useRevision } from "./useRevision";

/**
 * Page, size and order of an element list, with what its revision measured: the order that is asked for is the one that
 * can be shown. [filters] are what sends the list back to its first page.
 */
export function useElementOrder(revisionId: number, filters: unknown[]) {
  const revision = useRevision(revisionId);
  // The most depended on first: by name, the list would start with a page of anonymous objects.
  const paged = usePagedSort<ElementSortField>(
    START_VIEW.field,
    filters,
    { key: ELEMENT_SETTINGS_KEY, sortFields: ELEMENT_SORT_FIELDS },
    START_VIEW.dir,
  );
  const measured = measuredBy(revision.data, revision.isError);
  const order = shownSort(paged.sortField, paged.sortDir, measured);
  return {
    ...paged,
    revision,
    measured,
    order,
    sortParam: `${order.dir === "desc" ? "-" : ""}${order.field}`,
    /** Whether the request has to wait to know whether the order can be shown. */
    awaits: awaitsMeasures(paged.sortField, measured),
  };
}
