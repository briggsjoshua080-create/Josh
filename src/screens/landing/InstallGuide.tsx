import { useState, type ReactNode } from "react";
import { appHref } from "@/lib/appBase";
import { Button, buttonClass } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { androidIntentUrl, useInstallPrompt, type InstallContext } from "@/lib/platform";
import type { LandingCopy } from "./copy";

type Platform = "ios" | "android" | "desktop";

function platformOf(ctx: InstallContext): Platform {
  if (ctx.startsWith("ios")) return "ios";
  if (ctx.startsWith("android")) return "android";
  return "desktop";
}

/** The glyphs people are told to look for, drawn the way the phone draws them. */
function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
    </svg>
  );
}
function AddGlyph() {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
function Steps({ items, glyphs = [] }: { items: string[]; glyphs?: (ReactNode | null)[] }) {
  return (
    <ol className="flex flex-col gap-md">
      {items.map((text, i) => (
        <li key={i} className="flex gap-ms">
          <span className="flex size-avatar shrink-0 items-center justify-center rounded-(--radius-pill) border border-bronze text-base text-accent tnum lectern">
            {i + 1}
          </span>
          <p className="flex min-h-avatar flex-1 items-center gap-sm text-base leading-24 text-ink">
            <span>{text}</span>
            {glyphs[i] && <span className="shrink-0 text-accent">{glyphs[i]}</span>}
          </p>
        </li>
      ))}
    </ol>
  );
}

function CopyLink({ c, variant }: { c: LandingCopy; variant: "gold" | "ghost" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant={variant}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.origin + "/");
          setCopied(true);
          setTimeout(() => setCopied(false), 2400);
        } catch {
          /* clipboard blocked: the address is printed on the page as well */
        }
      }}
    >
      {copied && <Icon name="check" size={16} />}
      <span aria-live="polite">{copied ? c.copied : c.copyLink}</span>
    </Button>
  );
}

/** Step one for visitors stuck in a social app's built-in browser. */
function LeaveInApp({ c, ctx }: { c: LandingCopy; ctx: InstallContext }) {
  const ios = ctx === "ios-inapp";
  return (
    <div className="box box-raised flex flex-col gap-md p-md" role="note">
      <div className="flex flex-col gap-sm">
        <h3 className="lectern text-xl leading-28 text-ink">{ios ? c.inAppIosTitle : c.inAppAndroidTitle}</h3>
        <p className="text-base text-muted">{ios ? c.inAppIosBody : c.inAppAndroidBody}</p>
      </div>
      <div className="flex flex-wrap gap-sm">
        {!ios && (
          <a className={buttonClass("patina")} href={androidIntentUrl(window.location.href)}>
            {c.openChrome}
          </a>
        )}
        <CopyLink c={c} variant={ios ? "gold" : "ghost"} />
      </div>
      <Steps items={ios ? c.inAppIosSteps : c.inAppAndroidSteps} />
    </div>
  );
}

export function InstallGuide({ c, ctx }: { c: LandingCopy; ctx: InstallContext }) {
  const [platform, setPlatform] = useState<Platform>(platformOf(ctx));
  const prompt = useInstallPrompt();
  const inApp = ctx === "ios-inapp" || ctx === "android-inapp";

  if (ctx === "installed") {
    return (
      <div className="flex flex-col items-start gap-md">
        <p className="text-base text-ink">{c.installed}</p>
        <a href={appHref("/signin")} className={buttonClass("patina", "lg")}>
          {c.signIn}
        </a>
      </div>
    );
  }

  const tabs: [Platform, string][] = [
    ["ios", c.tabIos],
    ["android", c.tabAndroid],
    ["desktop", c.tabDesktop],
  ];

  return (
    <div className="flex flex-col gap-xl">
      {inApp && <LeaveInApp c={c} ctx={ctx} />}

      <div className="flex flex-col gap-lg">
        {/* Segmented choice: starts on the visitor's own device. */}
        <div className="flex flex-col gap-sm">
          <p className="text-sm text-muted" id="install-device">
            {c.installOther}
          </p>
          <div role="group" aria-labelledby="install-device" className="inline-flex self-start rounded-(--radius-pill) border hairline bg-surface p-xs">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={platform === id}
                onClick={() => setPlatform(id)}
                className={`min-h-tap rounded-(--radius-pill) px-md text-sm transition-colors duration-150 ${
                  platform === id ? "bg-card text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {platform === "ios" && (
          <div className="flex flex-col gap-md">
            <Steps items={c.iosSteps} glyphs={[<ShareGlyph key="s" />, <AddGlyph key="a" />, null]} />
            <p className="text-sm text-muted">{c.iosBrowserNote}</p>
          </div>
        )}

        {platform === "android" && (
          <div className="flex flex-col gap-lg">
            {prompt && ctx === "android" && (
              <Button variant="patina" size="lg" className="self-start" onClick={() => void prompt()}>
                {c.androidInstall}
              </Button>
            )}
            <Steps items={c.androidSteps} />
          </div>
        )}

        {platform === "desktop" && (
          <div className="flex flex-col gap-lg">
            <div className="flex flex-col gap-sm">
              <p className="text-base text-ink">{c.desktopSteps[0]}</p>
              <p className="lectern text-2xl leading-32 text-accent break-all">{window.location.host}</p>
              <div>
                <CopyLink c={c} variant="ghost" />
              </div>
            </div>
            <p className="max-w-prose text-base text-muted">{c.desktopSteps[1]}</p>
            {prompt && ctx === "desktop" && (
              <Button variant="patina" size="lg" className="self-start" onClick={() => void prompt()}>
                {c.desktopInstall}
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-sm border-t hairline pt-lg">
        <p className="text-base text-ink">{c.afterInstall}</p>
        <p className="text-sm text-muted">
          {c.orBrowser}{" "}
          <a href={appHref("/signin")} className="text-accent underline underline-offset-4 hover:text-ink">
            {c.continueBrowser}
          </a>
        </p>
      </div>
    </div>
  );
}
