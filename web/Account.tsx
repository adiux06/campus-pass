import { useState, type FormEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  TicketCheck,
} from "lucide-react";
import { motion } from "framer-motion";
import { request, csrf, me, client, type Profile, type Ticket } from "./api";

function Password({
  confirm = false,
  login = false,
}: {
  confirm?: boolean;
  login?: boolean;
}) {
  const [visible, setVisible] = useState(false),
    [value, setValue] = useState("");
  const label = confirm ? "Confirm password" : "Password";
  const score = value.length < 12 ? 0 : value.length >= 16 ? 2 : 1;
  return (
    <div>
      <label htmlFor={label}>{label}</label>
      <div className="secret">
        <input
          required
          id={label}
          name={confirm ? "confirmPassword" : "password"}
          type={visible ? "text" : "password"}
          autoComplete={login ? "current-password" : "new-password"}
          minLength={login ? 1 : 12}
          maxLength={72}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {!login && !confirm && (
        <small aria-live="polite">
          {
            [
              "Use 12 or more characters.",
              "Minimum length met. A longer phrase is stronger.",
              "Good length. Use a unique passphrase.",
            ][score]
          }
        </small>
      )}
    </div>
  );
}
function Details({ user }: { user?: Profile }) {
  return (
    <>
      <label>
        Full name
        <input
          required
          name="fullName"
          maxLength={100}
          autoComplete="name"
          defaultValue={user?.fullName}
        />
      </label>
      <label>
        Department
        <input
          required
          name="department"
          maxLength={80}
          defaultValue={user?.department}
        />
      </label>
      <div className="pair">
        <label>
          Branch
          <input
            required
            name="branch"
            maxLength={80}
            defaultValue={user?.branch}
          />
        </label>
        <label>
          Graduation year
          <input
            required
            type="number"
            name="graduationYear"
            min={2000}
            max={2200}
            defaultValue={user?.graduationYear}
          />
        </label>
      </div>
    </>
  );
}
const titles: Record<string, string> = {
  "/login": "Welcome back",
  "/register": "Join Campus Pass",
  "/verify": "Verify your email",
  "/forgot": "Recover your account",
  "/reset": "Set a new password",
  "/settings": "Account settings",
};
export function Account({ user }: { user?: Profile }) {
  const { pathname: path } = useLocation();
  const [params] = useSearchParams(),
    navigate = useNavigate();
  const [step, setStep] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, say] = useState("");
  const [token] = useState(() => params.get("token"));
  const dest = params.get("next") || "/profile";
  const next = /^\/(events\/\d+|tickets|profile)$/.test(dest)
    ? dest
    : "/profile";
  const suffix = "?next=" + encodeURIComponent(next);
  const login = path === "/login",
    register = path === "/register",
    verify = path === "/verify",
    forgot = path === "/forgot",
    reset = path === "/reset",
    edit = path === "/settings";
  const info = useQuery({
    queryKey: ["domain"],
    queryFn: async () => (await csrf()).domain,
    staleTime: Infinity,
  });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const {
      email,
      password,
      confirmPassword,
      rollNumber,
      fullName,
      branch,
      department,
    } = v;
    const details = {
      fullName,
      branch,
      department,
      graduationYear: Number(v.graduationYear),
    };
    setError("");
    setBusy(true);
    try {
      if (register && step === 1) {
        if (
          !email
            .trim()
            .toLowerCase()
            .endsWith("@" + info.data)
        )
          throw Error("Use your @" + info.data + " university email.");
        setStep(2);
        return;
      }
      if ((register || reset) && password !== confirmPassword)
        throw Error("Passwords do not match.");
      if (login) {
        await request("/auth/login", "POST", { email: email.trim(), password });
        client.removeQueries({ queryKey: ["tickets"] });
        client.setQueryData(["me"], await me());
        navigate(next, { replace: true });
        return;
      }
      if (edit) {
        client.setQueryData(
          ["me"],
          await request<Profile>("/users/me", "PATCH", details),
        );
        navigate("/profile");
        return;
      }
      if (register) {
        await request("/auth/register", "POST", {
          details,
          email: email.trim(),
          rollNumber,
          password,
          confirmPassword,
        });
        say(
          "Check your university inbox for a verification link. Verify before signing in.",
        );
      } else if (verify && token) {
        await request("/auth/verify-email", "POST", { token });
        say("Email verified. Sign in to use your account.");
      } else if (reset) {
        await request("/auth/reset-password", "POST", {
          token,
          password,
          confirmPassword,
        });
        client.clear();
        say("Password updated. Sign in again on each device.");
      } else {
        await request(
          "/auth/" + (forgot ? "forgot-password" : "resend-verification"),
          "POST",
          { email: email.trim() },
        );
        say(
          "If this address is eligible, a private link will arrive in your inbox.",
        );
      }
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="account"
    >
      <aside>
        <div className="eyebrow">
          <span />
          Student access
        </div>
        <h2>
          Your Campus.
          <br />
          <em>Every Experience.</em>
        </h2>
        <p>One account for every event, on every device.</p>
      </aside>
      <div className="panel">
        <h1>{titles[path]}</h1>
        {message ? (
          <>
            <p role="status">{message}</p>
            <Link className="primary" to={"/login" + suffix} replace>
              Sign in <ArrowRight />
            </Link>
          </>
        ) : (
          <form onSubmit={submit}>
            {register && (
              <div className="steps">
                Step {step} of 2 ·{" "}
                {step === 1 ? "University identity" : "Profile & security"}
                <progress max={2} value={step} />
              </div>
            )}
            {(register || login || forgot || (verify && !token)) && (
              <fieldset hidden={register && step === 2}>
                <label>
                  University email
                  <input
                    required
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={254}
                    placeholder={"roll@" + (info.data || "university.edu")}
                  />
                </label>
                {register && (
                  <label>
                    Roll number
                    <input
                      required
                      name="rollNumber"
                      pattern="[A-Za-z0-9\-]{3,32}"
                      title="3–32 letters, digits or hyphens"
                    />
                  </label>
                )}
              </fieldset>
            )}
            {((register && step === 2) || edit) && <Details user={user} />}
            {login && <Password login />}
            {((register && step === 2) || reset) && (
              <>
                <Password />
                <Password confirm />
              </>
            )}
            {verify && token && (
              <p>
                Confirm ownership of your university email to activate your
                account.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            {register && step === 2 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep(1);
                  setError("");
                }}
              >
                Back to identity
              </button>
            )}
            <button
              className="primary"
              disabled={busy || (register && !info.data)}
            >
              {busy
                ? "Please wait…"
                : login
                  ? "Sign in"
                  : edit
                    ? "Save changes"
                    : register
                      ? step === 1
                        ? "Continue"
                        : "Create account"
                      : verify
                        ? token
                          ? "Verify email"
                          : "Resend verification"
                        : forgot
                          ? "Send reset link"
                          : "Update password"}
              <ArrowRight />
            </button>
            {info.isError && (
              <p role="alert">
                Cannot load university settings. Refresh to retry.
              </p>
            )}
            <div className="links">
              {login ? (
                <>
                  <Link to={"/register" + suffix}>Create account</Link>
                  <Link to="/forgot">Forgot password?</Link>
                  <Link to="/verify">Resend verification</Link>
                </>
              ) : edit ? (
                <>
                  <Link to="/profile">Profile</Link>
                  <Link to="/forgot">Reset password</Link>
                </>
              ) : (
                <Link to={"/login" + suffix}>Back to sign in</Link>
              )}
              {verify && token && (
                <Link to="/verify" replace>
                  Request another link
                </Link>
              )}
              {reset && (
                <Link to="/forgot" replace>
                  Request another link
                </Link>
              )}
            </div>
          </form>
        )}
      </div>
    </motion.section>
  );
}
export function TicketList({
  tickets,
  open,
}: {
  tickets: Ticket[];
  open: (t: Ticket) => void;
}) {
  return (
    <>
      {tickets.length ? (
        tickets.map((t) => (
          <article className="ticket" key={t.id}>
            <TicketCheck />
            <div>
              <Link to={"/events/" + t.eventId}>{t.title}</Link>
              <p>
                {t.cancelledAt
                  ? "Cancelled " + new Date(t.cancelledAt).toLocaleDateString()
                  : t.startsAt
                    ? new Date(t.startsAt).toLocaleString()
                    : "Booked " + new Date(t.bookedAt).toLocaleDateString()}
              </p>
            </div>
            {!t.cancelledAt && (
              <button onClick={() => open(t)}>Cancel ticket</button>
            )}
          </article>
        ))
      ) : (
        <div className="empty">
          <h3>No bookings here yet</h3>
          <Link to="/events">Explore events</Link>
        </div>
      )}
    </>
  );
}
export function Student({
  user,
  tickets,
  open,
  profile,
}: {
  user: Profile;
  tickets: Ticket[];
  open: (t: Ticket) => void;
  profile: boolean;
}) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const live = tickets.filter(
    (t) =>
      !t.cancelledAt && (!t.startsAt || Date.parse(t.startsAt) > Date.now()),
  );
  const history = tickets.filter((t) => !live.includes(t));
  return (
    <section className="listing student">
      {profile ? (
        <>
          <div className="identity">
            <div className="initials">
              {user.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0])
                .join("")
                .toUpperCase()}
            </div>
            <div>
              <h1>{user.fullName}</h1>
              <p>{user.email}</p>
              {user.verified && (
                <p>
                  <ShieldCheck />
                  Email verified
                </p>
              )}
            </div>
            <Link className="primary" to="/settings">
              Account settings
            </Link>
            <button
              onClick={async () => {
                try {
                  await request("/auth/logout", "POST");
                  client.clear();
                  navigate("/");
                } catch {
                  setError("Unable to sign out. Please retry.");
                }
              }}
            >
              Sign out
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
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
        </>
      ) : (
        <h1>My tickets</h1>
      )}
      <h2>Upcoming & undated</h2>
      <TicketList tickets={live} open={open} />
      <h2>Booking history</h2>
      <TicketList tickets={history} open={open} />
    </section>
  );
}
