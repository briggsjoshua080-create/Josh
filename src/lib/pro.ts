import { useEffect, useSyncExternalStore } from "react";
import { AccountError, getSnapshot as accountSnapshot, useAccount } from "./account";
import type { Lang } from "./types";

/**
 * Fakundiae Pro, as the app sees it (server side: server/billing.ts).
 *
 * The server is the only judge: it answers "status" from what Stripe's webhook
 * wrote. This module asks, keeps the last answer on the device so a paying
 * person is not locked out on a train, and sends them to Stripe to pay or to
 * manage the subscription. It never decides who is Pro by itself.
 *
 * Until Stripe is set up the server says `enabled: false` and nothing is
 * locked. Until the first answer arrives (and when none can be had), nothing
 * is locked either: a slow network must not look like a missing subscription.
 *
 * The lessons ship inside the app, so this is a paywall for honest use, not
 * copy protection. What Pro really owns is the account's side: the sync.
 */

const CACHE_KEY = "fakundiae.pro";

export type PlanId = "monthly" | "yearly";

export interface ProState {
  /** False until the server (or the device's saved answer) has said something. */
  known: boolean;
  /** Stripe is set up. When false there is no paywall at all. */
  enabled: boolean;
  pro: boolean;
  status: string | null;
  plan: PlanId | null;
  trialEnd: number | null;
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  /** This person has not had the free trial yet. */
  canTrial: boolean;
}

const UNKNOWN: ProState = {
  known: false,
  enabled: false,
  pro: false,
  status: null,
  plan: null,
  trialEnd: null,
  periodEnd: null,
  cancelAtPeriodEnd: false,
  canTrial: true,
};

/** The answer saved on this device, only if it was saved for the account that is signed in now. */
function readCache(): ProState {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (v && v.email === accountSnapshot().account?.email && v.state) return { ...UNKNOWN, ...v.state, known: true };
  } catch {
    /* storage blocked or corrupt: ask the server */
  }
  return UNKNOWN;
}

function writeCache(state: ProState) {
  try {
    const email = accountSnapshot().account?.email;
    if (email) localStorage.setItem(CACHE_KEY, JSON.stringify({ email, state }));
  } catch {
    /* storage blocked: the answer lives for this visit only */
  }
}

let state: ProState = readCache();
const subscribers = new Set<() => void>();

function set(next: ProState) {
  state = next;
  for (const fn of subscribers) fn();
}

/** Whether a screen should show the Pro notice instead of its content. */
export const isLocked = (s: ProState) => s.known && s.enabled && !s.pro;

export function usePro(): ProState & { locked: boolean } {
  const s = useSyncExternalStore(
    (fn) => {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    () => state,
  );
  return { ...s, locked: isLocked(s) };
}

/* ————— Talking to /api/billing ————— */

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const token = accountSnapshot().account?.token;
  if (!token) throw new AccountError("signed_out");
  let res: Response;
  try {
    res = await fetch("/api/billing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, token }),
    });
  } catch {
    throw new AccountError("offline");
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) throw new AccountError(typeof data.error === "string" ? data.error : "server_error");
  return data as T;
}

/** Asks the server who has Pro. A failed ask keeps whatever the device already knew. */
export async function refreshPro(): Promise<ProState> {
  try {
    const out = await call<Partial<ProState>>({ action: "status" });
    const next: ProState = out.enabled ? { ...UNKNOWN, ...out, known: true } : { ...UNKNOWN, known: true, enabled: false };
    writeCache(next);
    set(next);
  } catch (err) {
    if (err instanceof AccountError && err.code === "signed_out") set(UNKNOWN);
  }
  return state;
}

/** Sends the person to Stripe's payment page. Only returns if that failed. */
export async function startCheckout(plan: PlanId, lang: Lang): Promise<void> {
  const { url } = await call<{ url: string }>({ action: "checkout", plan, lang });
  window.location.assign(url);
}

/** Sends the person to Stripe's page for cards, invoices and cancelling. Only returns if that failed. */
export async function openPortal(): Promise<void> {
  const { url } = await call<{ url: string }>({ action: "portal" });
  window.location.assign(url);
}

/**
 * Keeps the answer fresh, once, from the signed-in app: at launch, whenever the
 * person comes back to the tab, and — after Stripe sends them back with
 * ?checkout=success — every couple of seconds until the webhook has arrived.
 */
export function useProSync(): void {
  const { account } = useAccount();
  const email = account?.email;

  useEffect(() => {
    if (!email) return;
    set(readCache());
    void refreshPro();
    const again = () => document.visibilityState === "visible" && void refreshPro();
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const url = new URL(window.location.href);
    if (url.searchParams.get("checkout")) {
      const paid = url.searchParams.get("checkout") === "success";
      url.searchParams.delete("checkout");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      // The webhook usually lands within a few seconds of the redirect.
      let tries = 0;
      const poll = async () => {
        const s = await refreshPro();
        if (paid && !s.pro && ++tries < 8) timer = setTimeout(poll, 2000);
      };
      if (paid) timer = setTimeout(poll, 1500);
    }
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("online", again);
      clearTimeout(timer);
    };
  }, [email]);
}
