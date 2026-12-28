// A text area in the place of the CodeMirror editor: what is around it is tested without one. The marks are written out
// beside it.
import type QueryEditor from "../components/QueryEditor";

export default function QueryEditorStub({
  value,
  onChange,
  onRun,
  markers,
}: Parameters<typeof QueryEditor>[0]) {
  return (
    <>
      <textarea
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
