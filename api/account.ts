import { IncomingMessage } from "http";
import { handleAccount, MAX_ACCOUNT_BODY_CHARS } from "../server/account.js";
import { clientIp, isAllowedRequest } from "./feedback.js";

/**
 * Sign-in and progress sync (see server/account.ts). Same guards as the coach
 * endpoint: JSON only, same-origin only, and a capped body.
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
        if (data.length > MAX_ACCOUNT_BODY_CHARS) {
          req.removeAllListeners("data");
          resolve(data.slice(0, MAX_ACCOUNT_BODY_CHARS + 1));
          req.resume?.();
        }
      });
      req.on("error", reject);
      req.on("end", () => resolve(data));
    });

    const out = await handleAccount(
      bodyText,
      {
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
        // Optional: without a key, accounts work but no emails are sent.
        RESEND_API_KEY: process.env.RESEND_API_KEY,
        MAIL_FROM: process.env.MAIL_FROM,
        APP_URL: process.env.APP_URL,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
      },
      clientIp(req),
    );
    send(res, out.status, out.body);
  } catch (error) {
    console.error(error);
    send(res, 500, JSON.stringify({ error: "server_error" }));
  }
}
