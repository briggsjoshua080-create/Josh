import { useSyncExternalStore } from "react";
import { getSnapshot as getAccount } from "./account";
import type { Lang } from "./types";

/**
 * Fakundiae Pro on the device (server side: server/billing.ts).
 *
 * The server is the only judge of who is Pro; this keeps its last answer so the
 * app opens at once and still works offline. An answer is trusted for a week
 * without hearing from the server again, then the paid screens lock until the
 * device can ask. Like account.ts, this must not import db.ts: the paywall is
 * shown by screens that load before any data does.
 */

/**
 * The launch switch. Pro only exists in builds made with VITE_PRO_ENABLED=true;
 * in every other build nothing is locked, no offer is shown and the server is
 * never asked. Production stays off until Stripe, the legal facts and the
 * cancellation page are ready; the test copies turn it on.
 */
export const PRO_ENABLED = import.meta.env.VITE_PRO_ENABLED === "true";

/** Whether the paid parts are open: always when Pro is switched off, else only for Pro. */
export function hasPro(plan: Pick<Plan, "pro"> | null, enabled: boolean = PRO_ENABLED): boolean {
  return !enabled || plan?.pro === true;
}

export type Interval = "month" | "year";

export interface Plan {
  pro: boolean;
  status: string;
  /** Unix seconds; set only while a trial is running. */
  trialEnd: number | null;
  /** Unix seconds; the next charge, or the end of access once cancelled. */
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  interval: Interval | null;
  /** False once the person has had a subscription before: the 48 hours are for first-timers. */
  trialAvailable: boolean;
}

interface Cached extends Plan {
  email: string;
  checkedAt: number;
}

const KEY = "fakundiae.plan";
const TRUST_MS = 7 * 24 * 60 * 60 * 1000;

export interface PlanState {
  /** Null until the server has answered at least once on this device. */
  plan: Plan | null;
  /** True while the first answer is still on its way. */
  loading: boolean;
}

function readCache(email: string | null): Plan | null {
  if (!email) return null;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Cached | null;
    if (!v || v.email !== email || Date.now() - v.checkedAt > TRUST_MS) return null;
    const { email: _e, checkedAt: _c, ...plan } = v;
    void _e;
    void _c;
    return plan;
  } catch {
    return null;
  }
}

function writeCache(email: string, plan: Plan) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...plan, email, checkedAt: Date.now() } satisfies Cached));
  } catch {
    /* storage blocked: the answer lasts for this visit only */
  }
}

const initialEmail = getAccount().account?.email ?? null;
let state: PlanState = { plan: readCache(initialEmail), loading: false };
const subscribers = new Set<() => void>();

function set(next: PlanState) {
  state = next;
  for (const fn of subscribers) fn();
}

export function usePlan(): PlanState & { pro: boolean } {
  const s = useSyncExternalStore(
    (fn) => {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    () => state,
  );
  return { ...s, loading: PRO_ENABLED && s.loading, pro: hasPro(s.plan) };
}

export class PlanError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const account = getAccount().account;
  if (!account?.verified) throw new PlanError("signed_out");
  let res: Response;
  try {
    res = await fetch("/api/billing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, token: account.token }),
    });
  } catch {
    throw new PlanError("offline");
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) throw new PlanError(typeof data.error === "string" ? data.error : "server_error");
  return data as T;
}

/** Asks the server who is Pro. A failed ask keeps whatever the device already knew. */
export async function refreshPlan(): Promise<Plan | null> {
  const account = getAccount().account;
  if (!account?.verified) {
    set({ plan: null, loading: false });
    return null;
  }
  if (!state.plan) set({ ...state, loading: true });
  try {
    const plan = await call<Plan>({ action: "plan" });
    writeCache(account.email, plan);
    set({ plan, loading: false });
    return plan;
  } catch {
    set({ ...state, loading: false });
    return state.plan;
  }
}

/**
 * Called once when the app opens. Asks now, again whenever the app comes back
 * into view (a trial can end, a card can fail), and, right after Stripe sends
 * the person back from paying, a few times in a row: the server hears about
 * the payment a moment after the person does.
 */
export function startPlan(): void {
  if (!PRO_ENABLED) return;
  void refreshPlan();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshPlan();
  });

  const url = new URL(window.location.href);
  const back = url.searchParams.get("checkout");
  if (back) {
    url.searchParams.delete("checkout");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  if (back === "success") {
    [1500, 4000, 8000, 15000].forEach((ms) =>
      setTimeout(() => {
        if (!state.plan?.pro) void refreshPlan();
      }, ms),
    );
  }
}

/** Sends the person to Stripe's payment page. Resolves only if the redirect could not start. */
export async function startCheckout(interval: Interval, lang: Lang, consent: boolean): Promise<void> {
  const { url } = await call<{ url: string }>({ action: "checkout", interval, lang, consent });
  window.location.assign(url);
}

/** Sends the person to Stripe's page for cancelling, changing the card and downloading invoices. */
export async function openPortal(): Promise<void> {
  const { url } = await call<{ url: string }>({ action: "portal" });
  window.location.assign(url);
}
