import { IncomingMessage } from "http";
import { handleStripeWebhook } from "../server/billing.js";

/**
 * Stripe calls this after every subscription change (see server/billing.ts).
 * No same-origin check: the caller is Stripe, and the signature on the raw
 * body is what proves it.
 */
export const config = { runtime: "nodejs", maxDuration: 30 };

type ResponseLike = {
  statusCode?: number;
  setHeader?: (key: string, value: string) => void;
  end?: (data?: string) => void;
};

function send(res: ResponseLike, status: number, body: string) {
  res.statusCode = status;
  res.setHeader?.("content-type", "application/json");
  res.end?.(body);
}

export default async function handler(req: IncomingMessage, res: ResponseLike) {
  if (req.method !== "POST") return send(res, 405, JSON.stringify({ error: "method_not_allowed" }));

  try {
    // The signature covers the exact bytes Stripe sent, so read them untouched.
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > 1_000_000) return send(res, 413, JSON.stringify({ error: "too_large" }));
      chunks.push(buf);
    }
    const header = req.headers["stripe-signature"];
    const out = await handleStripeWebhook(
      Buffer.concat(chunks).toString("utf8"),
      Array.isArray(header) ? header[0] : header,
      {
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
        STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
        RESEND_API_KEY: process.env.RESEND_API_KEY,
        MAIL_FROM: process.env.MAIL_FROM,
      },
    );
    send(res, out.status, out.body);
  } catch (error) {
    console.error(error);
    send(res, 500, JSON.stringify({ error: "server_error" }));
  }
}
