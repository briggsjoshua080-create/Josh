import { IncomingMessage } from "http";
import { handleBilling } from "../server/billing.js";
import { clientIp, isAllowedRequest } from "./feedback.js";

/**
 * Fakundiae Pro (see server/billing.ts): "what is my plan", "start checkout",
 * "open the customer portal". Same guards as the account endpoint.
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
  res.setHeader?.("cache-control", "no-store");
  res.end?.(body);
}

export default async function handler(req: IncomingMessage, res: ResponseLike) {
  if (req.method !== "POST") return send(res, 405, JSON.stringify({ error: "method_not_allowed" }));
  if (!isAllowedRequest(req)) return send(res, 403, JSON.stringify({ error: "forbidden" }));

  try {
    const bodyText = await new Promise<string>((resolve, reject) => {
      let data = "";
      req.on("data", (chunk) => {
        data += chunk.toString?.() ?? chunk;
        if (data.length > 20_000) {
          req.removeAllListeners("data");
          resolve(data.slice(0, 20_001));
          req.resume?.();
        }
      });
      req.on("error", reject);
      req.on("end", () => resolve(data));
    });

    const out = await handleBilling(
      bodyText,
      {
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
        APP_URL: process.env.APP_URL,
        RESEND_API_KEY: process.env.RESEND_API_KEY,
        MAIL_FROM: process.env.MAIL_FROM,
      },
      clientIp(req),
    );
    send(res, out.status, out.body);
  } catch (error) {
    console.error(error);
    send(res, 500, JSON.stringify({ error: "server_error" }));
  }
}
