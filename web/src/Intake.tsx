import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { endpoint, type Case, type Evidence } from "./data";

type Props = { close: () => void } & (
  | { kind: "case"; created: (item: Case) => void }
  | (({ kind: "event" } | { kind: "correction"; event: Evidence }) & {
      caseId: string;
      created: (item: Case, id: string) => void;
    })
);

function CaseFields() {
  return (
    <>
      <label>
        Case title
        <input
          name="title"
          required
          maxLength={120}
          placeholder="What went wrong?"
        />
      </label>
      <label>
        Summary
        <textarea
          name="summary"
          required
          maxLength={1000}
          rows={3}
          placeholder="Describe the impact and what is still unknown."
        />
      </label>
      <label>
        Priority
        <select name="priority" defaultValue="P2">
          <option value="P1">P1 · High</option>
          <option value="P2">P2 · Medium</option>
          <option value="P3">P3 · Low</option>
        </select>
      </label>
      <label>
        Service or project <span className="muted">(optional)</span>
        <input name="account" maxLength={60} />
      </label>
      <label>
        Question to check <span className="muted">(optional)</span>
        <input
          name="question"
          maxLength={200}
          placeholder="Ask a yes or no question"
        />
      </label>
    </>
  );
}

function EvidenceFields() {
  const [now] = useState(() => new Date().toISOString().slice(0, 19));
  return (
    <>
      <label>
        Event title
        <input
          name="title"
          required
          maxLength={120}
          placeholder="What happened?"
        />
      </label>
      <label>
        Source
        <select name="source" defaultValue="Log">
          {[
            "Log",
            "Note",
            "Ticket",
            "API",
            "Worker",
            "Gateway",
            "Payments",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Event time (UTC)
        <input
          type="datetime-local"
          step="1"
          min="0001-01-01T00:00"
          max="9999-12-31T23:59:59"
          name="occurred_at"
          required
          defaultValue={now}
        />
      </label>
      <label>
        Evidence text
        <textarea
          name="detail"
          required
          maxLength={2000}
          rows={4}
          placeholder="Paste up to 2,000 characters of plain text."
        />
      </label>
      <label>
        Trace ID <span className="muted">(optional)</span>
        <input
          name="trace"
          maxLength={64}
          pattern={"[a-zA-Z0-9._\\-]*"}
          title="Letters, numbers, periods, underscores and hyphens only"
          aria-describedby="trace-tip"
        />
      </label>
      <p id="trace-tip">
        Use letters, digits, periods, underscores or hyphens. Reuse an ID to
        link events.
      </p>
    </>
  );
}

function CorrectionFields({ event }: { event: Evidence }) {
  return (
    <>
      <div className="original">
        <strong>{event.title}</strong>
        <p>
          {event.source} ·{" "}
          {event.occurred_at.replace("T", " ").replace("Z", " UTC")}
        </p>
        <details>
          <summary>Original evidence</summary>
          <p>{event.detail}</p>
          {event.trace && <code>{event.trace}</code>}
        </details>
        {event.corrections.length > 0 && (
          <p>
            <strong>Latest correction</strong>
            {" · "}
            {event.corrections[0].note}
          </p>
        )}
      </div>
      <label>
        Correction note
        <textarea
          name="note"
          required
          maxLength={600}
          rows={4}
          aria-describedby="correction-hint"
          placeholder="What was wrong, what is correct and why?"
        />
      </label>
      <p id="correction-hint">
        Up to 600 characters. The newest note appears first. Original evidence,
        timeline order and findings stay unchanged.
      </p>
    </>
  );
}

export function Intake(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const retryFocus = useRef<HTMLElement | null>(null);
  const [requestKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("input, textarea")?.focus();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    // A failed request disables the fieldset until the next render.
    const field = retryFocus.current;
    if (busy || !field) return;
    retryFocus.current = null;
    field.focus();
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement
    )
      field.reportValidity();
  }, [busy, error]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    for (const field of form.elements) {
      if (
        (field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement) &&
        field.required &&
        !field.value.trim()
      ) {
        field.setCustomValidity(
          "Enter text, including at least one visible character.",
        );
        field.reportValidity();
        return;
      }
    }
    if (props.kind === "event") {
      const time = values.occurred_at;
      values.occurred_at = time.length === 16 ? time + ":00Z" : time + "Z";
    } else if (props.kind === "correction") {
      values.event_id = props.event.id;
    }
    setBusy(true);
    setError("");
    try {
      const url =
        props.kind === "case"
          ? "/api/cases"
          : endpoint(props.caseId) +
            (props.kind === "event" ? "/events" : "/corrections");
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": requestKey,
        },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 422) {
        const issue = (await response.json()).detail[0];
        const field = form.elements.namedItem(issue.loc.at(-1));
        setError("Check the highlighted field and remove hidden characters.");
        if (
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement
        ) {
          field.setCustomValidity(issue.msg);
          retryFocus.current = field;
        }
        return;
      }
      if (response.status === 409) {
        setError(
          "An earlier version was saved. Reload the case before making another entry.",
        );
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (props.kind === "case") props.created(data);
      else props.created(data.case, data.event_id);
    } catch {
      setError("Couldn’t verify the save. Retry without changing the entry.");
      retryFocus.current = form.querySelector("button.primary");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="intake"
      aria-labelledby="intake-title"
      aria-describedby="privacy"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) props.close();
      }}
    >
      <form
        onSubmit={save}
        onInput={(e) => {
          const f = e.target;
          if (f instanceof HTMLInputElement || f instanceof HTMLTextAreaElement)
            f.setCustomValidity("");
          setError("");
        }}
      >
        <div className="row editor-title">
          <h2 id="intake-title">
            {props.kind === "case"
              ? "New case"
              : props.kind === "event"
                ? "Add evidence · " + props.caseId
                : "Add correction · " + props.event.id}
          </h2>
          <button
            type="button"
            className="icon"
            aria-label="Close dialog"
            disabled={busy}
            onClick={props.close}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>
          <p id="privacy">
            Saved on this server. Use synthetic text only. Exclude customer data
            and secrets.
          </p>
          {props.kind === "case" ? (
            <CaseFields />
          ) : props.kind === "event" ? (
            <EvidenceFields />
          ) : (
            <CorrectionFields event={props.event} />
          )}
        </fieldset>
        <footer>
          {error && <p role="alert">{error}</p>}
          <div className="row">
            <button className="primary" disabled={busy}>
              {busy
                ? "Saving…"
                : props.kind === "case"
                  ? "Create case"
                  : props.kind === "event"
                    ? "Save evidence"
                    : "Save correction"}
            </button>
            <button
              className="icon"
              type="button"
              disabled={busy}
              onClick={props.close}
            >
              Cancel
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
