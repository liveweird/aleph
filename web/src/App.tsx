import { lazy, Suspense } from "react";
import { Anchor, AppShell, Box, Burger, Flex, Group, NavLink, ScrollArea, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Link as RouterLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { RedirectIfAuthed, RequireAuth } from "./auth";
import BrandLogo from "./components/BrandLogo";
import CommandPalette from "./components/CommandPalette";
import { RouteErrorBoundary } from "./components/ErrorBoundary";
import LoadingBlock from "./components/LoadingBlock";
import UserMenu from "./components/UserMenu";
import VersionStamp from "./components/VersionStamp";
import { PeriodProvider } from "./hooks/usePeriod";
import { activeNavPath, sectionsFor, type NavLeaf } from "./utils/navigation";
import { isAdmin } from "./api/session";
import classes from "./theme.module.css";

const Login = lazy(() => import("./pages/Login"));
const Home = lazy(() => import("./pages/Home"));
const Users = lazy(() => import("./pages/Users"));
const CreateUser = lazy(() => import("./pages/CreateUser"));
const EditUser = lazy(() => import("./pages/EditUser"));
const Repositories = lazy(() => import("./pages/Repositories"));
const RepositoryDetails = lazy(() => import("./pages/RepositoryDetails"));
const RepositoryCoChanges = lazy(() => import("./pages/RepositoryCoChanges"));
const RepositoryElement = lazy(() => import("./pages/RepositoryElement"));
const RepositoryElements = lazy(() => import("./pages/RepositoryElements"));
const RepositoryEndpoints = lazy(() => import("./pages/RepositoryEndpoints"));
const RepositoryFiles = lazy(() => import("./pages/RepositoryFiles"));
const RepositoryMap = lazy(() => import("./pages/RepositoryMap"));
const RepositoryReach = lazy(() => import("./pages/RepositoryReach"));
const RepositoryGraph = lazy(() => import("./pages/RepositoryGraph"));
const RepositoryTables = lazy(() => import("./pages/RepositoryTables"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const Changelog = lazy(() => import("./pages/Changelog"));
const NotFound = lazy(() => import("./pages/NotFound"));

function RouteFallback() {
  return (
    <LoadingBlock mih={200} />
  );
}

function Shell() {
  const { t } = useTranslation();
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();

  // The nav model lives in utils/navigation.ts (shared with the command palette).
  const sections = sectionsFor(isAdmin());
  const activeTo = activeNavPath(
    pathname,
    sections.flatMap((section) => section.items),
  );

  const renderLeaf = (leaf: NavLeaf) => {
    const active = leaf.to === activeTo;
    const Icon = leaf.icon;
    return (
      <NavLink
        key={leaf.to}
        component={RouterLink}
        to={leaf.to}
        active={active}
        aria-current={active ? "page" : undefined}
        label={t(leaf.label)}
        leftSection={<Icon size={18} stroke={1.5} />}
        onClick={close}
      />
    );
  };

  return (
    <AppShell
      header={{ height: 48 }}
      navbar={{ width: 240, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        {/* Following the link would replace the address's fragment, where a query or an element's keys are kept. */}
        <a
          href="#main-content"
          className="skip-link"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById("main-content")?.focus();
          }}
        >
          {t("appShell.skipToContent")}
        </a>
        <Group h={48} px={{ base: "xs", sm: "md" }} justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label={t("appShell.navigation")} />
            <Anchor component={RouterLink} to="/" underline="never" c="inherit">
              <Group gap="sm" wrap="nowrap">
                <BrandLogo />
                <Text fw={600} size="md" className={classes.brandText}>
                  {t("appShell.brand")}
                </Text>
              </Group>
            </Anchor>
          </Group>
          <Flex gap={{ base: "xs", sm: "sm" }} align="center" wrap="nowrap">
            <CommandPalette />
            <UserMenu />
          </Flex>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        {/* The link list scrolls when it outgrows the viewport; the version stamp stays pinned. */}
        <AppShell.Section grow component={ScrollArea} type="hover" scrollbarSize={6} offsetScrollbars>
          {sections.map((section) => (
            // A labelled, always-open block — never a toggle, so every leaf stays in the DOM
            // for tests and deep links.
            <Box key={section.label} role="group" aria-label={t(section.label)}>
              <Text component="div" className={classes.navSectionLabel}>
                {t(section.label)}
              </Text>
              {section.items.map(renderLeaf)}
            </Box>
          ))}
        </AppShell.Section>
        <AppShell.Section pt="xs" style={{ borderTop: "1px solid var(--mantine-color-default-border)" }}>
          <VersionStamp to="/changelog" ta="center" pt={4} />
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main id="main-content" tabIndex={-1}>
        {/* A page crash stays inside the main area — header/nav keep working, and navigating
            anywhere remounts the boundary (see components/ErrorBoundary.tsx). The inner
            Suspense keeps the shell mounted while a lazy page chunk loads. */}
        <RouteErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </AppShell.Main>
    </AppShell>
  );
}

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <PeriodProvider>
        <Routes>
          <Route
            path="/login"
            element={
              <RedirectIfAuthed>
                <Login />
              </RedirectIfAuthed>
            }
          />
          <Route element={<RequireAuth />}>
            <Route element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="repositories" element={<Repositories />} />
              <Route path="repositories/:id" element={<RepositoryDetails />} />
              <Route path="repositories/:id/element" element={<RepositoryElement />} />
              <Route path="repositories/:id/elements" element={<RepositoryElements />} />
              <Route path="repositories/:id/co-changes" element={<RepositoryCoChanges />} />
              <Route path="repositories/:id/files" element={<RepositoryFiles />} />
              <Route path="repositories/:id/map" element={<RepositoryMap />} />
              <Route path="repositories/:id/map/reach" element={<RepositoryReach />} />
              <Route path="repositories/:id/graph" element={<RepositoryGraph />} />
              <Route path="repositories/:id/tables" element={<RepositoryTables />} />
              <Route path="repositories/:id/endpoints" element={<RepositoryEndpoints />} />
              <Route path="users" element={<Users />} />
              <Route path="users/new" element={<CreateUser />} />
              <Route path="users/:id/edit" element={<EditUser />} />
              <Route path="change-password" element={<ChangePassword />} />
              <Route path="changelog" element={<Changelog />} />
              {/* The authenticated catch-all — LAST child, never feature-gated. */}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </PeriodProvider>
    </Suspense>
  );
}
