import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Ticket,
  UsersRound,
  ArrowRight,
  Clock3,
} from "lucide-react";
import { Cards } from "./Discover";
import {
  Category,
  Cover,
  dateLabel,
  Empty,
  Seats,
  Venue,
  When,
  seats,
} from "./ui";
import type { EventInfo, Ticket as Booking } from "./api";

export function EventPage({
  events,
  book,
  tickets,
}: {
  events: EventInfo[];
  book: (e: EventInfo) => void;
  tickets?: Booking[];
}) {
  const { id } = useParams(),
    { state } = useLocation();
  const event = events.find((e) => String(e.id) === id);
  if (!event) return <Empty title="Event unavailable" />;
  const reserved = tickets?.some(
    (t) => !t.cancelledAt && t.eventId === event.id,
  );
  const related = events
    .filter((e) => e.id !== event.id)
    .sort(
      (a, b) =>
        Number(b.category === event.category) -
        Number(a.category === event.category),
    )
    .slice(0, 3);
  const canBook = event.remaining > 0 && event.bookable;
  return (
    <div className="container event-page">
      <Link className="back" to={state?.from || "/events"}>
        <ArrowLeft />
        Back to events
      </Link>
      <div className="event-layout">
        <article>
          <div className="event-poster">
            <Cover event={event} shared />
            <Category name={event.category} />
          </div>
          <h1>{event.title}</h1>
          <div className="event-meta">
            <Venue event={event} />
            <When event={event} />
            {event.registrationDeadline && (
              <span className="meta deadline">
                <Clock3 />
                Register by {dateLabel(event.registrationDeadline)}
              </span>
            )}
            {event.organizerName && (
              <span className="meta">
                <UsersRound />
                {event.organizerName}
              </span>
            )}
          </div>
          <h2>About the event</h2>
          <p>{event.description}</p>
        </article>
        <aside className="booking-panel">
          <div className="flex items-center gap-3">
            <Ticket />
            <h2>{reserved ? "Your booking" : "Registration"}</h2>
          </div>
          <div className="booking-meta">
            <Venue event={event} />
            <When event={event} />
            {event.registrationDeadline && (
              <span className="meta">
                <Clock3 />
                Register by {dateLabel(event.registrationDeadline)}
              </span>
            )}
          </div>
          <div className="book-actions">
            <Seats event={event} />
            {reserved ? (
              <Link className="btn" to="/tickets">
                View ticket <ArrowRight />
              </Link>
            ) : (
              <button
                className="btn"
                disabled={!canBook}
                onClick={() => book(event)}
              >
                {canBook ? "Book seat" : seats(event)}
                {canBook && <ArrowRight />}
              </button>
            )}
          </div>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="more">
          <h2>More on campus</h2>
          <Cards events={related} shared={false} />
        </section>
      )}
    </div>
  );
}
