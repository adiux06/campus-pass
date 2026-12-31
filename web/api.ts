import { QueryClient } from "@tanstack/react-query";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
export type EventInfo = {
  id: number;
  title: string;
  category: string;
  description: string;
  venue: string;
  remaining: number;
  bookable: boolean;
  startsAt: string | null;
  imageRef: string | null;
  status: string;
  endsAt: string | null;
  registrationDeadline: string | null;
  organizerName: string | null;
};
export type Ticket = {
  id: string;
  eventId: number;
  title: string;
  startsAt: string | null;
  bookedAt: string;
  cancelledAt: string | null;
};
export type Profile = {
  id: string;
  fullName: string;
  email: string;
  rollNumber: string;
  department: string;
  branch: string;
  graduationYear: number;
  domain: string;
  verified: boolean;
  roles: string[];
};
export async function request<T = void>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== "GET") {
    const config = await csrf();
    headers["X-CSRF-TOKEN"] = config.token;
    if (body) headers["Content-Type"] = "application/json";
  }
  const res = await fetch("/api" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && path !== "/auth/login") {
    client.removeQueries({ queryKey: ["tickets"] });
    if (path === "/auth/me") return null as T;
    client.setQueryData(["me"], null);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Error(data?.message || "Request failed. Please retry.");
  return data;
}
export const csrf = (): Promise<{ token: string; domain: string }> =>
  request("/auth/csrf");
export const getEvents = () => request<EventInfo[]>("/events");
export const reserve = (id: number) =>
  request("/events/" + id + "/tickets", "POST");
export const cancel = (id: string) =>
  request("/tickets/" + encodeURIComponent(id), "DELETE");
export const me = () => request<Profile | null>("/auth/me");
export const mine = () => request<Ticket[]>("/tickets/me");
