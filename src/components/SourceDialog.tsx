import { useEffect, useRef, useState } from "react";
import { Arrow } from "./CodeBlock";
import { downloadSource } from "../lib/source";

export const REPOSITORY_URL = import.meta.env.VITE_GITHUB_URL?.trim() || "";

export function SourceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current?.close();
  }, [open]);
  return (
    <dialog ref={dialog} aria-labelledby="source-title" onCancel={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className="source-dialog m-auto w-[calc(100%-2rem)] max-w-xl rounded-lg border border-rule bg-sheet p-7 text-ink sm:p-9">
      <div className="flex items-start justify-between gap-6">
        <h2 id="source-title" className="text-3xl">Get the source</h2>
        <button onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 px-2 py-1 text-2xl leading-none hover:bg-tint">×</button>
      </div>
      <p className="mt-4 text-mute">SpecLab is open source under the MIT license. The public repository URL has not been supplied for this project, so this site does not link to an unrelated repository.</p>
      <p className="mt-3">Download the current source, including the language, validator, CLI, examples and website.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn btn-main" onClick={async () => { await downloadSource(); setStatus("Source archive downloaded."); }}>Download source (.zip)</button>
        <a className="btn" href="https://github.com/new?name=SpecLab&description=Structured+specifications+for+coding+agents" target="_blank" rel="noreferrer">Create on GitHub <Arrow diagonal /></a>
      </div>
      <p role="status" className="mt-3 min-h-6 text-sm text-green">{status}</p>
      <a href="#/docs/contributing" onClick={onClose} className="link text-sm">How to contribute</a>
    </dialog>
  );
}
