import { useId, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ChevronDown,
  ArrowUpRight,
  LogOut,
  ShieldCheck,
  Settings2,
  TicketCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  request,
  client,
  type Ticket,
  type Profile,
  type EventInfo,
} from "./api";
import {
  Category,
  Cover,
  dateLabel,
  Empty,
  initials,
  Spark,
  Venue,
  When,
  ease,
  rise,
} from "./ui";

function status(t: Ticket, event?: EventInfo) {
  if (t.cancelledAt || event?.status === "CANCELLED") return "Cancelled";
  return t.startsAt && Date.parse(event?.endsAt || t.startsAt) < Date.now()
    ? "Past"
    : "Reserved";
}
function Identity({ user }: { user: Profile }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  async function logout() {
    try {
      await request("/auth/logout", "POST");
      client.clear();
      navigate("/", { replace: true });
    } catch {
      setError("Unable to sign out. Please retry.");
    }
  }
  return (
    <section className="profile">
      <div className="section-line">
        <h1>My profile</h1>
        <button className="text-link" onClick={logout}>
          Sign out <LogOut />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="bio">
        <div className="identity">
          <svg
            className="engraving"
            viewBox="0 0 400 300"
            fill="none"
            aria-hidden="true"
          >
            {Array.from({ length: 32 }, (_, i) => (
              <ellipse
                key={i}
                cx="315"
                cy="160"
                rx={100 + i * 3}
                ry={185 - i * 3}
                transform={"rotate(" + i * 3 + " 315 160)"}
                stroke="currentColor"
                strokeWidth=".8"
              />
            ))}
          </svg>
          <div className="kicker">
            <Spark />
            Campus Pass <span>Student profile</span>
          </div>
          <div className="id-row">
            <div className="avatar">{initials(user.fullName)}</div>
            <div>
              <h2>{user.fullName}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <div className="id-foot">
            {user.verified && (
              <span>
                <ShieldCheck />
                Email verified
              </span>
            )}
            <small>Not an official university ID</small>
          </div>
        </div>
        <div className="academic">
          <dl>
            {Object.entries({
              "University domain": user.domain,
              "Roll number": user.rollNumber,
              Department: user.department,
              Branch: user.branch,
              Graduation: user.graduationYear,
              Roles: user.roles.join(", "),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <Link className="text-link" to="/settings">
            <Settings2 />
            Account settings
          </Link>
        </div>
      </div>
    </section>
  );
}
function Admission({
  ticket,
  event,
  open,
}: {
  ticket: Ticket;
  event?: EventInfo;
  open: () => void;
}) {
  const [expanded, show] = useState(false);
  const panel = useId();
  const Heading = useLocation().pathname === "/profile" ? "h3" : "h2";
  const label = status(ticket, event);
  return (
    <motion.article
      {...rise}
      className={"admission " + (label === "Reserved" ? "" : "inactive")}
    >
      <div className="pass-paper">
        <div className="pass-face">
          <div className="pass-image">
            <Cover event={event} small />
            {event && <Category name={event.category} />}
          </div>
          <div className="pass-copy">
            <span className="kicker">
              <TicketCheck />
              {label}
            </span>
            <Heading className="pass-heading">
              {event ? (
                <Link to={"/events/" + event.id}>
                  {ticket.title} <ArrowUpRight />
                </Link>
              ) : (
                ticket.title
              )}
            </Heading>
            {event && (
              <>
                <Venue event={event} />
                <When event={event} />
              </>
            )}
            <small>
              {ticket.cancelledAt
                ? "Cancelled " + dateLabel(ticket.cancelledAt, false)
                : "Booked " + dateLabel(ticket.bookedAt, false)}
            </small>
          </div>
          <div className="pass-actions">
            <Spark />
            <button
              className="text-link"
              onClick={() => show(!expanded)}
              aria-expanded={expanded}
              aria-controls={expanded ? panel : undefined}
            >
              Ticket details <ChevronDown />
            </button>
            {!ticket.cancelledAt && (
              <button className="cancel" onClick={open}>
                Cancel ticket
              </button>
            )}
          </div>
        </div>
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              className="pass-more"
              id={panel}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease }}
            >
              <dl>
                <div>
                  <dt>Booking reference</dt>
                  <dd>{ticket.id}</dd>
                </div>
                <div>
                  <dt>Booked</dt>
                  <dd>{dateLabel(ticket.bookedAt)}</dd>
                </div>
                {ticket.cancelledAt && (
                  <div>
                    <dt>Cancelled</dt>
                    <dd>{dateLabel(ticket.cancelledAt)}</dd>
                  </div>
                )}
                {event?.organizerName && (
                  <div>
                    <dt>Organizer</dt>
                    <dd>{event.organizerName}</dd>
                  </div>
                )}
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}
export function Student({
  user,
  tickets,
  events,
  open,
  profile,
}: {
  user: Profile;
  tickets: Ticket[];
  events: EventInfo[];
  open: (t: Ticket) => void;
  profile: boolean;
}) {
  const byId = new Map(events.map((e) => [e.id, e]));
  const [history, setHistory] = useState(false);
  const current = tickets.filter(
    (t) => status(t, byId.get(t.eventId)) === "Reserved",
  );
  const past = tickets.filter((t) => !current.includes(t));
  const selected = history ? past : current;
  return (
    <div className="container wallet">
      {profile && <Identity user={user} />}
      <section className="collection">
        {profile ? <h2>My tickets</h2> : <h1>My tickets</h1>}
        <div className="tabs">
          {["Active", "Booking history"].map((name, i) => (
            <button
              key={name}
              aria-pressed={history === Boolean(i)}
              onClick={() => setHistory(!!i)}
            >
              {name}
              <span>{(i ? past : current).length}</span>
            </button>
          ))}
        </div>
        {selected.length ? (
          selected.map((t) => (
            <Admission
              key={t.id}
              ticket={t}
              event={byId.get(t.eventId)}
              open={() => open(t)}
            />
          ))
        ) : (
          <Empty title={history ? "No past bookings" : "No active tickets"}>
            {history ? (
              <p>Past events and cancelled tickets will appear here.</p>
            ) : undefined}
          </Empty>
        )}
      </section>
    </div>
  );
}
