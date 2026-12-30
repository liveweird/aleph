import { Button, Group } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { SHOWN_SEARCH } from "../hooks/useShownExternal";

const PAGES: { path: string; label: ParseKeys }[] = [
  { path: "", label: "indexing.nav.overview" },
  { path: "/map", label: "indexing.nav.map" },
  { path: "/graph", label: "indexing.nav.graph" },
  { path: "/elements", label: "indexing.nav.elements" },
  { path: "/co-changes", label: "indexing.nav.coChanges" },
  { path: "/files", label: "indexing.nav.files" },
];

/** The pages of one repository. */
export default function RepositoryNav({ repositoryId }: { repositoryId: number }) {
  const { t } = useTranslation();
  const { pathname, search, hash } = useLocation();
  // The address of the page one is on may say that libraries are shown, which its link does not: followed as any other,
  // it would add an entry that is then rewritten into a copy of the one before, and Back would seem to do nothing.
  const onlySaysShown = search === SHOWN_SEARCH && hash === "";
  return (
    <Group component="nav" aria-label={t("indexing.nav.label")} gap={4}>
      {PAGES.map((page) => {
        const to = `/repositories/${repositoryId}${page.path}`;
        // What lies under a page belongs to it.
        const active = pathname === to || (page.path !== "" && pathname.startsWith(`${to}/`));
        return (
          <Button
            key={to}
            component={RouterLink}
            to={to}
            // Otherwise the router decides: it replaces where the addresses are the same.
            replace={onlySaysShown && pathname === to ? true : undefined}
            size="compact-sm"
            variant={active ? "light" : "subtle"}
            color={active ? undefined : "gray"}
            c={active ? undefined : "dimmed"}
            aria-current={active ? "page" : undefined}
          >
            {t(page.label)}
          </Button>
        );
      })}
    </Group>
  );
}
