import { createContext, useContext } from "react";

/**
 * Where the page of an element of the revision shown is. A repository's pages provide it (`RepositoryFrame`); without
 * it a name has nowhere to lead and is only written.
 */
export const ElementPages = createContext<((elementId: number) => string) | undefined>(undefined);

export const useElementPage = () => useContext(ElementPages);
