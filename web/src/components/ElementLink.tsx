import type { MouseEvent, ReactNode } from "react";
import { Anchor, type AnchorProps } from "@mantine/core";
import { Link as RouterLink } from "react-router-dom";
import { useElementPage } from "../hooks/useElementPage";
import ElementName from "./ElementName";

/**
 * An element's name as the way to it. Every linked name of an element or a file is written here: a real link to the
 * element's page, so that a middle or modified click and the context menu do what they do with any link. With `onOpen`
 * a plain click, Enter included, opens the element where the view shows one and stays on the view.
 */
export default function ElementLink({
  element,
  onOpen,
  children,
  variant = "name",
  size = "sm",
  fw = 500,
  inherit,
  className,
  style,
  current,
  place,
  breaks,
}: Pick<AnchorProps, "size" | "fw" | "inherit" | "className" | "style"> & {
  element: { id: number; name: string };
  onOpen?: (elementId: number) => void;
  /**
   * Where the link is told in other words than the name, or holds more than the name. A function is handed the name as
   * it is written, so that a view never writes one itself (`test/names.test.ts`).
   */
  children?: ReactNode | ((name: ReactNode) => ReactNode);
  /** `row` for a link that holds more than the name: the line is then under the name alone. */
  variant?: "name" | "row";
  /** Where the view has chosen this one of its names. */
  current?: boolean;
  /**
   * What this name is among many that are one stop for the Tab key (`hooks/useOneTabStop.ts`). It is written as
   * `data-place`, out of the Tab order.
   */
  place?: string;
  /** Where the name stands in little room: it is broken between its words first. */
  breaks?: boolean;
}) {
  const pageOf = useElementPage();
  const written = <ElementName name={element.name} breaks={breaks} />;
  const words = typeof children === "function" ? children(written) : (children ?? written);
  if (!pageOf) return words;
  const open = (event: MouseEvent) => {
    // Anything but a plain click is left to the browser and the router: a new tab, a new window, a download.
    const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    if (!onOpen || !plain) return;
    event.preventDefault();
    onOpen(element.id);
  };
  return (
    <Anchor
      component={RouterLink}
      to={pageOf(element.id)}
      variant={variant}
      size={size}
      fw={fw}
      inherit={inherit}
      // What a list around it, such as breadcrumbs, gives each of its items.
      className={className}
      style={style}
      ta="left"
      onClick={open}
      aria-current={current ? "true" : undefined}
      data-place={place}
      tabIndex={place === undefined ? undefined : -1}
    >
      {words}
    </Anchor>
  );
}
