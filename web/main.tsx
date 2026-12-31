import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Link,
  NavLink,
  Routes,
  Route,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import {
  Ticket as Pass,
  TicketCheck,
  Sun,
  Moon,
  X,
  MapPin,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import {
  getEvents,
  key,
  loadTickets,
  reserve,
  cancel,
  type EventInfo,
  type Ticket,
} from "./api";
import { Discover, photo, seats } from "./Discover";
import "@fontsource-variable/manrope";
import "./style.css";

function Brand() {
  return (
    <Link className="brand" to="/">
      <span>
        <Pass />
      </span>
      Campus<b>Pass</b>
    </Link>
  );
}
function Header() {
  const [dark, set] = useState(() => {
    try {
      return localStorage.getItem("campus-theme") === "dark";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("campus-theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  return (
    <header>
      <div className="wrap">
        <Brand />
        <nav>
          <NavLink to="/">Discover</NavLink>
          <NavLink to="/events">Events</NavLink>
          <NavLink to="/tickets">
            <Pass />
            My tickets
          </NavLink>
        </nav>
        <button
          className="theme"
          aria-label={dark ? "Use light theme" : "Use dark theme"}
          onClick={() => set(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </div>
    </header>
  );
}
type Action = EventInfo | Ticket;
function Dialog({
  action,
  close,
  save,
}: {
  action: Action;
  close: () => void;
  save: (ticket: Ticket, remove: boolean) => boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState("");
  const remove = "eventId" in action;
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="prompt"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <button
        className="close"
        aria-label="Close"
        disabled={busy}
        onClick={close}
      >
        <X />
      </button>
      {done ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <CheckCircle2 className="success" size={46} />
          <h2 id="prompt">{remove ? "Ticket cancelled" : "Seat reserved"}</h2>
          <p role="status">{done}</p>
          <Link className="primary" to="/tickets" onClick={close}>
            My tickets
          </Link>
        </motion.div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            try {
              let ticket: Ticket;
              if ("eventId" in action) {
                await cancel(action.id);
                ticket = action;
              } else {
                ticket = {
                  ...(await reserve(
                    action.id,
                    String(new FormData(e.currentTarget).get("email")),
                  )),
                  title: action.title,
                };
              }
              const stored = save(ticket, remove);
              setDone(
                stored
                  ? remove
                    ? "Your seat has been released."
                    : action.title + " is now in My tickets."
                  : "Browser storage unavailable. Keep this tab open.",
              );
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setBusy(false);
              void client.invalidateQueries({ queryKey: ["events"] });
            }
          }}
        >
          <h2 id="prompt">{remove ? "Cancel ticket?" : "Book a seat"}</h2>
          <p>{action.title}</p>
          {remove ? (
            <p>This releases your seat immediately.</p>
          ) : (
            <label>
              Demo email address
              <input
                autoFocus
                required
                maxLength={254}
                name="email"
                type="email"
                placeholder="student@example.org"
              />
              <small>
                Use a fictional address. This ticket stays in this browser.
              </small>
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy
              ? "Please wait…"
              : remove
                ? "Confirm cancellation"
                : "Confirm booking"}
          </button>
        </form>
      )}
    </dialog>
  );
}
function Details({
  events,
  open,
}: {
  events: EventInfo[];
  open: (a: Action) => void;
}) {
  const { id } = useParams();
  const event = events.find((e) => String(e.id) === id);
  const from = useLocation().state?.from;
  if (!event) return <Missing />;
  return (
    <>
      <Link className="back" to={from || "/events"}>
        <ArrowLeft />
        Back to events
      </Link>
      <article className="detail">
        <img src={photo(event)} alt="" />
        <div>
          <small>{event.category}</small>
          <h1>{event.title}</h1>
          <p>
            <MapPin />
            {event.venue}
          </p>
          <p>{event.description}</p>
          <p className="availability">
            <Pass />
            {seats(event)}
          </p>
          <button
            className="primary"
            disabled={!event.remaining}
            onClick={() => open(event)}
          >
            {event.remaining ? "Book seat" : "Sold out"}
          </button>
        </div>
      </article>
    </>
  );
}
function Missing() {
  return (
    <div className="empty">
      <h2>Page unavailable</h2>
      <Link to="/events">Browse events</Link>
    </div>
  );
}
function App() {
  const location = useLocation();
  const [tickets, setTickets] = useState(loadTickets);
  const [action, open] = useState<Action | null>(null);
  const { data, isError, refetch } = useQuery({
    queryKey: ["events"],
    queryFn: getEvents,
    refetchInterval: 30000,
    retry: 1,
  });
  useEffect(() => {
    const reload = (e: StorageEvent) => {
      if (e.key === key) setTickets(loadTickets());
    };
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    open(null);
    document.title =
      "Campus Pass · " +
      (location.pathname === "/"
        ? "Discover"
        : location.pathname === "/tickets"
          ? "My tickets"
          : "Events");
  }, [location.pathname]);
  function save(t: Ticket, remove: boolean) {
    const next = remove
      ? tickets.filter((x) => x.id !== t.id)
      : [...tickets, t];
    setTickets(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }
  return (
    <>
      <Header />
      <main className="wrap">
        {isError && (
          <p className="empty" role="alert">
            Could not refresh availability.{" "}
            <button onClick={() => void refetch()}>Try again</button>
          </p>
        )}
        {location.pathname === "/tickets" ? (
          <section className="listing">
            <h1>My tickets</h1>
            <p>Demo bookings saved in this browser.</p>
            {tickets.length ? (
              tickets.map((t) => (
                <article className="ticket" key={t.id}>
                  <TicketCheck />
                  <div>
                    <Link to={"/events/" + t.eventId}>{t.title}</Link>
                    <p>Pass {t.id.slice(0, 8)}</p>
                  </div>
                  <button onClick={() => open(t)}>Cancel ticket</button>
                </article>
              ))
            ) : (
              <div className="empty">
                <h3>No tickets yet</h3>
                <Link to="/events">Explore events</Link>
              </div>
            )}
          </section>
        ) : data ? (
          <Routes>
            <Route path="/" element={<Discover events={data} home />} />
            <Route path="/events" element={<Discover events={data} />} />
            <Route
              path="/events/:id"
              element={<Details events={data} open={open} />}
            />
            <Route path="*" element={<Missing />} />
          </Routes>
        ) : (
          !isError && (
            <div
              role="status"
              aria-label="Loading events"
              className="skeleton motion-safe:animate-pulse"
            />
          )
        )}
        {action && (
          <Dialog action={action} close={() => open(null)} save={save} />
        )}
      </main>
      <footer className="wrap">
        <Brand />
        <p>Independent demo · Fictional events · No university affiliation</p>
      </footer>
    </>
  );
}
const client = new QueryClient();
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <QueryClientProvider client={client}>
      <HashRouter>
        <App />
      </HashRouter>
    </QueryClientProvider>
  </MotionConfig>,
);
