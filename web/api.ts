export type EventInfo = {
  id: number;
  title: string;
  category: string;
  description: string;
  venue: string;
  remaining: number;
};
export type Ticket = { id: string; eventId: number; title: string };
export const key = "campus-tickets";
export function loadTickets(): Ticket[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(list)
      ? list.filter(
          (t) =>
            typeof t?.title === "string" &&
            typeof t.id === "string" &&
            Number.isInteger(t.eventId),
        )
      : [];
  } catch {
    return [];
  }
}
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch("/api" + path, options);
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.message ||
        "Request failed. Please try again.",
    );
  return res.status === 204 ? (undefined as T) : res.json();
}
export const getEvents = () => request<EventInfo[]>("/events");
export const reserve = (id: number, email: string) =>
  request<Omit<Ticket, "title">>("/events/" + id + "/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
export const cancel = (id: string) =>
  request<void>("/tickets/" + encodeURIComponent(id), { method: "DELETE" });
