import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/Button";

/** The cancel page required by § 312k BGB: no sign-in, no offers, one confirm button. */

const COPY = {
  de: {
    title: "Verträge hier kündigen",
    contract: "Vertrag: Fakundiae Pro",
    name: "Name",
    email: "E-Mail-Adresse deines Kontos",
    kind: "Art der Kündigung",
    ordinary: "Zum nächstmöglichen Zeitpunkt",
    important: "Sofort, aus wichtigem Grund",
    reason: "Grund",
    submit: "Jetzt kündigen",
    done: (when: string) => `Deine Kündigung ist am ${when} Uhr eingegangen. Die Bestätigung geht an deine E-Mail-Adresse.`,
    save: "Bestätigung speichern oder drucken",
    missing: "Gib deinen Namen und eine gültige E-Mail-Adresse ein.",
    failed: "Das hat nicht geklappt. Schreib uns an joshua.briggs@fakundiae.com.",
  },
  en: {
    title: "Cancel contracts here",
    contract: "Contract: Fakundiae Pro",
    name: "Name",
    email: "Your account’s email address",
    kind: "Type of cancellation",
    ordinary: "At the earliest possible date",
    important: "Immediately, for good cause",
    reason: "Reason",
    submit: "Cancel now",
    done: (when: string) => `We received your cancellation on ${when}. The confirmation goes to your email address.`,
    save: "Save or print confirmation",
    missing: "Enter your name and a valid email address.",
    failed: "That didn’t work. Write to joshua.briggs@fakundiae.com.",
  },
};

const INPUT = "box-control h-cta w-full px-md text-base";

export function Cancel() {
  const { lang } = useI18n();
  const c = COPY[lang];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState<"ordinary" | "important">("ordinary");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [received, setReceived] = useState("");

  useEffect(() => {
    document.title = `${c.title} — Fakundiae`;
  }, [c.title]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(c.missing);
    setBusy(true);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cancel", name, email, kind, reason, lang }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { received: string };
      setReceived(
        new Date(data.received).toLocaleString(lang === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeStyle: "short" }),
      );
    } catch {
      setError(c.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="max-w-(--container-sm)">
      <h1 className="text-2xl font-semibold text-ink">{c.title}</h1>
      {received ? (
        <>
          <p role="status" className="mt-md text-base leading-28 text-ink">
            {c.done(received)}
          </p>
          <p className="mt-sm text-base text-muted">
            {c.contract} · {name} · {email} · {kind === "important" ? c.important : c.ordinary}
          </p>
          <Button variant="ghost" className="mt-lg" onClick={() => window.print()}>
            {c.save}
          </Button>
        </>
      ) : (
        <form onSubmit={submit} noValidate className="mt-md flex flex-col gap-md">
          <p className="text-base text-muted">{c.contract}</p>
          <label className="flex flex-col gap-sm text-sm font-medium text-ink">
            {c.name}
            <input className={INPUT} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="flex flex-col gap-sm text-sm font-medium text-ink">
            {c.email}
            <input className={INPUT} type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <fieldset className="flex flex-col">
            <legend className="mb-xs text-sm font-medium text-ink">{c.kind}</legend>
            {(["ordinary", "important"] as const).map((k) => (
              <label key={k} className="flex min-h-tap cursor-pointer items-center gap-ms text-base text-ink">
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="h-md w-md accent-patina" />
                {c[k]}
              </label>
            ))}
          </fieldset>
          {kind === "important" && (
            <label className="flex flex-col gap-sm text-sm font-medium text-ink">
              {c.reason}
              <textarea className="box-control w-full px-md py-ms text-base" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          {error && (
            <p role="alert" className="rounded-(--radius-control) bg-bad/10 px-md py-ms text-sm text-bad">
              {error}
            </p>
          )}
          <Button type="submit" variant="patina" size="lg" loading={busy}>
            {c.submit}
          </Button>
        </form>
      )}
    </article>
  );
}
