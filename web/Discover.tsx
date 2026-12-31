import { useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Search,
  LayoutGrid,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { EventInfo } from "./api";
import {
  category,
  Category,
  Cover,
  ease,
  Empty,
  rise,
  Seats,
  Spark,
  Venue,
  When,
} from "./ui";

function Spotlight({ events }: { events: EventInfo[] }) {
  const [slide, set] = useState(0);
  const i = slide % events.length;
  const event = events[i];
  const single = events.length === 1;
  function advance(step: number) {
    set((i + events.length + step) % events.length);
  }
  return (
    <section
      className="spotlight"
      aria-label="Featured events"
      aria-roledescription="carousel"
    >
      <div className="spot-pass">
        <Link className="spot-main" to={"/events/" + event.id}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={event.id}
              className="spot-copy"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.22, ease }}
            >
              <Cover event={event} small />
              <div aria-live="polite">
                <span className="kicker">
                  <Spark />
                  Featured event
                </span>
                <h2>
                  {event.title} <ArrowUpRight />
                </h2>
                <Venue event={event} />
              </div>
            </motion.div>
          </AnimatePresence>
        </Link>
        {!single ? (
          <div className="stub">
            <button
              aria-label="Previous featured event"
              onClick={() => advance(-1)}
            >
              <ChevronLeft />
            </button>
            <button aria-label="Next featured event" onClick={() => advance(1)}>
              <ChevronRight />
            </button>
          </div>
        ) : (
          <Link
            className="stub"
            to={"/events/" + event.id}
            aria-label="Open featured event"
          >
            <ArrowUpRight />
          </Link>
        )}
      </div>
    </section>
  );
}
function Hero({ events }: { events: EventInfo[] }) {
  const navigate = useNavigate();
  return (
    <section className="hero">
      <img
        className="panorama"
        src="/art/campus.webp"
        srcSet="/art/quad.webp 1120w, /art/campus.webp 2060w"
        sizes="(max-width:660px) 1060px, 100vw"
        fetchPriority="high"
        alt=""
      />
      <div className="container stage">
        <div className="intro">
          <motion.div {...rise} className="location">
            <MapPin />
            Bhubaneswar, India
          </motion.div>
          <h1>
            <motion.span {...rise}>Your campus.</motion.span>
            <motion.em
              {...rise}
              transition={{ ...rise.transition, delay: 0.06 }}
            >
              Every experience.
            </motion.em>
          </h1>
          <motion.form
            {...rise}
            className="search"
            role="search"
            onSubmit={(ev) => {
              ev.preventDefault();
              const q = String(new FormData(ev.currentTarget).get("q")).trim();
              navigate("/events" + (q ? "?q=" + encodeURIComponent(q) : ""));
            }}
          >
            <Search />
            <input
              type="search"
              name="q"
              aria-label="Search events"
              placeholder="Search events or venues"
            />
            <button aria-label="Search events" className="round">
              <ArrowRight />
            </button>
          </motion.form>
        </div>
        {events.length > 0 && <Spotlight events={events} />}
      </div>
    </section>
  );
}
export function Cards({
  events,
  shared = true,
}: {
  events: EventInfo[];
  shared?: boolean;
}) {
  const location = useLocation();
  const Heading = location.pathname === "/events" ? "h2" : "h3";
  const reduced = useReducedMotion();
  return (
    <div className="event-grid">
      <AnimatePresence mode="popLayout">
        {events.map((e, i) => (
          <motion.article
            key={e.id}
            layout="position"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{
              duration: 0.26,
              ease,
              delay: reduced ? 0 : Math.min(i, 3) * 0.04,
            }}
          >
            <Link
              to={"/events/" + e.id}
              className="event-card"
              state={{ from: location.pathname + location.search }}
            >
              <div className="art">
                <Cover event={e} small shared={shared} />
                <Category name={e.category} />
              </div>
              <div className="card-info">
                <Heading className="event-heading">
                  {e.title}
                  <ArrowUpRight />
                </Heading>
                <When event={e} />
                {e.organizerName && <p>{e.organizerName}</p>}
                <div className="card-base">
                  <Venue event={e} />
                  <Seats event={e} />
                </div>
              </div>
            </Link>
          </motion.article>
        ))}
      </AnimatePresence>
    </div>
  );
}
export function Discover({
  events,
  home = false,
}: {
  events: EventInfo[];
  home?: boolean;
}) {
  const [params, update] = useSearchParams();
  const q = params.get("q") || "",
    active = params.get("category") || "",
    available = params.has("available");
  function change(k: string, v: string) {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    update(next, { replace: true });
  }
  const availability = (
    <button
      className="availability"
      role="switch"
      aria-checked={available}
      onClick={() => change("available", available ? "" : "1")}
    >
      <span />
      Seats available
    </button>
  );
  const results = events.filter(
    (e) =>
      (!active || e.category === active) &&
      (!available || (e.bookable && e.remaining > 0)) &&
      [e.title, e.venue, e.description, e.category, e.organizerName]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      {home && <Hero events={events} />}
      <section className={"container browse " + (!home ? "catalogue" : "")}>
        <div className="section-line">
          {home ? (
            <>
              <h2>Explore events</h2>
              {availability}
              <Link to="/events" className="text-link">
                View all <ArrowRight />
              </Link>
            </>
          ) : (
            <>
              <h1>All events</h1>
              {availability}
              <label className="search">
                <Search />
                <input
                  type="search"
                  aria-label="Search events"
                  value={q}
                  placeholder="Search events or venues"
                  onChange={(e) => change("q", e.target.value)}
                />
              </label>
            </>
          )}
        </div>
        <div className="filters" role="group" aria-label="Event filters">
          {["", ...new Set(events.map((e) => e.category))].map((c) => {
            const Icon = c ? category(c).icon : LayoutGrid;
            return (
              <button
                aria-pressed={active === c}
                key={c}
                onClick={() => change("category", c)}
              >
                <Icon />
                <span>
                  {c || (
                    <>
                      All<span className="wide-label"> events</span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
          {availability}
        </div>
        <span className="sr-only" aria-live="polite">
          {results.length} matching events
        </span>
        {results.length ? (
          <Cards events={results} />
        ) : (
          <Empty
            title={
              events.length
                ? "No events match these filters"
                : "No events announced yet"
            }
          >
            {events.length ? (
              <button className="btn" onClick={() => update({})}>
                Clear filters
              </button>
            ) : (
              <p>Check back for the next campus event.</p>
            )}
          </Empty>
        )}
        {home && (
          <Link to="/events" className="text-link end-link">
            View all events <ArrowRight />
          </Link>
        )}
      </section>
    </>
  );
}
