import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { endpoint } from "./data";

type Snapshot = { file: Blob; markdown: string };

export function Handoff({ id, close }: { id: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint(id) + "/handoff.md", {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(15000),
          ]),
          cache: "no-store",
        });
        if (
          response.status !== 200 ||
          response.headers.get("content-type")?.split(";")[0] !==
            "text/markdown"
        )
          throw Error();
        const file = await response.blob();
        if (!file.size) throw Error();
        const markdown = await file.text();
        if (!controller.signal.aborted) setSnapshot({ file, markdown });
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    return () => controller.abort();
  }, [id, attempt]);

  function download(file: Blob) {
    // Never re-fetch here. Another tab may have added evidence since preview.
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = id + "-handoff.md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return (
    <dialog
      ref={dialog}
      className="preview"
      aria-labelledby="preview-title"
      onCancel={close}
    >
      <div className="editor-title row">
        <h2 id="preview-title">Handoff preview</h2>
        <button
          ref={closeButton}
          onClick={close}
          className="icon"
          aria-label="Close preview"
        >
          <X />
        </button>
      </div>
      {failed ? (
        <div className="notice">
          <p role="alert">
            Couldn’t load the handoff. Your findings are saved.
          </p>
          <button
            onClick={() => {
              closeButton.current?.focus();
              setFailed(false);
              setAttempt((v) => v + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : !snapshot ? (
        <p role="status" className="notice">
          Preparing Markdown…
        </p>
      ) : (
        <>
          <p className="preview-hint">
            Includes all evidence, even when filtered. Reopen to see later
            changes.
          </p>
          <pre tabIndex={0} aria-label="Markdown snapshot" role="region">
            {snapshot.markdown}
          </pre>
          <footer className="row">
            <button className="primary" onClick={() => download(snapshot.file)}>
              <Download />
              Download Markdown
            </button>
            <button className="icon" onClick={close}>
              Back to case
            </button>
          </footer>
        </>
      )}
    </dialog>
  );
}
