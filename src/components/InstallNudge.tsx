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

  return (
    <div className="snap-section box mb-6 flex items-start gap-3 p-4" role="note" data-testid="install-nudge">
      <Icon name="info" size={16} className="mt-0.5 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{t("installNudgeTitle")}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {t("installNudgeBody")} {isAppleMobile() ? t("installNudgeHowIos") : t("installNudgeHowOther")}
        </p>
        <button
          type="button"
          onClick={() => {
            snoozeNudge();
            setShow(false);
          }}
          className="mt-2 flex min-h-11 items-center text-xs text-muted underline underline-offset-4 hover:text-ink"
        >
          {t("installNudgeLater")}
        </button>
      </div>
    </div>
  );
}
