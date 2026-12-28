import { ActionIcon } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";

/**
 * The icon that opens a page of the source control in a new tab, which learns nothing of where it was opened from.
 * [label] says what it opens and on which host, as the icon alone says neither. It stands beside what it is about and
 * never inside a button or a link.
 */
export default function ExternalSourceLink({ href, label }: { href: string; label: string }) {
  return (
    <ActionIcon
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      // As large as WCAG 2.5.8 asks of a target; the negative margin keeps a line of text as high as it was.
      size={24}
      my={-2}
      style={{ flexShrink: 0, verticalAlign: "middle" }}
      aria-label={label}
      title={label}
    >
      <IconExternalLink size={14} aria-hidden="true" />
    </ActionIcon>
  );
}
