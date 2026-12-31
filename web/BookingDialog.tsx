import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X, ArrowRight } from "lucide-react";
import { client, reserve, cancel, type Ticket, type EventInfo } from "./api";
import { Cover, Venue, ease, spring } from "./ui";
export type Action = Ticket | EventInfo;
export function BookingDialog({
  action,
  events,
  close,
}: {
  action: Action;
  events: EventInfo[];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    [error, setError] = useState("");
  const remove = "eventId" in action;
  const event = remove ? events.find((e) => e.id === action.eventId) : action;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if ("eventId" in action) await cancel(action.id);
      else await reserve(action.id);
      setDone(true);
      await client.invalidateQueries({ queryKey: ["tickets"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please retry.");
    } finally {
      setBusy(false);
      void client.invalidateQueries({ queryKey: ["events"] });
    }
  }
  return (
    <motion.dialog
      ref={dialog}
      aria-labelledby="prompt"
      initial={{ opacity: 0, y: 15, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.17, ease }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <div className="dialog-body">
        <button
          className="round close"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={String(done)}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.13 }}
          >
            {done && (
              <motion.div
                className="check"
                initial={{ scale: 0.45 }}
                animate={{ scale: 1 }}
                transition={spring}
              >
                <Check />
              </motion.div>
            )}
            <h2 id="prompt" aria-live="polite">
              {done
                ? remove
                  ? "Ticket cancelled"
                  : "Seat reserved"
                : remove
                  ? "Cancel ticket?"
                  : "Book a seat"}
            </h2>
            <div className="mini-shadow">
              <motion.div
                className="mini"
                initial={done && !remove ? { rotate: -4, y: 18 } : false}
                animate={{ rotate: 0, y: 0 }}
                transition={spring}
              >
                <Cover small event={event} />
                <div>
                  <strong>{action.title}</strong>
                  {event && <Venue event={event} />}
                </div>
              </motion.div>
            </div>
            {done ? (
              <>
                <p>
                  {remove
                    ? "Your seat has been released."
                    : "Your ticket is saved to your account."}
                </p>
                <Link onClick={close} className="btn" to="/tickets">
                  My tickets <ArrowRight />
                </Link>
              </>
            ) : (
              <>
                <p>
                  {remove
                    ? "This will release your seat immediately."
                    : "This ticket will be saved to your student account."}
                </p>
                {error && <p role="alert">{error}</p>}
                <button
                  className={"btn " + (remove ? "danger" : "")}
                  disabled={busy}
                  onClick={confirm}
                >
                  {busy
                    ? "Please wait…"
                    : remove
                      ? "Confirm cancellation"
                      : "Confirm booking"}
                </button>
                {remove && (
                  <button className="text-link" disabled={busy} onClick={close}>
                    Keep my ticket
                  </button>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.dialog>
  );
}
