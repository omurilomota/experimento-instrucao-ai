import { useEffect, useState } from "react";
import type { EditableFormat } from "../core";
import { PILOT_TASKS } from "../data/pilot";

export interface Workspace {
  format: EditableFormat;
  text: string;
  registry: string;
  diff: string;
}

export const starter: Workspace = { format: "dsl", text: PILOT_TASKS[1].source, registry: "{}\n", diff: "" };

const KEY = "speclab.workspace";

function asWorkspace(v: unknown): Workspace | null {
  const w = v as Partial<Workspace> | null;
  if (!w || typeof w.text !== "string" || typeof w.registry !== "string" || !["dsl", "json", "markdown"].includes(w.format ?? "")) return null;
  return { format: w.format!, text: w.text, registry: w.registry, diff: typeof w.diff === "string" ? w.diff : "" };
}

export function loadWorkspace(): Workspace {
  try {
    return asWorkspace(JSON.parse(localStorage.getItem(KEY) ?? "null")) ?? starter;
  } catch {
    return starter;
  }
}
export function saveWorkspace(w: Workspace) {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    // Private mode or full storage: the editor still works, it just won't be remembered.
  }
}

/** The contract travels in the link itself, so sharing needs no server. */
export function shareLink(w: Workspace): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ format: w.format, text: w.text, registry: w.registry }));
  const b64 = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return `${location.href.split("#")[0]}#/s/${b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
export function readShared(payload: string): Workspace | null {
  try {
    const raw = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return asWorkspace(JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}

export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, "").split("/");
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const update = () => setRoute(read());
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  return route;
}

type Counter = (text: string) => number;
let counter: Promise<Counter> | undefined;

/** Undefined until the tokenizer has loaded. */
export function useTokenCounter(): Counter | undefined {
  const [count, setCount] = useState<Counter>();
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      counter ??= import("gpt-tokenizer/encoding/cl100k_base").then((m) => (t: string) => m.countTokens(t));
      counter.then((c) => live && setCount(() => c));
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, []);
  return count;
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
