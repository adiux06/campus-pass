import { Account } from "./Account";
import { Student } from "./Wallet";
import { BookingDialog, type Action } from "./BookingDialog";
import { Header, Footer } from "./Shell";
import { Empty, Loading, rise } from "./ui";
import { Discover } from "./Discover";
import { EventPage } from "./EventPage";
import {
  HashRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { client, me, mine, getEvents } from "./api";
import { useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig, AnimatePresence, motion } from "framer-motion";
import "./style.css";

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
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (document.activeElement === document.body)
      document.getElementById("content")?.focus({ preventScroll: true });
    open(null);
    document.title =
      "Campus Pass · " + (location.pathname.split("/")[1] || "Discover");
  }, [location.pathname, user?.id]);
  const loading = <Loading />;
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
      <main id="content" tabIndex={-1}>
        {isError && (
          <p role="alert">
            Could not load events.{" "}
            <button onClick={() => void refetch()}>Retry</button>
          </p>
        )}
        <motion.div {...rise} key={location.pathname} className="route">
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
                  <EventPage
                    tickets={tickets.data}
                    events={data}
                    book={(e) => (user ? open(e) : navigate(login))}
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
                      events={data || []}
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
            <Route
              path="*"
              element={
                <div className="container">
                  <h1>Page unavailable</h1>
                  <Empty title="This page could not be found." />
                </div>
              }
            />
          </Routes>
        </motion.div>
        <AnimatePresence>
          {action && user && (
            <BookingDialog
              action={action}
              events={data || []}
              close={() => open(null)}
            />
          )}
        </AnimatePresence>
      </main>
      <Footer />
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
