import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  endpoint,
  useResource,
  useTraceMatches,
  type Ticket,
  type Case,
} from "./data";
import { Handoff } from "./Handoff";
import { Intake } from "./Intake";
import { Investigation } from "./Investigation";
import "./style.css";

const themeKey = "case-ledger.theme";
function preferredTheme() {
  try {
    return localStorage.getItem(themeKey) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
document.documentElement.dataset.theme = preferredTheme();

// Keep the original lettering on a fixed grid across local font choices.
const wordmark = [
  " ####  ###   #### #####    ##    ##### ####   #### ##### ####",
  "##    ## ## ##    ##       ##    ##    ## ## ##    ##    ## ##",
  "##    ## ## ##    ##       ##    ##    ## ## ##    ##    ## ##",
  "##    #####  ###  ####     ##    ####  ## ## ## ## ####  ####",
  "##    ## ##    ## ##       ##    ##    ## ## ##  # ##    ###",
  "##    ## ##    ## ##       ##    ##    ## ## ##  # ##    ## ##",
  " #### ## ## ####  #####    ##### ##### ####   #### ##### ## ##",
];

function ThemeButton() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const next = theme === "dark" ? "light" : "dark";
  const label = "Switch to " + next + " mode";
  function toggle() {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      /* A session-only theme still works when storage is disabled. */
    }
  }
  return (
    <button
      className="icon theme"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      [{next}]
    </button>
  );
}

function Status({
  failed,
  retry,
  subject = "inbox",
}: {
  failed?: boolean;
  retry: () => void;
  subject?: string;
}) {
  return failed ? (
    <div role="alert" className="notice">
      Couldn’t load the {subject}. <button onClick={retry}>Try again</button>
    </div>
  ) : (
    <div role="status" className="notice">
      Loading the {subject}…
    </div>
  );
}

function Priority({ value }: { value: Ticket["priority"] }) {
  return <span className={"priority " + value}>{value}</span>;
}

function Queue({
  tickets,
  active,
  lookup,
  search,
  setSearch,
  select,
  created,
}: {
  tickets: Ticket[];
  active?: string;
  lookup: ReturnType<typeof useTraceMatches>;
  search: string;
  setSearch: (query: string) => void;
  select: (id: string, trace: string) => void;
  created: (item: Case) => void;
}) {
  const [creating, setCreating] = useState(false);
  const searchField = useRef<HTMLInputElement>(null);
  const query = search.trim();
  const { counts, pending, failed, retry } = lookup;
  const matches = Object.keys(counts).length;
  const missing =
    matches > tickets.filter((ticket) => counts[ticket.id]).length;
  const visible = tickets.filter(
    (t) =>
      counts[t.id] ||
      [t.account, t.title, t.id, t.priority]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <nav aria-label="Case inbox">
      <div className="queue-title row">
        <h2>Inbox</h2>
        <span className="count">{visible.length}</span>
        <button className="new-case" onClick={() => setCreating(true)}>
          <span aria-hidden="true">[+]</span>
          New case
        </button>
      </div>
      <label className="search row">
        <span aria-hidden="true">&gt;</span>
        <input
          ref={searchField}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search cases or exact trace ID"
          placeholder="Case or exact trace ID"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <div role="status" className="lookup-status">
        {pending
          ? "Checking trace ID…"
          : matches > 1
            ? "This trace ID appears in " +
              matches +
              " cases. Review each separately."
            : matches === 1
              ? "Exact trace match in one case"
              : query && !visible.length && !failed
                ? "No matching cases"
                : null}
      </div>
      {missing && (
        <p className="lookup-status">
          Reload the inbox to see new cases saved in another tab.
        </p>
      )}
      {failed && (
        <div className="lookup-error">
          <p role="alert">Trace lookup failed. Case search still works.</p>
          <button
            onClick={() => {
              searchField.current?.focus();
              retry();
            }}
          >
            Retry lookup
          </button>
        </div>
      )}
      {!visible.length && !pending && !failed && !matches && (
        <div className="empty">
          {!query && (
            <>
              <strong>Your inbox is empty</strong>
              <p>Choose New case to start an investigation.</p>
            </>
          )}
          {query && <p>Trace IDs must match exactly, including case.</p>}
          {search && (
            <button
              onClick={() => {
                setSearch("");
                searchField.current?.focus();
              }}
            >
              Clear search
            </button>
          )}
        </div>
      )}
      {creating && (
        <Intake
          kind="case"
          close={() => setCreating(false)}
          created={(item) => {
            setCreating(false);
            setSearch("");
            created(item);
          }}
        />
      )}
      {(["local", "demo"] as const).map((origin) => {
        const group = visible.filter((t) => t.origin === origin);
        if (!group.length) return null;
        return (
          <section key={origin}>
            <h3 className="queue-group">
              {origin === "local" ? "Local cases" : "Demo cases"}
            </h3>
            {group.map((t) => (
              <a
                key={t.id}
                href={"#" + t.id}
                onClick={(event) => {
                  if (
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.shiftKey &&
                    !event.altKey
                  )
                    select(t.id, counts[t.id] ? query : "");
                }}
                aria-current={active === t.id ? "page" : undefined}
                className="ticket"
              >
                <span className="row">
                  <code>{t.id}</code>
                  {active === t.id && <span aria-hidden="true">&gt;</span>}
                  <Priority value={t.priority} />
                </span>
                <strong>{t.title}</strong>
                <span>{t.account}</span>
                {!!counts[t.id] && (
                  <span className="trace-match">
                    Trace <code>{query}</code> · {counts[t.id]}{" "}
                    {counts[t.id] === 1 ? "event" : "events"}
                  </span>
                )}
              </a>
            ))}
          </section>
        );
      })}
    </nav>
  );
}

type Selection = { id: string; trace: string };
function CaseView({
  id,
  compact,
  selection,
  refreshTrace,
}: {
  id: string;
  compact: boolean;
  selection?: Selection;
  refreshTrace: () => void;
}) {
  const {
    data: item,
    failed,
    retry,
    replace,
  } = useResource<Case>(endpoint(id));
  const [preview, setPreview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    document.title = id + " • Case Ledger";
    // A slow response must not move focus out of search or a toolbar action.
    const focus = document.activeElement;
    const navigating =
      focus === document.body ||
      (selection && focus?.matches(".ticket[aria-current], .new-case"));
    if ((location.hash || selection) && item && navigating)
      heading.current?.focus({ preventScroll: true });
    return () => {
      document.title = "Case Ledger • Inbox";
    };
  }, [id, !!item, selection]);
  return (
    <main>
      <div className="toolbar row">
        <a href="#" className="back row" aria-label="Inbox">
          <span aria-hidden="true">&lt;-</span>
          <span>Inbox</span>
        </a>
        <span className="crumb row">Case</span>
        <code>{id}</code>
        {item && !compact && (
          <span className="origin">
            {item.origin === "demo" ? "Demo case" : "Local case"}
          </span>
        )}
        <button
          className="export"
          disabled={!item?.findings.length}
          aria-haspopup="dialog"
          onClick={() => setPreview(true)}
          title={
            item?.findings.length
              ? "Inspect the Markdown handoff"
              : "Save a finding to preview the handoff"
          }
        >
          Preview handoff
        </button>
        {compact && <ThemeButton />}
      </div>
      {preview && <Handoff id={id} close={() => setPreview(false)} />}
      {!item ? (
        <Status failed={failed} retry={retry} subject="case" />
      ) : (
        <>
          <header className="overview">
            <div className="row meta">
              <Priority value={item.priority} />
              {compact && (
                <span>
                  {item.origin === "demo" ? "Demo case" : "Local case"}
                </span>
              )}
              {item.account && (
                <span className="row service">{item.account}</span>
              )}
            </div>
            <h1 ref={heading} tabIndex={-1}>
              {item.title}
            </h1>
            <p>{item.summary}</p>
          </header>
          <Investigation
            item={item}
            selection={selection}
            onChange={(next) => {
              replace(next);
              if (item.events.length !== next.events.length) refreshTrace();
            }}
          />
        </>
      )}
    </main>
  );
}

function App() {
  const { data, failed, retry, replace } = useResource<Ticket[]>("/api/cases");
  const [hash, setHash] = useState(location.hash.slice(1));
  const [search, setSearch] = useState("");
  const lookup = useTraceMatches(search.trim());
  const [selection, setSelection] = useState<Selection>();
  const [compact, setCompact] = useState(
    () => matchMedia("(max-width: 760px)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(max-width: 760px)");
    function resize() {
      setCompact(query.matches);
    }
    function navigate() {
      const id = location.hash.slice(1);
      setHash(id);
      setSelection((current) => (current?.id === id ? current : undefined));
      window.scrollTo(0, 0);
    }
    query.addEventListener("change", resize);
    window.addEventListener("hashchange", navigate);
    return () => {
      query.removeEventListener("change", resize);
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  const active = /^CL-\d{4,}$/.test(hash)
    ? hash
    : !compact
      ? data?.[0]?.id
      : undefined;
  const compactCase = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    // The narrow layout unmounts the queue while a case is open. Restore
    // its link only on return, never on initial load or a late search result.
    const previous = compactCase.current;
    compactCase.current = compact ? active : undefined;
    if (
      compact &&
      previous &&
      !active &&
      document.activeElement === document.body
    ) {
      document
        .querySelector<HTMLAnchorElement>(`.ticket[href="#${previous}"]`)
        ?.focus();
    }
  }, [active, compact]);
  return (
    <div className="shell">
      {(!compact || !active) && (
        <aside className="sidebar">
          <div className="brand row">
            <span className="wordmark" role="img" aria-label="Case Ledger">
              {wordmark.map((row, i) => (
                <span key={i}>
                  {row
                    .split(/(#+)/)
                    .map((run, j) =>
                      run.startsWith("#") ? <b key={j}>{run}</b> : run,
                    )}
                </span>
              ))}
            </span>
            <ThemeButton />
          </div>
          {data ? (
            <Queue
              lookup={lookup}
              tickets={data}
              active={active}
              search={search}
              setSearch={setSearch}
              select={(id, trace) => {
                setSelection({ id, trace });
                window.scrollTo(0, 0);
              }}
              created={(item) => {
                replace([item, ...data.filter((t) => t.id !== item.id)]);
                setSelection({ id: item.id, trace: "" });
                location.hash = item.id;
                setHash(item.id);
              }}
            />
          ) : (
            <Status failed={failed} retry={retry} />
          )}
          <div className="dataset row">Local SQLite · Single user</div>
        </aside>
      )}
      {active && (
        <CaseView
          refreshTrace={lookup.retry}
          key={active}
          id={active}
          compact={compact}
          selection={selection?.id === active ? selection : undefined}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
