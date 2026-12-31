import { useState, type FormEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { request, csrf, me, client, type Profile } from "./api";

import { Password, Details } from "./Fields";
import { Spark, spring } from "./ui";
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
  const [academic, setAcademic] = useState<{
    fullName: string;
    department: string;
    branch: string;
    graduationYear?: number;
  }>();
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
        window.scrollTo(0, 0);
        return;
      }
      if ((register || reset) && password !== confirmPassword)
        throw Error("Passwords do not match.");
      if ((register || reset) && new TextEncoder().encode(password).length > 72)
        throw Error("Use a password of 72 UTF-8 bytes or fewer.");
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
    <section className="account container">
      <aside>
        <div className="kicker">
          <Spark />
          Campus Pass
        </div>
        <div>
          <h2>
            Your campus.
            <br />
            <em>Every experience.</em>
          </h2>
          <p>Discover events and keep your tickets in one place.</p>
        </div>
      </aside>
      <div className="panel">
        {!message && (
          <>
            <h1>{titles[path]}</h1>
            <p className="intro-note">
              {login
                ? "Sign in to book events and manage your tickets."
                : verify
                  ? token
                    ? "Confirm your address to activate your account."
                    : "Enter your university email for a new verification link."
                  : forgot
                    ? "We’ll email you a link to reset your password."
                    : edit
                      ? "Update the details on your student profile."
                      : reset
                        ? "Choose a password you haven’t used before."
                        : null}
            </p>
          </>
        )}
        {message ? (
          <>
            <motion.div
              className="check"
              initial={{ scale: 0.65 }}
              animate={{ scale: 1 }}
              transition={spring}
            >
              <Check />
            </motion.div>
            <h1>
              {register || forgot || (verify && !token)
                ? "Check your inbox"
                : reset
                  ? "Password changed"
                  : "You’re verified"}
            </h1>
            <p role="status">{message}</p>
            <Link className="primary" to={"/login" + suffix} replace>
              Sign in <ArrowRight />
            </Link>
          </>
        ) : (
          <form onSubmit={submit} aria-busy={busy}>
            {register && (
              <div className="steps" aria-live="polite">
                Step {step} of 2 ·{" "}
                {step === 1 ? "University identity" : "Profile & security"}
                <span className="progress" aria-hidden="true">
                  <motion.i
                    animate={{ scaleX: step / 2 }}
                    transition={spring}
                  />
                </span>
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
                    placeholder={"student@" + (info.data || "university.edu")}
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
            {((register && step === 2) || edit) && (
              <Details user={user || academic} />
            )}
            {login && <Password login />}
            {((register && step === 2) || reset) && (
              <>
                <Password />
                <Password confirm />
              </>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {register && step === 2 && (
              <button
                type="button"
                disabled={busy}
                onClick={(ev) => {
                  const fields = new FormData(ev.currentTarget.form!);
                  setAcademic({
                    fullName: String(fields.get("fullName")),
                    department: String(fields.get("department")),
                    branch: String(fields.get("branch")),
                    graduationYear:
                      Number(fields.get("graduationYear")) || undefined,
                  });
                  setStep(1);
                  window.scrollTo(0, 0);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLInputElement>("input[name=email]")
                      ?.focus({ preventScroll: true }),
                  );
                  setError("");
                }}
              >
                <ArrowLeft /> Back to identity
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
                  <span>
                    New here?{" "}
                    <Link to={"/register" + suffix}>Create account</Link>
                  </span>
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
    </section>
  );
}
