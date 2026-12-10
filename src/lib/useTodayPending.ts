import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, todayISO } from "@/lib/db";
import { draftResumable, loadDraft, subscribeDraft } from "@/lib/draft";
import { useToday } from "@/lib/useToday";

/**
 * True while there is something to do on Today: the daily challenge is not
 * done yet, or an unfinished take is waiting. Drives the dot on the Today tab;
 * it clears by itself the moment the challenge is completed.
 *
 * Reads only today's rows through the dateISO index (HeaderStats' lesson:
 * scanning every session on each write is expensive on an app-wide query).
 */
export function useTodayPending(): boolean {
  const today = useToday();
  const dailyDone = useLiveQuery(
    async () => (await db.sessions.where("dateISO").equals(todayISO()).filter((s) => s.kind === "daily").count()) > 0,
    [today],
    true, // until the first answer, assume done: no dot flashing on launch
  );
  const [draft, setDraft] = useState(loadDraft);
  useEffect(() => subscribeDraft(() => setDraft(loadDraft())), []);
  return !dailyDone || (draft !== null && draftResumable(draft));
}
