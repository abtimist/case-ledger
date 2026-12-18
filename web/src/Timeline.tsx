import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  CornerUpLeft,
  CreditCard,
  Globe,
  Group,
  Link2,
  ListFilter,
  MessageSquareText,
  FileText,
  NotebookPen,
  Server,
  Workflow,
  X,
} from "lucide-react";
import type { Evidence } from "./data";

const icons = {
  API: Server,
  Log: FileText,
  Note: NotebookPen,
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

export function CheckEvent({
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
        aria-description={
          event.corrections[0] &&
          "Latest correction: " + event.corrections[0].note
        }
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

type Filter = { source: string; trace: string };

function Corrections({ event }: { event: Evidence }) {
  const [latest, ...previous] = event.corrections;
  if (!latest) return null;
  function entry(note: typeof latest) {
    return (
      <div key={note.id}>
        <time dateTime={note.recorded_at}>
          {note.recorded_at.slice(0, 19).replace("T", " ")} UTC
        </time>
        <p>{note.note}</p>
      </div>
    );
  }
  return (
    <>
      <div className="corrections">
        <strong>Latest correction</strong>
        {entry(latest)}
        {previous.length > 0 && (
          <details>
            <summary>Earlier corrections ({previous.length})</summary>
            {previous.map(entry)}
          </details>
        )}
      </div>
      <span className="original-label">Original entry</span>
      <time dateTime={event.occurred_at}>
        {event.occurred_at.slice(11, 19)} UTC
      </time>
    </>
  );
}

export function Timeline({
  all,
  filter,
  setFilter,
  selected,
  onToggle,
  highlight,
  clearHighlight,
  citationId,
  backToFinding,
  onCorrect,
}: {
  all: Evidence[];
  filter: Filter;
  setFilter: (filter: Filter) => void;
  selected: string[];
  onToggle: (id: string) => void;
  highlight: string;
  clearHighlight: () => void;
  citationId?: string;
  backToFinding: () => void;
  onCorrect?: (event: Evidence) => void;
}) {
  const [grouped, setGrouped] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { trace, source } = filter;
  const traces = new Map<string, Evidence[]>();
  for (const event of all) {
    if (!traces.has(event.trace)) traces.set(event.trace, []);
    traces.get(event.trace)!.push(event);
  }
  const related = trace ? (traces.get(trace) ?? []) : all;
  const events = related.filter((e) => !source || source === e.source);
  const groups = new Map<string, Evidence[]>();
  for (const event of events) {
    const day = date.format(new Date(event.occurred_at)) + " · UTC";
    const label = grouped ? event.source + " · " + day : day;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(event);
  }

  function follow(trace: string) {
    setFilter({ source: "", trace });
    // The heading persists across filters. A deferred focus could steal the next keystroke.
    heading.current?.focus();
  }
  return (
    <section className="timeline">
      <div className="row section-title">
        <h2 ref={heading} id="evidence-title" tabIndex={-1}>
          Evidence
        </h2>
        <span className="count">{events.length}</span>
        <label className="filter row">
          <ListFilter size={15} />
          {source || "All sources"}
          <ChevronDown size={14} />
          <select
            aria-label="Filter by source"
            value={source}
            onChange={(e) => setFilter({ ...filter, source: e.target.value })}
          >
            <option value="">All sources</option>
            {[...new Set(related.map((e) => e.source))].sort().map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button
          aria-label="Group by source"
          title="Group by source"
          className="group"
          aria-pressed={grouped}
          onClick={() => setGrouped(!grouped)}
        >
          {grouped ? <Check /> : <Group />}
          <span>Group by source</span>
        </button>
      </div>
      {trace && (
        <div className="row related">
          <span className="trace-label row">
            <Link2 size={15} />
            <code>{trace}</code>
          </span>
          <span>
            {related.length === 1 ? "1 event" : related.length + " linked"}
          </span>
          <button aria-label="Clear trace filter" onClick={() => follow("")}>
            <X />
            Clear
          </button>
        </div>
      )}
      {!events.length && <p className="empty">No evidence found.</p>}
      {[...groups].map(([label, rows]) => (
        <div className="day" key={label}>
          <div className="date row">
            <span>{label}</span>
            <span>Cite</span>
          </div>
          <ol aria-label={label}>
            {rows.map((e) => {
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
                  onBlur={clearHighlight}
                  onKeyDown={(key) => {
                    if (e.id === citationId && key.key === "Escape")
                      backToFinding();
                  }}
                >
                  <div className="event-meta">
                    {!e.corrections.length && (
                      <time dateTime={e.occurred_at}>
                        {e.occurred_at.slice(11, 19)}
                      </time>
                    )}
                    <code>{e.id}</code>
                  </div>
                  <span className="node">
                    <Icon size={16} />
                  </span>
                  <b className="source">{e.source}</b>
                  <div className="event-body">
                    {e.id === citationId && (
                      <button
                        className="back-finding"
                        aria-keyshortcuts="Escape"
                        onClick={backToFinding}
                      >
                        <CornerUpLeft />
                        Back to finding
                      </button>
                    )}
                    <Corrections event={e} />
                    <h3>{e.title}</h3>
                    <p>{e.detail}</p>
                    {e.trace &&
                      (traces.get(e.trace)!.length > 1 ? (
                        <button
                          className="trace row"
                          aria-pressed={trace === e.trace}
                          aria-label={"Follow " + e.trace + " from " + e.id}
                          onClick={() => follow(trace ? "" : e.trace)}
                        >
                          <Link2 size={13} />
                          {e.trace}
                        </button>
                      ) : (
                        <code className="trace row">
                          <Link2 size={13} />
                          {e.trace}
                        </code>
                      ))}
                    {onCorrect && (
                      <button
                        className="correct-action"
                        aria-label={"Add correction to " + e.id}
                        onClick={() => onCorrect(e)}
                      >
                        Add correction
                      </button>
                    )}
                  </div>
                  <CheckEvent
                    event={e}
                    selected={selected}
                    onToggle={onToggle}
                  />
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </section>
  );
}
