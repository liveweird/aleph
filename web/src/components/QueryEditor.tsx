import { useEffect, useRef } from "react";
import { useComputedColorScheme } from "@mantine/core";
import { autocompletion, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { setDiagnostics } from "@codemirror/lint";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useTranslation } from "react-i18next";
import { queryCompletions, type QueryVocabulary } from "../utils/queryCompletion";
import { toLintDiagnostics, type QueryMarker } from "../utils/queryDiagnostics";
import { cypherStream } from "../utils/queryLanguage";
import classes from "../theme.module.css";

// The colours are variables of the theme, so both schemes are served by one style.
const HIGHLIGHT = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--aleph-code-keyword)", fontWeight: "600" },
  { tag: tags.string, color: "var(--aleph-code-string)" },
  { tag: [tags.number, tags.atom], color: "var(--aleph-code-number)" },
  { tag: tags.comment, color: "var(--mantine-color-dimmed)", fontStyle: "italic" },
  { tag: tags.invalid, color: "var(--mantine-color-error)" },
]);

/**
 * The CodeMirror editor of a query: one view, made once. What changes on a render (the callbacks, the kinds) is read
 * through a ref, and what the view shows (the text, the marks, the scheme, the words) is put into it by effects.
 * Tab is not bound, so it leaves the editor; Escape closes what is offered.
 */
export default function QueryEditor({
  value,
  onChange,
  onRun,
  markers,
  vocabulary,
  describedBy,
  focus,
}: {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  /** What is marked, at the positions of the text that was checked. */
  markers: readonly QueryMarker[];
  vocabulary: QueryVocabulary;
  /** The id of what says how to run and how to leave. */
  describedBy: string;
  /** A request to take the focus, a new object each time, with [part] of the text selected where it is there. */
  focus?: { part?: string };
}) {
  const { t } = useTranslation();
  const scheme = useComputedColorScheme("light");
  const label = t("query.label");
  const hint = t("query.placeholder");
  // CodeMirror's own English: the name of the list of suggestions, and what it announces.
  const suggestions = t("query.completions");
  const deleted = t("query.selectionDeleted");

  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const latest = useRef({ onChange, onRun, vocabulary });
  const compartments = useRef({ scheme: new Compartment(), words: new Compartment() });

  useEffect(() => {
    latest.current = { onChange, onRun, vocabulary };
  }, [onChange, onRun, vocabulary]);

  useEffect(() => {
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          StreamLanguage.define(cypherStream),
          syntaxHighlighting(HIGHLIGHT),
          history(),
          EditorView.lineWrapping,
          keymap.of([
            { key: "Mod-Enter", run: () => (latest.current.onRun(), true) },
            ...completionKeymap,
            ...historyKeymap,
            ...defaultKeymap,
          ]),
          autocompletion({
            override: [
              (context) =>
                queryCompletions(
                  context.state.sliceDoc(0, context.pos),
                  latest.current.vocabulary,
                  context.explicit,
                ),
            ],
          }),
          compartments.current.scheme.of([]),
          compartments.current.words.of([]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latest.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
      parent: host.current ?? undefined,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Made once: a new view would lose the cursor, the history and the list of suggestions. The effects below put into
    // it what changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.scheme.reconfigure(EditorView.theme({}, { dark: scheme === "dark" })),
    });
  }, [scheme]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: compartments.current.words.reconfigure([
        placeholder(hint),
        EditorView.contentAttributes.of({
          "aria-label": label,
          "aria-multiline": "true",
          "aria-describedby": describedBy,
        }),
        EditorState.phrases.of({ Completions: suggestions, "Selection deleted": deleted }),
      ]),
    });
  }, [label, hint, suggestions, deleted, describedBy]);

  // Only when the findings are new: between them CodeMirror moves its marks with the text as it is typed.
  useEffect(() => {
    const view = viewRef.current;
    if (view) view.dispatch(setDiagnostics(view.state, toLintDiagnostics(markers, view.state.doc.toString())));
  }, [markers]);

  // After the effect that puts the text in, so that the part to select is there.
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !focus) return;
    const from = focus.part === undefined ? -1 : view.state.doc.toString().indexOf(focus.part);
    if (from >= 0) view.dispatch({ selection: { anchor: from, head: from + focus.part!.length } });
    view.focus();
  }, [focus]);

  return <div ref={host} className={classes.queryEditor} />;
}
