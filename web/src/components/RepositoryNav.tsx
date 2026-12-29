import { Button, Group } from "@mantine/core";
import type { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { usePeriod } from "../hooks/usePeriod";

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
  const { pathname } = useLocation();
  const { keep } = usePeriod();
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
            to={keep(to)}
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
