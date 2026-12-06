"use client";

/**
 * Account sync for the directories' saved lists. Without an account, saves
 * stay on the device (localStorage). Once the reader is signed in, the
 * device's saves are merged into the account and the account copy is used
 * everywhere, so they follow the reader across devices and power deadline
 * reminders and the private calendar.
 */
import { apiFetch } from "@/lib/api-client";

export interface ServerSave {
  kind: "OPP" | "ORG";
  ref: string;
  title: string;
  data: Record<string, unknown>;
  list: string;
  createdAt: string;
}

export interface AccountState {
  status: "unknown" | "guest" | "signed-in";
  calendarPath: string | null;
  follows: string[];
}

let state: AccountState = { status: "unknown", calendarPath: null, follows: [] };
let started = false;
const stateListeners = new Set<() => void>();
type Handler = { kind: "OPP" | "ORG"; local: () => { ref: string; title: string; data: Record<string, unknown>; list?: string }[]; apply: (items: ServerSave[]) => void };
const handlers: Handler[] = [];
let lastItems: ServerSave[] | null = null;

function setState(next: Partial<AccountState>) {
  state = { ...state, ...next };
  stateListeners.forEach((l) => l());
}

export function getAccountState(): AccountState {
  return state;
}
export function subscribeAccount(l: () => void): () => void {
  stateListeners.add(l);
  return () => stateListeners.delete(l);
}
const SERVER_STATE: AccountState = { status: "unknown", calendarPath: null, follows: [] };
export const getServerAccountState = () => SERVER_STATE;

function distribute(items: ServerSave[]) {
  lastItems = items;
  for (const h of handlers) h.apply(items.filter((i) => i.kind === h.kind));
}

/** Registers a saved list for syncing; starts the one account check on first use. */
export function registerSync(h: Handler) {
  // Called on every subscribe: only the first registration for a kind counts,
  // so re-subscribing never rewrites the list (which would loop).
  if (handlers.some((x) => x.kind === h.kind)) return;
  handlers.push(h);
  if (lastItems) queueMicrotask(() => h.apply(lastItems!.filter((i) => i.kind === h.kind)));
  if (started || typeof window === "undefined") return;
  started = true;
  void (async () => {
    try {
      // Plain fetch: a guest's 401 here is expected and must not look like an ended session.
      const res = await fetch("/api/directory/saved", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return setState({ status: "guest" });
      const body = (await res.json()) as { signedIn: boolean; items: ServerSave[]; follows: string[]; calendarPath: string };
      if (!body.signedIn) return setState({ status: "guest" });
      setState({ status: "signed-in", calendarPath: body.calendarPath, follows: body.follows });
      const have = new Set(body.items.map((i) => `${i.kind}:${i.ref}`));
      const fromDevice = handlers.flatMap((x) => x.local().filter((i) => !have.has(`${x.kind}:${i.ref}`)).map((i) => ({ kind: x.kind, ...i })));
      if (fromDevice.length) {
        const merged = await apiFetch<{ items: ServerSave[] }>("/api/directory/saved", { method: "POST", body: JSON.stringify({ items: fromDevice }) }).catch(() => null);
        distribute(merged?.items ?? body.items);
      } else {
        distribute(body.items);
      }
    } catch {
      setState({ status: "guest" });
    }
  })();
}

export function isSignedIn(): boolean {
  return state.status === "signed-in";
}

/** Mirrors one change to the account (no-op for guests). Errors are swallowed: the device copy stays. */
export async function pushSave(kind: "OPP" | "ORG", item: { ref: string; title: string; data: Record<string, unknown>; list?: string }) {
  if (!isSignedIn()) return;
  await apiFetch("/api/directory/saved", { method: "POST", body: JSON.stringify({ items: [{ kind, ...item }] }) }).catch(() => null);
}
export async function pushRemove(kind: "OPP" | "ORG", ref: string) {
  if (!isSignedIn()) return;
  await apiFetch(`/api/directory/saved?kind=${kind}&ref=${encodeURIComponent(ref)}`, { method: "DELETE" }).catch(() => null);
}
export async function pushClear(kind: "OPP" | "ORG") {
  if (!isSignedIn()) return;
  await apiFetch(`/api/directory/saved?all=${kind}`, { method: "DELETE" }).catch(() => null);
}
export async function pushMove(kind: "OPP" | "ORG", ref: string, list: string): Promise<string | null> {
  if (!isSignedIn()) return null;
  try {
    await apiFetch("/api/directory/saved", { method: "PATCH", body: JSON.stringify({ kind, ref, list }) });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Could not move it";
  }
}

/** Follow / unfollow an organiser (an alert for new opportunities from them). */
export async function setFollow(query: string, on: boolean): Promise<void> {
  if (on) {
    await apiFetch("/api/alerts", { method: "POST", body: JSON.stringify({ kind: "KD_ORGANISER", query, frequency: "DAILY" }) });
    setState({ follows: [...new Set([...state.follows, query])] });
  } else {
    const { alerts } = await apiFetch<{ alerts: { id: string; kind: string; query: string }[] }>("/api/alerts");
    const a = alerts.find((x) => x.kind === "KD_ORGANISER" && x.query.toLowerCase() === query.toLowerCase());
    if (a) await apiFetch(`/api/alerts?id=${a.id}`, { method: "DELETE" });
    setState({ follows: state.follows.filter((f) => f.toLowerCase() !== query.toLowerCase()) });
  }
}

/** Sends the reader to sign in (the directory shell hands this to the main site). */
export function goSignIn() {
  void import("@/lib/store").then(({ useApp }) => useApp.getState().setView("login"));
}
