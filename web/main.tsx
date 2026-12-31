import { Account, Student } from "./Account";
import { Navigate, useNavigate } from "react-router-dom";
import { client, me, mine, type Profile } from "./api";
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
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import {
  Ticket as Pass,
  Sun,
  Moon,
  X,
  MapPin,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { getEvents, reserve, cancel, type EventInfo, type Ticket } from "./api";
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
function Header({ user }: { user?: Profile | null }) {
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
          <NavLink to={user ? "/profile" : "/login"}>
            {user ? "Profile" : "Sign in"}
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
function Dialog({ action, close }: { action: Action; close: () => void }) {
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
              if ("eventId" in action) await cancel(action.id);
              else await reserve(action.id);
              void client.invalidateQueries({ queryKey: ["tickets"] });
              setDone(
                remove
                  ? "Your seat has been released."
                  : action.title + " is now in My tickets.",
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
            <p>This ticket will be linked to your signed-in student account.</p>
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
          {event.organizerName && <p>{event.organizerName}</p>}
          {event.startsAt && <p>{new Date(event.startsAt).toLocaleString()}</p>}
          <p className="availability">
            <Pass />
            {seats(event)}
          </p>
          <button
            className="primary"
            disabled={!event.remaining || !event.bookable}
            onClick={() => open(event)}
          >
            {!event.bookable
              ? "Registration closed"
              : event.remaining
                ? "Book seat"
                : "Sold out"}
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
  const location = useLocation(),
    navigate = useNavigate();
  const [action, open] = useState<Action | null>(null);
  const { data, isError, refetch } = useQuery({
    queryKey: ["events"],
    queryFn: getEvents,
    refetchInterval: 30000,
  });
  const session = useQuery({
    queryKey: ["me"],
    queryFn: me,
    refetchInterval: 60000,
  });
  const user = session.data;
  const tickets = useQuery({
    queryKey: ["tickets", user?.id],
    queryFn: mine,
    enabled: !!user,
    refetchInterval: 30000,
  });
  const login = "/login?next=" + encodeURIComponent(location.pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
    open(null);
    document.title =
      "Campus Pass · " + (location.pathname.split("/")[1] || "Discover");
  }, [location.pathname, user?.id]);
  const loading = (
    <div
      className="skeleton motion-safe:animate-pulse"
      role="status"
      aria-label="Loading"
    />
  );
  const failure = (
    <p role="alert">
      Connection failed.{" "}
      <button onClick={() => void client.invalidateQueries()}>Try again</button>
    </p>
  );
  const guard = (view: React.ReactNode) =>
    session.isError ? (
      failure
    ) : session.isPending ? (
      loading
    ) : user ? (
      view
    ) : (
      <Navigate replace to={login} />
    );
  return (
    <>
      <Header user={user} />
      <main className="wrap">
        {isError && (
          <p role="alert">
            Could not load events.{" "}
            <button onClick={() => void refetch()}>Retry</button>
          </p>
        )}
        <Routes>
          <Route
            path="/"
            element={
              data ? <Discover events={data} home /> : !isError && loading
            }
          />
          <Route
            path="/events"
            element={data ? <Discover events={data} /> : !isError && loading}
          />
          <Route
            path="/events/:id"
            element={
              data ? (
                <Details
                  events={data}
                  open={(e) => (user ? open(e) : navigate(login))}
                />
              ) : (
                !isError && loading
              )
            }
          />
          {["login", "register", "verify", "forgot", "reset"].map((path) => (
            <Route
              key={path}
              path={"/" + path}
              element={<Account key={location.pathname + location.search} />}
            />
          ))}
          <Route
            path="/settings"
            element={guard(<Account user={user || undefined} />)}
          />
          {["profile", "tickets"].map((path) => (
            <Route
              key={path}
              path={"/" + path}
              element={guard(
                tickets.isError ? (
                  failure
                ) : user && tickets.data ? (
                  <Student
                    user={user}
                    tickets={tickets.data}
                    profile={path === "profile"}
                    open={open}
                  />
                ) : (
                  loading
                ),
              )}
            />
          ))}
          <Route path="*" element={<Missing />} />
        </Routes>
        {action && user && <Dialog action={action} close={() => open(null)} />}
      </main>
      <footer className="wrap">
        <Brand />
        <p>Independent demo · Fictional events · No university affiliation</p>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <QueryClientProvider client={client}>
      <HashRouter>
        <App />
      </HashRouter>
    </QueryClientProvider>
  </MotionConfig>,
);

import "./account.css";
