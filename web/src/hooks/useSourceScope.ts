import { createContext, useContext } from "react";
import type { Source } from "../utils/sourceLinks";

/**
 * Where the repository on screen is shown in its source control, and the commit of its current revision, which is
 * the one every view of a repository reads. `components/RepositoryFrame.tsx` provides it; without it there are no
 * links. A panel of an earlier revision is closed by the page when a new one comes (`useElementSelection`,
 * `useGraphPanel`), so no place is ever linked at a commit it was not read from.
 */
export const SourceScope = createContext<{ source?: Source; commit?: string }>({});

export const useSourceScope = () => useContext(SourceScope);
