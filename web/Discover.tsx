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
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Ticket,
  LayoutGrid,
  Music2,
  Cpu,
  Clapperboard,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import { motion } from "framer-motion";
import type { EventInfo } from "./api";

const images: Record<string, string> = {
  "Live music": "1506157786151-b8491531f063",
  Workshop: "1518770660439-4636190af475",
  Film: "1489599849927-2ee91cede3ba",
};
export function photo(e: EventInfo, hero = false) {
  const id =
    hero && e.category === "Live music"
      ? "1470229722913-7c0e2dbbafd3"
      : images[e.category];
  return id ? "/images/" + id + ".webp" : undefined;
}
function Hero({ events }: { events: EventInfo[] }) {
  const [slide, set] = useState(0);
  const i = slide % events.length;
  const event = events[i];
  const navigate = useNavigate();
  return (
    <section className="hero" aria-label="Featured events">
      <motion.img
        key={event.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45 }}
        src={photo(event, true)}
        alt=""
      />
      <div className="copy">
        <div className="eyebrow">
          <span />
          Bhubaneswar · Campus demo
        </div>
        <motion.h1
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.42 }}
        >
          Your Campus.
          <br />
          <em>Every Experience.</em>
        </motion.h1>
        <form
          role="search"
          onSubmit={(ev) => {
            ev.preventDefault();
            const q = String(new FormData(ev.currentTarget).get("q")).trim();
            navigate("/events" + (q ? "?q=" + encodeURIComponent(q) : ""));
          }}
        >
          <label>
            <Search />
            <input
              name="q"
              aria-label="Search events"
              placeholder="Search events, venues..."
            />
          </label>
          <button className="primary">
            Explore events <ArrowRight />
          </button>
        </form>
      </div>
      <div className="heroBottom">
        {events.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              aria-label="Previous featured event"
              onClick={() => set((i + events.length - 1) % events.length)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next featured event"
              onClick={() => set((i + 1) % events.length)}
            >
              <ChevronRight />
            </button>
            <div className="dots">
              {events.map((e, j) => (
                <i key={e.id} className={j === i ? "current" : ""} />
              ))}
            </div>
          </div>
        )}
        <Link className="feature" to={"/events/" + event.id} aria-live="polite">
          <div>
            <small>Featured event</small>
            <strong>{event.title}</strong>
            <span>
              <MapPin size={15} />
              {event.venue}
            </span>
          </div>
          <ArrowUpRight />
        </Link>
      </div>
    </section>
  );
}
function Card({ event: e }: { event: EventInfo }) {
  const location = useLocation();
  return (
    <Link
      state={{ from: location.pathname + location.search }}
      to={"/events/" + e.id}
      className="card"
    >
      <div className="picture">
        <img src={photo(e)} alt="" />
        <span>{e.category}</span>
      </div>
      <div className="body">
        <h3>
          {e.title}
          <ArrowUpRight />
        </h3>
        <p>
          <MapPin />
          {e.venue}
        </p>
        <p className="availability">
          <Ticket />
          {seats(e)}
        </p>
      </div>
    </Link>
  );
}
export function seats(e: EventInfo) {
  if (!e.bookable) return "Registration closed";
  return e.remaining
    ? e.remaining + " seat" + (e.remaining === 1 ? "" : "s") + " left"
    : "Sold out";
}
const icons: Record<string, typeof Layers> = {
  "Live music": Music2,
  Workshop: Cpu,
  Film: Clapperboard,
};
export function Discover({
  events,
  home = false,
}: {
  events: EventInfo[];
  home?: boolean;
}) {
  const [params, update] = useSearchParams();
  const q = params.get("q") || "";
  const category = params.get("category") || "";
  const available = params.has("available");
  function change(k: string, v: string) {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    update(next, { replace: true });
  }
  const results = events.filter(
    (e) =>
      (!category || e.category === category) &&
      (!available || (e.bookable && e.remaining > 0)) &&
      [e.title, e.category, e.venue, e.description]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      {home && events.length > 0 && <Hero events={events} />}
      <section className="listing">
        <div className="heading">
          {home ? <h2>Explore events</h2> : <h1>All events</h1>}
          {home ? (
            <Link to="/events">
              View all events <ArrowRight />
            </Link>
          ) : (
            <span>{results.length} results</span>
          )}
        </div>
        {!home && (
          <label className="search">
            <Search />
            <input
              type="search"
              value={q}
              aria-label="Search events"
              placeholder="Search titles, venues or keywords"
              onChange={(ev) => change("q", ev.target.value)}
            />
          </label>
        )}
        <div className="filters">
          {["", ...new Set(events.map((e) => e.category))].map((c) => {
            const Icon = c ? icons[c] || Layers : LayoutGrid;
            return (
              <button
                key={c}
                aria-pressed={category === c}
                onClick={() => change("category", c)}
              >
                <Icon />
                {c || "All events"}
              </button>
            );
          })}
          <button
            className="available"
            aria-pressed={available}
            onClick={() => change("available", available ? "" : "1")}
          >
            <SlidersHorizontal />
            Seats available
          </button>
        </div>
        {results.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((e) => (
              <Card key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <h3>No events found</h3>
            <button onClick={() => update({})}>Clear filters</button>
          </div>
        )}
      </section>
    </>
  );
}
