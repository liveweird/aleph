import type { ParseKeys } from "i18next";
import { IconFolders, IconHistory, IconHome, IconKey, IconUsers, type Icon } from "@tabler/icons-react";

export type NavLeaf = {
  to: string;
  /** An i18n key, resolved with t() at render time. */
  label: ParseKeys;
  icon: Icon;
};

/** A labelled, always-open block of leaves — a section, never a collapsible group. */
export type NavSection = {
  label: ParseKeys;
  items: ReadonlyArray<NavLeaf>;
  /** Shown to administrators only. For navigation alone: the pages guard themselves and the server authorizes. */
  adminOnly?: boolean;
};

const NAV_SECTIONS: ReadonlyArray<NavSection> = [
  {
    label: "appShell.section.workspace",
    items: [
      { to: "/", label: "appShell.nav.home", icon: IconHome },
      { to: "/repositories", label: "appShell.nav.repositories", icon: IconFolders },
    ],
  },
  {
    label: "appShell.section.administration",
    items: [{ to: "/users", label: "appShell.nav.users", icon: IconUsers }],
    adminOnly: true,
  },
];

/** The navigation model, shared by the sidebar and the command palette: the sections this user may see. */
export function sectionsFor(admin: boolean): ReadonlyArray<NavSection> {
  return NAV_SECTIONS.filter((section) => admin || !section.adminOnly);
}

/** Account-scoped leaves: the header user menu and the palette render them, the sidebar never. */
export const ACCOUNT_NAV: ReadonlyArray<NavLeaf> = [
  { to: "/change-password", label: "appShell.nav.changePassword", icon: IconKey },
  { to: "/changelog", label: "appShell.nav.changelog", icon: IconHistory },
];

/** Longest-matching-prefix active-link resolution over `leaves` (a leaf matches the exact path
 *  or a sub-path of it, so `/user` never matches `/users`; the home leaf `/` matches only itself). */
export function activeNavPath(pathname: string, leaves: ReadonlyArray<NavLeaf>): string | null {
  const matches = (to: string) => pathname === to || pathname.startsWith(`${to}/`);
  return (
    leaves
      .map((leaf) => leaf.to)
      .filter(matches)
      .sort((a, b) => b.length - a.length)[0] ?? null
  );
}
