import { Link } from "react-router-dom";
import {
  ArrowRight,
  AudioLines,
  Cpu,
  Clapperboard,
  Layers3,
  MapPin,
  Ticket,
  CalendarDays,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { EventInfo } from "./api";
import type { ReactNode } from "react";

export const ease = [0.2, 0.74, 0.22, 1] as const;
export const spring = { type: "spring" as const, stiffness: 340, damping: 34 };
export const rise = {
  initial: { y: 12, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  transition: { duration: 0.34, ease },
};
export function Spark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      width="16"
      height="16"
    >
      <path d="M12 0C13.9 8.4 15.6 10.1 24 12c-8.4 1.9-10.1 3.6-12 12C10.1 15.6 8.4 13.9 0 12 8.4 10.1 10.1 8.4 12 0" />
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img width="42" height="39" src="/mark.svg" alt="" />
      Campus Pass
    </Link>
  );
}
export function initials(n: string) {
  return n
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
}
const covers: Record<string, { slug: string; icon: typeof Cpu }> = {
  "live music": { slug: "concert", icon: AudioLines },
  workshop: { slug: "workshop", icon: Cpu },
  film: { slug: "film", icon: Clapperboard },
};
export function category(name: string) {
  return Object.hasOwn(covers, name.toLowerCase())
    ? covers[name.toLowerCase()]
    : { slug: "quad", icon: Layers3 };
}
export function Category({ name }: { name: string }) {
  const { icon: Icon, slug } = category(name);
  return (
    <span className={"badge " + slug}>
      <Icon />
      {name}
    </span>
  );
}
export function Cover({
  event,
  shared,
  small = false,
}: {
  event?: EventInfo;
  shared?: boolean;
  small?: boolean;
}) {
  const reduce = useReducedMotion();
  const slug = category(event?.category ?? "").slug;
  const custom =
    event?.imageRef &&
    /^\/images\/[\w.-]+\.(webp|png|jpe?g)$/i.test(event.imageRef)
      ? event.imageRef
      : null;
  const file = "/art/" + slug;
  return (
    <motion.div
      layoutId={shared && !reduce ? "cover-" + event?.id : undefined}
      transition={{ duration: 0.39, ease }}
      className="cover"
    >
      <img
        alt=""
        src={custom || file + ".webp"}
        srcSet={
          slug === "quad" || custom
            ? undefined
            : file + "-sm.webp 700w, " + file + ".webp 1440w"
        }
        sizes={small ? "(max-width: 660px) 96vw, 33vw" : "100vw"}
        onError={(e) => {
          if (custom) e.currentTarget.src = file + ".webp";
        }}
      />
    </motion.div>
  );
}
export function seats(e: EventInfo) {
  return !e.bookable
    ? e.status === "CANCELLED"
      ? "Event cancelled"
      : "Registration closed"
    : e.remaining
      ? e.remaining + (e.remaining === 1 ? " seat left" : " seats left")
      : "Sold out";
}
export function Seats({ event }: { event: EventInfo }) {
  return (
    <span
      className={"seats" + (!event.remaining || !event.bookable ? " shut" : "")}
    >
      <Ticket />
      {seats(event)}
    </span>
  );
}
export const dateLabel = (value: string, time = true) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
  });
export function Venue({ event }: { event: EventInfo }) {
  return (
    <span className="meta">
      <MapPin />
      {event.venue}
    </span>
  );
}
export function When({ event }: { event: EventInfo }) {
  return event.startsAt ? (
    <span className="meta">
      <CalendarDays />
      {dateLabel(event.startsAt)}
      {event.endsAt ? " – " + dateLabel(event.endsAt) : ""}
    </span>
  ) : null;
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Ticket />
      <p className="empty-title">{title}</p>
      {children ?? (
        <Link className="text-link" to="/events">
          Explore events <ArrowRight />
        </Link>
      )}
    </div>
  );
}
export function Loading() {
  return (
    <div className="container loading" role="status" aria-label="Loading">
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}
