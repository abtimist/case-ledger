import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  CreditCard,
  FileText,
  Globe,
  Link2,
  ListFilter,
  MessageSquareText,
  Plus,
  Server,
  SquarePen,
  Workflow,
  X,
} from "lucide-react";
import { endpoint, type Case, type Evidence, type Finding } from "./data";

type Props = { item: Case; onChange: (item: Case) => void };
const icons = {
  API: Server,
  Ticket: MessageSquareText,
  Payments: CreditCard,
  Worker: Workflow,
  Gateway: Globe,
};
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function CheckEvent({
  event,
  selected,
  onToggle,
}: {
  event: Evidence;
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <label className="check">
      <input
        aria-label={"Cite " + event.id}
        type="checkbox"
        checked={selected.includes(event.id)}
        onChange={() => onToggle(event.id)}
      />
      <span>
        <Check size={13} />
      </span>
    </label>
  );
}

function Editor({
  item,
  onChange,
  selected,
  onToggle,
  close,
}: Props & {
  selected: string[];
  onToggle: (id: string) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [note, setNote] = useState("");
  const [kind, setKind] = useState<Finding["kind"]>("Observation");
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(false);
    try {
      const response = await fetch(endpoint(item.id) + "/findings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note,
          kind,
          next_step: form.get("next"),
          event_ids: selected,
        }),
      });
      if (!response.ok) throw Error();
      onChange(await response.json());
    } catch {
      setError(true);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="row editor-title">
          <h2 id="editor-title">Add finding</h2>
          <button
            disabled={busy}
            type="button"
            className="icon"
            aria-label="Cancel"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>
          <div className="choice row">
            {(["Observation", "Hypothesis"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <label>
            {kind === "Observation"
              ? "What did you observe?"
              : "What might explain it? (unverified)"}
            <textarea
              value={note}
              required
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Describe what the evidence shows…"
              rows={3}
            />
          </label>
          <label>
            Next step <span className="muted">(optional)</span>
            <input
              name="next"
              maxLength={400}
              placeholder="What should the next person check?"
            />
          </label>
          <h3>
            Evidence <span className="muted">· Choose at least one</span>
          </h3>
          {item.events.map((e) => (
            <div key={e.id} className="option row">
              <CheckEvent event={e} selected={selected} onToggle={onToggle} />
              <code>{e.id}</code>
              {e.title}
            </div>
          ))}
        </fieldset>
        {error && (
          <p role="alert">
            Couldn’t save this finding. Check the case and try again.
          </p>
        )}
        <footer className="row">
          <span role="status">{selected.length} selected</span>
          <button
            disabled={!selected.length || !note.trim() || busy}
            className="primary"
          >
            {busy ? "Saving…" : "Save finding"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function Investigation({ item, onChange }: Props) {
  const [source, setSource] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [highlight, setHighlight] = useState("");
  const events = item.events.filter((e) => !source || source === e.source);
  function toggle(id: string) {
    setSelected((ids) =>
      ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    );
  }
  function locate(id: string) {
    setSource("");
    setHighlight(id);
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  }
  function saved(next: Case) {
    onChange(next);
    setEditing(false);
    setSelected([]);
    requestAnimationFrame(() => document.getElementById("findings")?.focus());
  }
  return (
    <div className="investigation">
      <div className="mobile-tools row">
        <button onClick={() => document.getElementById("findings")?.focus()}>
          Findings ({item.findings.length})
        </button>
        <button className="primary mobile-add" onClick={() => setEditing(true)}>
          <Plus />
          Add finding{selected.length > 0 && " (" + selected.length + ")"}
        </button>
      </div>
      <section className="timeline">
        <div className="row section-title">
          <h2>Evidence</h2>
          <span className="count">{events.length}</span>
          <label className="filter row">
            <ListFilter size={15} />
            {source || "All sources"}
            <ChevronDown size={14} />
            <select
              aria-label="Filter by source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="">All sources</option>
              {[...new Set(item.events.map((e) => e.source))]
                .sort()
                .map((s) => (
                  <option key={s}>{s}</option>
                ))}
            </select>
          </label>
        </div>
        {!!events.length && (
          <div className="date row">
            {date.format(new Date(events[0].occurred_at))} · UTC
          </div>
        )}
        {!events.length && <p className="empty">No evidence found.</p>}
        <ol>
          {events.map((e) => {
            const Icon = icons[e.source];
            return (
              <li
                id={e.id}
                key={e.id}
                tabIndex={-1}
                className={
                  "event " +
                  e.source +
                  (selected.includes(e.id) ? " selected" : "") +
                  (highlight === e.id ? " highlight" : "")
                }
                onBlur={() => setHighlight("")}
              >
                <span className="node">
                  <Icon size={16} />
                </span>
                <div className="event-body">
                  <div className="row event-meta">
                    <b>{e.source}</b>
                    <time dateTime={e.occurred_at}>
                      {e.occurred_at.slice(11, 19)}
                    </time>
                    <code>{e.id}</code>
                  </div>
                  <h3>{e.title}</h3>
                  <p>{e.detail}</p>
                  <code className="trace row">
                    <Link2 size={13} />
                    {e.trace}
                  </code>
                </div>
                <CheckEvent event={e} selected={selected} onToggle={toggle} />
              </li>
            );
          })}
        </ol>
      </section>
      <aside className="notes">
        <div className="row section-title">
          <h2>Investigation</h2>
        </div>
        <button className="primary add" onClick={() => setEditing(true)}>
          <Plus />
          Add finding{selected.length > 0 && " (" + selected.length + ")"}
        </button>
        <div className="questions">
          <h3 className="row">
            <CircleHelp />
            Questions to check
          </h3>
          <ul>
            {item.leads.map((l) => (
              <li key={l.id}>{l.question}</li>
            ))}
          </ul>
        </div>
        <div className="row" id="findings" tabIndex={-1}>
          <h3>Findings</h3>
          <span className="count">{item.findings.length}</span>
        </div>
        {!item.findings.length ? (
          <div className="blank">
            <SquarePen size={23} />
            <strong>No findings yet</strong>
            <p>
              Cite evidence and save a finding to unlock the Markdown handoff.
            </p>
          </div>
        ) : (
          item.findings.map((f) => (
            <article key={f.id} className="finding">
              <h3 className="row">
                <FileText />
                {f.kind}
                {f.kind === "Hypothesis" && " · Unverified"}
              </h3>
              <p>{f.note}</p>
              {f.next_step && (
                <div className="step row">
                  <ArrowRight />
                  {f.next_step}
                </div>
              )}
              <div className="row refs">
                {f.event_ids.map((id) => (
                  <button
                    key={id}
                    onClick={() => locate(id)}
                    aria-label={"Show " + id}
                  >
                    <Link2 />
                    {id}
                  </button>
                ))}
              </div>
            </article>
          ))
        )}
      </aside>
      {editing && (
        <Editor
          item={item}
          onChange={saved}
          selected={selected}
          onToggle={toggle}
          close={() => setEditing(false)}
        />
      )}
    </div>
  );
}
