import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

/**
 * Dev-only mirror of the Vercel functions in api/ so the full loop can run
 * locally with `vite dev`. Production traffic never touches this.
 */
function devApi(): Plugin {
  return {
    name: "fakundiae-dev-api",
    configureServer(server) {
      const mount = (route: string, file: string, handlerName: "handleFeedback" | "handleAccount") => {
        server.middlewares.use(route, async (req, res) => {
          if (req.method !== "POST") {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: "method_not_allowed" }));
            return;
          }
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const bodyText = Buffer.concat(chunks).toString("utf8");
          try {
            // Dev only, and a local server has no proxy in front of it: use the
            // socket peer, not a client-controllable x-forwarded-for entry.
            const ip = req.socket?.remoteAddress || "dev";
            const mod = await server.ssrLoadModule(file);
            const out = await mod[handlerName](bodyText, process.env, ip);
            res.statusCode = out.status;
            res.setHeader("content-type", "application/json");
            res.end(out.body);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ error: "server_error", detail: String(err) }));
          }
        });
      };
      mount("/api/feedback", "/server/coach.ts", "handleFeedback");
      mount("/api/account", "/server/account.ts", "handleAccount");
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    devApi(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png", "favicon-16.png", "favicon-32.png"],
      manifest: {
        name: "Fakundiae — Speech Training Studio",
        short_name: "Fakundiae",
        description:
          "Daily speaking challenges and AI speech coaching. Train like a future politician, storyteller, and communication expert.",
        theme_color: "#170609",
        background_color: "#170609",
        display: "standalone",
        orientation: "portrait",
        // The installed app opens the app, not the website (see src/lib/appBase.ts).
        // `id` stays "/" (what it was when start_url was "/"), so existing
        // installs are still recognised as this app.
        id: "/",
        start_url: "/app",
        scope: "/",
        // All generated from public/icons/fakundiae-logo-source.png by
        // `npm run icons` — change the logo there, not here.
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "/icons/icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          { src: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // The 1024px master and its fallback SVG are inputs to `npm run icons`,
        // not runtime assets — no reason to spend precache budget on them. The
        // link-preview image is fetched by social apps, never by the app.
        globIgnores: ["**/icons/fakundiae-logo-source.png", "**/icons/fakundiae-emblem.svg", "**/icons/og-image.jpg"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // A callback, not a regex: Workbox tests RegExp routes against the
            // full href, so /^\/api\// could never match and this rule was dead.
            urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
            handler: "NetworkOnly",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
});
