import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CircleHelp,
  Check,
  ChevronRight,
  FileText,
  Link2,
  Plus,
  SquarePen,
  X,
} from "lucide-react";
import {
  endpoint,
  type Case,
  type Evidence,
  type Finding,
  type Lead,
} from "./data";

import { Intake } from "./Intake";
import { Timeline, CheckEvent } from "./Timeline";

type Props = { item: Case; onChange: (item: Case) => void };
function Editor({
  item,
  onChange,
  selected,
  onToggle,
  close,
  lead,
}: Props & {
  lead: Lead | null;
  selected: string[];
  onToggle: (id: string) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [requestKey] = useState(() => crypto.randomUUID());
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState<Finding["kind"]>("Observation");
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint(item.id) + "/findings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": requestKey,
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          note,
          kind,
          next_step: form.get("next"),
          event_ids: selected,
          review: lead
            ? { lead_id: lead.id, stance: form.get("stance") }
            : null,
        }),
      });
      if (response.status === 409) {
        setError(
          "An earlier version was saved. Close the editor and reload the case to review it.",
        );
        setBusy(false);
        return;
      }
      if (!response.ok) throw Error();
      onChange(await response.json());
    } catch {
      setError(
        "Couldn’t verify the save. Retry the same finding to avoid duplicates.",
      );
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
          <h2 id="editor-title">{lead ? "Assess question" : "Add finding"}</h2>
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
          {lead && (
            <div className="assessment">
              <strong>{lead.question}</strong>
              <label className="row">
                Assessment
                <select
                  name="stance"
                  defaultValue="Unclear"
                  aria-label="Assessment"
                >
                  <option>Unclear</option>
                  <option>Leans yes</option>
                  <option>Leans no</option>
                </select>
              </label>
            </div>
          )}
          <div className="choice row">
            {(["Observation", "Hypothesis"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {kind === k && <Check />}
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
              <span>
                {e.title}
                {e.corrections.length > 0 && (
                  <span className="citation-note">
                    Latest correction · {e.corrections[0].note}
                  </span>
                )}
              </span>
            </div>
          ))}
        </fieldset>
        <footer>
          {error && <p role="alert">{error}</p>}
          <div className="row">
            <span role="status">{selected.length} selected</span>
            <button
              disabled={!selected.length || !note.trim() || busy}
              className="primary"
            >
              {busy ? "Saving…" : "Save finding"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}

export function Investigation({
  item,
  onChange,
  selection,
}: Props & { selection?: { trace: string } }) {
  const [adding, setAdding] = useState(false);
  const [correcting, setCorrecting] = useState<Evidence>();
  const correctedIds = new Set(
    item.events.filter((e) => e.corrections.length).map((e) => e.id),
  );
  const [lastFinding, setLastFinding] = useState<number>();
  const [savedEvent, setSavedEvent] = useState("");
  const [filter, setFilter] = useState({ source: "", trace: "" });
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<{ lead: Lead | null } | null>(null);
  const [highlight, setHighlight] = useState("");

  useLayoutEffect(() => {
    if (selection) setFilter({ source: "", trace: selection.trace });
  }, [selection]);

  // Wait for the dialog to close and any filtered-out evidence to be rendered.
  useLayoutEffect(() => {
    if (!highlight) return;
    const el = document.getElementById(highlight);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({
      block: el.querySelector(".corrections") ? "start" : "center",
    });
  }, [highlight, item.events]);
  useLayoutEffect(() => {
    if (lastFinding) document.getElementById("findings")?.focus();
  }, [lastFinding]);

  function toggle(id: string) {
    setSelected((ids) =>
      ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    );
  }
  function locate(id: string, saved?: Evidence) {
    // Citation jumps open the full timeline. Saves keep filters that still match.
    setFilter(({ source, trace }) => ({
      source: saved?.source === source ? source : "",
      trace: saved?.trace === trace ? trace : "",
    }));
    setHighlight(id);
  }
  function startCorrection(event: Evidence) {
    // Let the status region announce a second save against the same ID.
    setSavedEvent("");
    setCorrecting(event);
  }
  function saved(next: Case) {
    onChange(next);
    setEditor(null);
    setSelected([]);
    setLastFinding(next.findings[0].id);
    setSavedEvent("");
    setHighlight("");
  }
  const intake = adding && (
    <Intake
      kind="event"
      caseId={item.id}
      close={() => setAdding(false)}
      created={(next, id) => {
        setAdding(false);
        onChange(next);
        setSavedEvent(id + " saved");
        setLastFinding(undefined);
        locate(
          id,
          next.events.find((event) => event.id === id),
        );
      }}
    />
  );
  if (!item.events.length)
    return (
      <section className="first-event">
        <h2>Start the evidence timeline</h2>
        <p>
          Record the first event. You can cite it in a finding, then export the
          investigation.
        </p>
        {item.leads.map((lead) => (
          <p key={lead.id}>
            <strong>Question</strong> · {lead.question}
          </p>
        ))}
        <button className="primary" onClick={() => setAdding(true)}>
          <Plus />
          Add evidence
        </button>
        {intake}
      </section>
    );
  return (
    <>
      {item.origin === "local" && (
        <div className="event-tools row">
          <button onClick={() => setAdding(true)}>
            <Plus />
            Add evidence
          </button>
          <span role="status">{savedEvent}</span>
          {intake}
          {correcting && (
            <Intake
              kind="correction"
              caseId={item.id}
              event={correcting}
              close={() => setCorrecting(undefined)}
              created={(next, id) => {
                setCorrecting(undefined);
                onChange(next);
                setLastFinding(undefined);
                setSavedEvent("Correction saved for " + id);
                locate(id, correcting);
              }}
            />
          )}
        </div>
      )}
      <div className="investigation">
        <div className="mobile-tools row">
          <button onClick={() => document.getElementById("findings")?.focus()}>
            Findings ({item.findings.length})
          </button>
          <button
            className="primary mobile-add"
            onClick={() => setEditor({ lead: null })}
          >
            <Plus />
            Add finding{selected.length > 0 && " (" + selected.length + ")"}
          </button>
        </div>
        <Timeline
          all={item.events}
          filter={filter}
          setFilter={setFilter}
          selected={selected}
          onToggle={toggle}
          highlight={highlight}
          clearHighlight={() => setHighlight("")}
          onCorrect={item.origin === "local" ? startCorrection : undefined}
        />
        <aside className="notes">
          <div className="row section-title">
            <h2>Investigation</h2>
            <button
              className="primary add"
              onClick={() => setEditor({ lead: null })}
            >
              <Plus />
              Add finding{selected.length > 0 && " (" + selected.length + ")"}
            </button>
          </div>
          {!!item.leads.length && (
            <div className="questions">
              <h3 className="row">
                <CircleHelp />
                Questions to check
              </h3>
              <ul>
                {item.leads.map((l) => (
                  <li key={l.id}>
                    <button
                      onClick={() => setEditor({ lead: l })}
                      className="row"
                      aria-label={
                        "Assess " +
                        l.question +
                        " " +
                        l.status +
                        (l.corrected_event_ids.length
                          ? " · Review corrected evidence · " +
                            l.corrected_event_ids.join(", ")
                          : "")
                      }
                    >
                      <span>
                        {l.question}
                        <small
                          className={
                            l.status === "Mixed evidence" ? "mixed" : ""
                          }
                        >
                          {l.status}
                          {l.corrected_event_ids.length > 0 && (
                            <span className="citation-note">
                              Review corrected evidence ·{" "}
                              {l.corrected_event_ids.join(", ")}
                            </span>
                          )}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="row" id="findings" tabIndex={-1}>
            <h3>Findings</h3>
            <span className="count">{item.findings.length}</span>
            <span className="saved row" role="status">
              {lastFinding && (
                <span key={lastFinding} className="row">
                  <Check />
                  Finding saved
                </span>
              )}
            </span>
          </div>
          {!item.findings.length ? (
            <div className="blank">
              <SquarePen size={23} />
              <strong>No findings yet</strong>
              <p>
                Check an event to cite it. Save a finding to preview the
                Markdown handoff.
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
                {f.review && (
                  <div className="review">
                    {
                      item.leads.find((l) => l.id === f.review?.lead_id)
                        ?.question
                    }{" "}
                    <strong>{f.review.stance}</strong>
                  </div>
                )}
                <p>{f.note}</p>
                {f.next_step && (
                  <div className="step row">
                    <ArrowRight />
                    <span>
                      <strong>Next step</strong> · {f.next_step}
                    </span>
                  </div>
                )}
                <div className="row refs">
                  <span>Cites</span>
                  {f.event_ids.map((id) => (
                    <button
                      key={id}
                      onClick={() => locate(id)}
                      aria-label={
                        "Show " +
                        id +
                        (correctedIds.has(id) ? " · See correction" : "")
                      }
                    >
                      <Link2 />
                      {id}
                      {correctedIds.has(id) && (
                        <span className="citation-note">· See correction</span>
                      )}
                    </button>
                  ))}
                </div>
              </article>
            ))
          )}
        </aside>
        {editor && (
          <Editor
            lead={editor.lead}
            item={item}
            onChange={saved}
            selected={selected}
            onToggle={toggle}
            close={() => setEditor(null)}
          />
        )}
      </div>
    </>
  );
}
