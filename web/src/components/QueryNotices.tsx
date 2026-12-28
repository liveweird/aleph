import { Alert } from "@mantine/core";
import { useQueryNotes } from "../hooks/useQueryNotes";

/** What the list of an answer has to be read with, each said apart. */
export default function QueryNotices({ missing, none }: ReturnType<typeof useQueryNotes>) {
  return [...missing, ...(none ? [none] : [])].map((words) => (
    <Alert key={words} color="gray" variant="light">
      {words}
    </Alert>
  ));
}
