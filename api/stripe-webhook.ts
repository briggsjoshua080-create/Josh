import { IncomingMessage } from "http";
import { handleStripeWebhook } from "../server/billing.js";

/**
 * Where Stripe reports subscription changes (see server/billing.ts). Stripe is
 * not a browser, so none of the same-origin checks apply here; the signature
 * on the raw body is the proof that the call came from Stripe.
 */
export const config = { runtime: "nodejs", maxDuration: 30 };

const MAX_WEBHOOK_BYTES = 1_000_000;

type ResponseLike = {
  statusCode?: number;
  setHeader?: (key: string, value: string) => void;
  end?: (data?: string) => void;
};

function send(res: ResponseLike, status: number, body: string) {
  res.statusCode = status;
  res.setHeader?.("content-type", "application/json");
  res.setHeader?.("cache-control", "no-store");
  res.end?.(body);
}

/** The body exactly as Stripe sent it: the signature is computed over these bytes. */
function readRaw(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer | string) => {
      const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      size += buf.length;
      if (size > MAX_WEBHOOK_BYTES) {
        req.removeAllListeners("data");
        resolve(null);
        req.resume?.();
        return;
      }
      chunks.push(buf);
    });
    req.on("error", reject);
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

export default async function handler(req: IncomingMessage, res: ResponseLike) {
  if (req.method !== "POST") return send(res, 405, JSON.stringify({ error: "method_not_allowed" }));
  try {
    const raw = await readRaw(req);
    if (!raw) return send(res, 413, JSON.stringify({ error: "too_large" }));
    const header = req.headers["stripe-signature"];
    const out = await handleStripeWebhook(raw.toString("utf8"), Array.isArray(header) ? header[0] : header, {
      UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
      UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
      STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
      STRIPE_PRICE_ID_MONTHLY: process.env.STRIPE_PRICE_ID_MONTHLY,
      STRIPE_PRICE_ID_YEARLY: process.env.STRIPE_PRICE_ID_YEARLY,
      STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    });
    send(res, out.status, out.body);
  } catch (error) {
    console.error(error);
    send(res, 500, JSON.stringify({ error: "server_error" }));
  }
}
