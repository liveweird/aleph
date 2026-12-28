// A text area in the place of the CodeMirror editor: what is around it is tested without one. The marks are written out
// beside it, and a request for the focus is met as the editor meets it.
import { useEffect, useRef } from "react";
import type QueryEditor from "../components/QueryEditor";

export default function QueryEditorStub({
  value,
  onChange,
  onRun,
  markers,
  focus,
}: Parameters<typeof QueryEditor>[0]) {
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!focus) return;
    area.current!.focus();
    const from = focus.part === undefined ? -1 : area.current!.value.indexOf(focus.part);
    if (from >= 0) area.current!.setSelectionRange(from, from + focus.part!.length);
  }, [focus]);
  return (
    <>
      <textarea
        ref={area}
        aria-label="Query"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.ctrlKey && event.key === "Enter") onRun();
        }}
      />
      <output aria-label="Marks">{markers.map((marker) => marker.message).join("\n")}</output>
    </>
  );
}
