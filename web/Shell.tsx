import { useState, useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Sun,
  Moon,
  Ticket,
  Menu,
  X,
  Compass,
  CalendarDays,
  ArrowUp,
} from "lucide-react";
import { Brand, initials, spring } from "./ui";
import type { Profile } from "./api";

const links = [
  ["/", "Discover", Compass],
  ["/events", "Events", CalendarDays],
  ["/tickets", "My tickets", Ticket],
] as const;
export function Header({ user }: { user?: Profile | null }) {
  const [dark, set] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );
  const [menu, toggle] = useState(false);
  const here = useLocation();
  useEffect(() => {
    toggle(false);
  }, [here]);
  useEffect(() => {
    if (!menu) return;
    document.querySelector<HTMLElement>("#primary-nav a")?.focus();
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        toggle(false);
        document.getElementById("menu-button")?.focus();
      }
    }
    function outside(e: Event) {
      if (!(e.target as HTMLElement)?.closest(".topbar")) toggle(false);
    }
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [menu]);
  function switchTheme() {
    document.documentElement.classList.toggle("dark", !dark);
    try {
      localStorage.setItem("campus-theme", dark ? "light" : "dark");
    } catch {}
    set(!dark);
  }
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="topbar">
        <div className="container flex items-center justify-between">
          <Brand />
          <nav
            id="primary-nav"
            aria-label="Main"
            className={menu ? "opened" : ""}
          >
            {links.map(([url, name, Icon]) => (
              <NavLink key={url} to={url} onClick={() => toggle(false)}>
                {({ isActive }) => (
                  <>
                    <Icon />
                    {name}
                    {isActive && (
                      <motion.i layoutId="nav-line" transition={spring} />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="tools flex items-center">
            <button
              className="round theme"
              aria-label={dark ? "Use light theme" : "Use dark theme"}
              onClick={switchTheme}
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.span
                  key={String(dark)}
                  initial={{ opacity: 0, rotate: -35 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  exit={{ opacity: 0, rotate: 35 }}
                  transition={{ duration: 0.12 }}
                >
                  {dark ? <Sun /> : <Moon />}
                </motion.span>
              </AnimatePresence>
            </button>
            {user ? (
              <NavLink to="/profile" className="profile-link">
                <span aria-hidden="true">{initials(user.fullName)}</span>
                <b>Profile</b>
              </NavLink>
            ) : (
              <Link className="btn signin" to="/login">
                Sign in
                <ArrowUpRight />
              </Link>
            )}
            <button
              id="menu-button"
              className="round burger"
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-controls="primary-nav"
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
export function Footer() {
  return (
    <footer className="foot">
      <div className="container">
        <Brand />
        <p>
          Independent campus demo · Fictional events and imagery
          <br />
          No university affiliation or endorsement
        </p>
        <button
          className="round"
          aria-label="Back to top"
          onClick={() => {
            window.scrollTo({
              top: 0,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "instant"
                : "smooth",
            });
            document
              .querySelector<HTMLElement>(".topbar .brand")
              ?.focus({ preventScroll: true });
          }}
        >
          <ArrowUp />
        </button>
      </div>
    </footer>
  );
}
