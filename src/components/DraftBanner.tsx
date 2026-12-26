import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { todayISO } from "@/lib/db";
import { saveTake } from "@/lib/take";
import {
  clearDraft,
  draftResumable,
  draftWordCount,
  loadDraft,
  subscribeDraft,
  type TakeDraft,
} from "@/lib/draft";
import { Button } from "./Button";
import { Icon } from "./Icon";

/** The coach needs this many words, the same minimum Finish enforces. */
const MIN_WORDS = 10;

/**
 * "You have an unfinished take." A Home Screen app always relaunches at "/",
 * so after iOS kills it (or the battery dies) this is the only way back to a
 * take that was cut off. Lives in the app shell so it shows wherever the user
 * lands, and is hidden on the recorder itself, which restores the take on its
 * own.
 */
export function DraftBanner() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<TakeDraft | null>(loadDraft);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => subscribeDraft(() => setDraft(loadDraft())), []);

  if (!draft) return null;

  const words = draftWordCount(draft);
  // Resume only where the recorder will actually pick it up again: same
  // language, recent, and (for the daily challenge, whose pick is per date)
  // recorded today.
  const resumable =
    draft.lang === lang &&
    draftResumable(draft) &&
    (draft.kind === "scenario" || todayISO(new Date(draft.savedAt)) === todayISO());
  const resumeHref =
    draft.kind === "daily"
      ? "/session?kind=daily"
      : `/session?kind=scenario&id=${encodeURIComponent(draft.refId)}`;
  const analysable = words >= MIN_WORDS;

  async function analyse() {
    if (!draft) return;
    setBusy(true);
    setFailed(false);
    try {
      // Ended when the draft was last written: the take is credited to the
      // day it was spoken, not the day it was recovered.
      const id = await saveTake(draft, draft.savedAt);
      clearDraft();
      navigate(`/feedback/${id}?fresh=1`);
    } catch (err) {
      console.error("DraftBanner: failed to save the unfinished take", err);
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="snap-section box mb-md flex flex-col gap-sm p-md" role="status" data-testid="draft-banner">
      <div className="flex items-start gap-sm">
        <Icon name="mic" size={16} className="mt-xs shrink-0 text-accent" />
        <div className="min-w-0">
          <p className="text-base font-medium text-ink">
            {words === 1 ? t("draftFoundOne") : t("draftFound", { n: words })}
          </p>
          <p className="mt-xs truncate text-xs text-muted">{draft.promptTitle}</p>
        </div>
      </div>
      {!analysable && !resumable && <p className="text-xs text-muted">{t("draftTooShort")}</p>}
      {failed && (
        <p role="alert" className="text-xs text-bad">
          {t("draftSaveFailed")}
        </p>
      )}
      <div className="flex flex-wrap gap-sm">
        {resumable && (
          <Button variant="patina" disabled={busy} onClick={() => navigate(resumeHref)}>
            {t("draftResume")}
          </Button>
        )}
        {analysable && (
          <Button variant={resumable ? "ghost" : "gold"} loading={busy} onClick={analyse}>
            {t("draftAnalyse")}
          </Button>
        )}
        <Button variant="ghost" disabled={busy} onClick={clearDraft}>
          {t("discard")}
        </Button>
      </div>
    </div>
  );
}
