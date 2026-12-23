import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, StreamLanguage, bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { setDiagnostics } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Diagnostic, Format } from "../core";

const dsl = StreamLanguage.define<{ depth: number }>({
  startState: () => ({ depth: 0 }),
  token(stream, state) {
    if (stream.eatSpace()) return null;
    if (stream.match(/^(#|\/\/).*/)) return "comment";
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return "string";
    if (stream.match(/^[A-Z][A-Z0-9_]*-\d+/)) return "typeName";
    if (stream.match(/^(task|version|intent|environment|scope|constraints|acceptance|evidence)\b(?!\.)/)) return "keyword";
    if (stream.eat("{")) {
      state.depth++;
      return "bracket";
    }
    if (stream.eat("}")) {
      state.depth = Math.max(0, state.depth - 1);
      return "bracket";
    }
    if (stream.match(/^[^\s{}"]+/)) return null;
    stream.next();
    return null;
  },
  indent: (state, after, cx) => Math.max(0, state.depth - (/^\s*}/.test(after) ? 1 : 0)) * cx.unit,
  languageData: { commentTokens: { line: "#" }, indentOnInput: /^\s*}$/ },
});

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.propertyName, tags.heading], color: "#f2f2f2", fontWeight: "600" },
  { tag: tags.string, color: "#ff93ae" },
  { tag: tags.typeName, color: "#ffe6a3", fontWeight: "500" },
  { tag: [tags.comment, tags.bracket], color: "#5c5c5c" },
  { tag: tags.monospace, color: "#ff93ae" },
]);

const languages: Record<Format, () => import("@codemirror/state").Extension> = {
  dsl: () => dsl,
  json: () => json(),
  markdown: () => markdown(),
  prose: () => [],
};

export interface EditorHandle {
  jump: (from: number, to: number) => void;
}

interface Props {
  value: string;
  language: Format;
  label: string;
  onChange?: (value: string) => void;
  diagnostics?: Diagnostic[];
  ref?: Ref<EditorHandle>;
}

/** Give it a new `key` when the language or editability changes. */
export function Editor({ value, language, label, onChange, diagnostics, ref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const change = useRef(onChange);
  change.current = onChange;
  const initial = useRef({ value, language, label, editable: !!onChange });

  useEffect(() => {
    const { value, language, label, editable } = initial.current;
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          bracketMatching(),
          indentOnInput(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          languages[language](),
          syntaxHighlighting(colors),
          EditorView.contentAttributes.of({ "aria-label": label, ...(editable ? {} : { tabindex: "0" }) }),
          language === "dsl" ? [] : EditorView.lineWrapping,
          editable ? [highlightActiveLine(), highlightActiveLineGutter()] : [EditorState.readOnly.of(true), EditorView.editable.of(false)],
          EditorView.updateListener.of((u) => {
            if (u.docChanged) change.current?.(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
  }, []);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    const v = view.current;
    if (!v || !diagnostics) return;
    const max = v.state.doc.length;
    v.dispatch(
      setDiagnostics(
        v.state,
        diagnostics.map((d) => ({
          from: Math.min(d.from ?? 0, max),
          to: Math.min(d.to ?? 0, max),
          severity: d.level === "note" ? "info" : d.level,
          message: d.hint ? `${d.message}. ${d.hint}` : d.message,
        })),
      ),
    );
  }, [diagnostics, value]);

  useImperativeHandle(ref, () => ({
    jump(from, to) {
      const v = view.current;
      if (!v) return;
      const max = v.state.doc.length;
      v.dispatch({
        selection: { anchor: Math.min(from, max), head: Math.min(to, max) },
        effects: EditorView.scrollIntoView(Math.min(from, max), { y: "center" }),
      });
      v.focus();
    },
  }));

  return <div ref={host} className="h-full min-w-0" />;
}
