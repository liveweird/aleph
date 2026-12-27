import {
  ActionIcon,
  Anchor,
  AppShell,
  Badge,
  Input,
  Menu,
  Modal,
  NavLink,
  Table,
  createTheme,
  type MantineColorsTuple,
} from "@mantine/core";
import i18n from "./i18n";
import classes from "./theme.module.css";

// "Aleph" brand palette — Tyrian purple (light → dark, indices 0–9). Keep the SVG colors in
// public/ in sync with this palette when changing a shade.
const aleph: MantineColorsTuple = [
  "#faf2fb",
  "#f3e1f5",
  "#e6c3ea",
  "#d59cdb", // accent text and links in the dark scheme (themeVariables.ts)
  "#c274ca",
  "#ae50b8",
  "#9a34a5",
  "#86198f", // primary (light scheme)
  "#6f1477", // primary (dark scheme)
  "#55105b",
];

// Inter is bundled (via @fontsource-variable/inter, imported in main.tsx) so it loads same-origin
// and satisfies the CSP `font-src 'self'`; the system stack is the fallback (e.g. in tests).
const sans =
  "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// The names of the controls Mantine leaves unnamed or names in English only: the × of a dialog, drawer, toast or alert, and a
// password field's reveal toggle. Used from FUNCTION defaultProps below: Mantine calls those on each render, so the names follow
// the current language.
const closeName = () => i18n.t("common.action.close");
const revealName = () => i18n.t("common.action.showPassword");

// Design language (the sibling apps' "clean enterprise SaaS" posture): the brand purple is the
// interactive accent — primary CTAs, the active nav item, focus — and the bars of a chart, and
// NOTHING else: links are dark text with a hover underline, badges are light tints, icon controls are neutral gray. One
// colour at one intensity for one job, so the few purple elements on a screen are the ones that
// matter. The canvas is a quiet near-white (dark: dark-8) that lets white surfaces lift on a soft,
// diffuse shadow scale. Don't introduce stock-blue actions or stock-green success states.
export const theme = createTheme({
  primaryColor: "aleph",
  // Shade 7 in light mode, 8 in dark — deep, calm CTAs.
  primaryShade: { light: 7, dark: 8 },
  // Pick readable text color on filled brand surfaces automatically.
  autoContrast: true,
  defaultRadius: "md",
  colors: { aleph },
  fontFamily: sans,
  // The dark primary fill is too dark to be seen as a ring, so the ring follows the accent ink.
  focusClassName: classes.focusRing,
  headings: {
    fontFamily: sans,
    fontWeight: "600",
    // Tighter than Mantine's defaults — pages title themselves with order={2}, and the
    // stock 1.625rem reads oversized next to 14-px body text.
    sizes: {
      h1: { fontSize: "1.625rem", lineHeight: "1.3" },
      h2: { fontSize: "1.3rem", lineHeight: "1.35" },
      h3: { fontSize: "1.125rem", lineHeight: "1.4" },
    },
  },
  // Soft, diffuse elevation (the modern-SaaS ambient look) — every `shadow="sm"` Paper picks
  // this up with zero call-site changes.
  shadows: {
    xs: "0 1px 2px rgba(16, 24, 40, 0.04)",
    sm: "0 1px 2px rgba(16, 24, 40, 0.05), 0 1px 3px rgba(16, 24, 40, 0.07)",
    md: "0 4px 8px -2px rgba(16, 24, 40, 0.08), 0 2px 4px -2px rgba(16, 24, 40, 0.06)",
    lg: "0 12px 16px -4px rgba(16, 24, 40, 0.1), 0 4px 6px -2px rgba(16, 24, 40, 0.05)",
    xl: "0 20px 24px -4px rgba(16, 24, 40, 0.1), 0 8px 8px -4px rgba(16, 24, 40, 0.04)",
  },
  components: {
    // Every data table: a card-like frame on the quiet canvas, hoverable rows, and a neutral,
    // compact header row (see theme.module.css). Pages never pass a spacing of their own.
    Table: Table.extend({
      defaultProps: { highlightOnHover: true, verticalSpacing: "xs", horizontalSpacing: "md", fz: "sm" },
      classNames: { table: classes.table, thead: classes.tableHead },
    }),
    Modal: Modal.extend({ defaultProps: { radius: "md" } }),
    // The shell surfaces: white header/navbar over a tinted main canvas, crisp separators.
    AppShell: AppShell.extend({
      classNames: {
        main: classes.appMain,
        header: classes.appHeader,
        navbar: classes.appNavbar,
      },
    }),
    NavLink: NavLink.extend({ classNames: { root: classes.navLink, section: classes.navLinkSection } }),
    // Links are text-coloured and underline on hover — the accent is reserved for actions.
    Anchor: Anchor.extend({ defaultProps: { underline: "hover" }, classNames: { root: classes.anchor } }),
    // Icon-only controls are neutral by default; a destructive one passes color="red" explicitly.
    ActionIcon: ActionIcon.extend({ defaultProps: { variant: "subtle", color: "gray" } }),
    // No focus placeholder: it is a child a `menu` role may not have. An opening menu focuses its first item.
    Menu: Menu.extend({
      defaultProps: { position: "bottom-end", withinPortal: true, shadow: "md", withInitialFocusPlaceholder: false },
      classNames: { itemIndicator: classes.menuItemIndicator },
    }),
    Badge: Badge.extend({ defaultProps: { radius: "sm", variant: "light" } }),
    // A focused field's border is its focus ring: the accent ink, for the same reason.
    Input: Input.extend({ classNames: { wrapper: classes.inputWrapper } }),
    // Plain objects, not `extend`: its types accept only static defaultProps (see closeName).
    ModalCloseButton: { defaultProps: () => ({ "aria-label": closeName() }) },
    DrawerCloseButton: { defaultProps: () => ({ "aria-label": closeName() }) },
    Notification: { defaultProps: () => ({ closeButtonProps: { "aria-label": closeName() } }) },
    Alert: { defaultProps: () => ({ closeButtonLabel: closeName() }) },
    // A toggle keeps one name; its pressed state says whether the password shows.
    PasswordInput: { defaultProps: () => ({ visibilityToggleButtonProps: { "aria-label": revealName() } }) },
  },
});
