import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { db, isStoragePersisted } from "@/lib/db";
import { isAppleMobile, isStandalone, nudgeSnoozed, shouldNudgeInstall, snoozeNudge } from "@/lib/install";
import { Icon } from "./Icon";

/**
 * "Add to Home Screen to keep your history safe." Shown on Today only to
 * someone who has history to lose and is using the app in a browser tab
 * without persistent storage. Snoozable, not permanent: the risk stays.
 */
export function InstallNudge() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [persisted, sessionCount] = await Promise.all([isStoragePersisted(), db.sessions.count()]);
        const visible = shouldNudgeInstall({
          standalone: isStandalone(),
          persisted,
          sessionCount,
          snoozed: nudgeSnoozed(),
        });
        if (alive) setShow(visible);
      } catch {
        /* the store didn't open: Today shows its own error card */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!show) return null;

  // One line, not a six-line box above the day's challenge: the risk is real,
  // but it should not be the first thing read every morning. "How" opens the
  // explanation; the cross snoozes it like "Remind me later" did.
  return (
    <div className="snap-section mb-md border-b hairline pb-ms" role="note" data-testid="install-nudge">
      <div className="flex items-center gap-sm">
        <Icon name="info" size={16} className="shrink-0 text-accent" />
        <p className="min-w-0 flex-1 text-sm text-ink">{t("installNudgeTitle")}</p>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-tap shrink-0 items-center px-sm text-sm text-accent underline underline-offset-4 hover:text-ink"
        >
          {t("installNudgeHow")}
        </button>
        <button
          type="button"
          aria-label={t("installNudgeLater")}
          title={t("installNudgeLater")}
          onClick={() => {
            snoozeNudge();
            setShow(false);
          }}
          className="-mr-ms flex h-tap w-tap shrink-0 items-center justify-center text-muted hover:text-ink"
        >
          <Icon name="x" size={16} />
        </button>
      </div>
      {open && (
        <p className="mt-xs max-w-prose pl-lg text-sm leading-24 text-muted">
          {t("installNudgeBody")} {isAppleMobile() ? t("installNudgeHowIos") : t("installNudgeHowOther")}
        </p>
      )}
    </div>
  );
}
