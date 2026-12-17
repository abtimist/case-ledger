import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ChevronRight,
  Database,
  Download,
  Inbox,
  Plus,
  LoaderCircle,
  Sun,
  Moon,
  Search,
  TriangleAlert,
} from "lucide-react";
import {
  download,
  endpoint,
  useResource,
  type Ticket,
  type Case,
} from "./data";
import { Intake } from "./Intake";
import { Investigation } from "./Investigation";
import "@fontsource-variable/inter";
import "./style.css";

const themeKey = "case-ledger.theme";
function preferredTheme() {
  try {
    return localStorage.getItem(themeKey) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}
document.documentElement.dataset.theme = preferredTheme();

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
      {theme === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}

function Status({ failed, retry }: { failed?: boolean; retry: () => void }) {
  return failed ? (
    <div role="alert" className="notice">
      <TriangleAlert />
      Couldn’t load cases. <button onClick={retry}>Try again</button>
    </div>
  ) : (
    <div role="status" className="notice">
      <LoaderCircle className="spin" /> Loading…
    </div>
  );
}

function Priority({ value }: { value: Ticket["priority"] }) {
  return (
    <span className={"priority " + value}>
      <i />
      <i />
      <i />
      {value}
    </span>
  );
}

function Queue({
  tickets,
  active,
  created,
}: {
  tickets: Ticket[];
  active?: string;
  created: (item: Case) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const visible = tickets.filter((t) =>
    [t.account, t.title, t.id, t.priority]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <nav aria-label="Case inbox">
      <div className="queue-title row">
        <Inbox size={18} />
        <h2>Inbox</h2>
        <span className="count">{visible.length}</span>
        <button className="new-case" onClick={() => setCreating(true)}>
          <Plus />
          New case
        </button>
      </div>
      <label className="search row">
        <Search size={16} />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search cases"
          placeholder="Search cases…"
        />
      </label>
      {!visible.length && (
        <div className="empty">
          {tickets.length ? "No matching cases" : "Your inbox is empty"}
          {search && (
            <button onClick={() => setSearch("")}>Clear search</button>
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
                aria-current={active === t.id ? "page" : undefined}
                className="ticket"
              >
                <span className="row">
                  <code>{t.id}</code>
                  <Priority value={t.priority} />
                </span>
                <strong>{t.title}</strong>
                <span>{t.account}</span>
              </a>
            ))}
          </section>
        );
      })}
    </nav>
  );
}

function CaseView({ id, compact }: { id: string; compact: boolean }) {
  const {
    data: item,
    failed,
    retry,
    replace,
  } = useResource<Case>(endpoint(id));
  const [exportError, setExportError] = useState(false);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = id + " • Case Ledger";
    if (location.hash && item) heading.current?.focus({ preventScroll: true });
    return () => {
      document.title = "Case Ledger • Inbox";
    };
  }, [id, !!item]);
  async function saveFile() {
    setBusy(true);
    setExportError(false);
    try {
      await download(id);
    } catch {
      setExportError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <div className="toolbar row">
        <a href="#" className="back row">
          <ArrowLeft size={16} />
          Inbox
        </a>
        <span className="crumb row">
          Workspace <ChevronRight /> Inbox
        </span>
        <ChevronRight className="separator" />
        <code>{id}</code>
        <button
          className="export"
          disabled={!item?.findings.length || busy}
          onClick={saveFile}
          title={
            item?.findings.length
              ? "Download Markdown"
              : "Record a finding to enable export"
          }
        >
          <Download />
          Export handoff
        </button>
        {compact && <ThemeButton />}
      </div>
      {exportError && (
        <div role="alert">Handoff download failed. Try exporting again.</div>
      )}
      {!item ? (
        <Status failed={failed} retry={retry} />
      ) : (
        <>
          <header className="overview">
            <div className="row meta">
              <Priority value={item.priority} />
              <span>{item.origin === "demo" ? "Demo case" : "Local case"}</span>
              {item.account && <span>{item.account}</span>}
            </div>
            <h1 ref={heading} tabIndex={-1}>
              {item.title}
            </h1>
            <p>{item.summary}</p>
          </header>
          <Investigation item={item} onChange={replace} />
        </>
      )}
    </main>
  );
}

function App() {
  const { data, failed, retry, replace } = useResource<Ticket[]>("/api/cases");
  const [hash, setHash] = useState(location.hash.slice(1));
  const [compact, setCompact] = useState(
    () => matchMedia("(max-width: 760px)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(max-width: 760px)");
    function resize() {
      setCompact(query.matches);
    }
    function navigate() {
      setHash(location.hash.slice(1));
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
  return (
    <div className="shell">
      {(!compact || !active) && (
        <aside className="sidebar">
          <div className="brand row">
            <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
              <path
                d="M2 7L14 1L26 7L14 13Z M2 11L14 17L26 11V15L14 21L2 15Z M2 19L14 25L26 19V22L14 28L2 22Z"
                fill="currentColor"
              />
            </svg>
            Case Ledger
            <ThemeButton />
          </div>
          {data ? (
            <Queue
              tickets={data}
              active={active}
              created={(item) => {
                replace([item, ...data.filter((t) => t.id !== item.id)]);
                location.hash = item.id;
                setHash(item.id);
              }}
            />
          ) : (
            <Status failed={failed} retry={retry} />
          )}
          <div className="dataset row">
            <Database />
            Local SQLite · Single user
          </div>
        </aside>
      )}
      {active && <CaseView key={active} id={active} compact={compact} />}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
