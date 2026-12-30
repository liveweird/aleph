import { useState } from "react";

/**
 * Sends a paged list back to its start where [list] is another than at the last render: what it asks for was chosen
 * elsewhere. While rendering, so that the page that was shown is not asked for first, which the new list may not have.
 */
export function useFirstPageOn(list: string, setPage: (page: number) => void): void {
  const [seen, setSeen] = useState(list);
  if (seen !== list) {
    setSeen(list);
    setPage(1);
  }
}
