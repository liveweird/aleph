import { Fragment } from "react";
import { Code } from "@mantine/core";
import { escapeOf, INVISIBLE } from "../utils/hiddenText";
import classes from "../theme.module.css";

/** [text] with what cannot be seen written out, framed so that it is told from the same letters typed there. */
export function Written({ text }: { text: string }) {
  // The matches are at the odd indexes.
  return text.split(INVISIBLE).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className={classes.folderEscape}>
        {escapeOf(part)}
      </span>
    ) : (
      part
    ),
  );
}

/** A name from the code: text, isolated from the words around it. */
export default function CodeText({ text }: { text: string }) {
  return (
    <bdi className={classes.codeText}>
      <Written text={text} />
    </bdi>
  );
}

/** A line's indentation, what it says, and the spaces after it: in code the spaces at a line's ends mean nothing. */
function parts(line: string): [string, string, string] {
  let start = 0;
  while (line[start] === " ") start += 1;
  let end = line.length;
  while (end > start && line[end - 1] === " ") end -= 1;
  return [line.slice(0, start), line.slice(start, end), line.slice(end)];
}

/** Lines of code, such as a signature, as written; a tab is four spaces. */
export function CodeLines({ text }: { text: string }) {
  return (
    <Code block dir="ltr" className={classes.codeLines}>
      {text.split(/\r?\n/).map((line, index) => {
        const [indent, said, rest] = parts(line.replaceAll("\t", "    "));
        return (
          <Fragment key={index}>
            {index > 0 && "\n"}
            {indent}
            <bdi>
              <Written text={said} />
            </bdi>
            {rest}
          </Fragment>
        );
      })}
    </Code>
  );
}

/** A path, each of its names isolated so that right-to-left letters cannot reorder it. */
export function CodePath({ path }: { path: string }) {
  return path.split("/").map((name, index) => (
    <Fragment key={index}>
      {index > 0 && "/"}
      <bdi>
        <Written text={name} />
      </bdi>
    </Fragment>
  ));
}
