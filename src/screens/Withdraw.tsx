import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/Button";

/** The withdrawal page (Art. 11a of Directive 2011/83, § 356a BGB): no sign-in, one confirm button. */

const COPY = {
  de: {
    title: "Vertrag widerrufen",
    contract: "Vertrag: Fakundiae Pro",
    name: "Name",
    email: "E-Mail für die Bestätigung (am besten die deines Kontos)",
    ordered: "Bestellt am (freiwillig)",
    submit: "Widerruf bestätigen",
    done: (when: string) => `Dein Widerruf ist am ${when} Uhr eingegangen. Die Bestätigung geht an deine E-Mail-Adresse.`,
    missing: "Gib deinen Namen und eine gültige E-Mail-Adresse ein.",
    failed: "Das hat nicht geklappt. Schreib uns an joshua.briggs@fakundiae.com.",
  },
  en: {
    title: "Withdraw from contract",
    contract: "Contract: Fakundiae Pro",
    name: "Name",
    email: "Email for the confirmation (ideally your account’s)",
    ordered: "Ordered on (optional)",
    submit: "Confirm withdrawal",
    done: (when: string) => `We received your withdrawal on ${when}. The confirmation goes to your email address.`,
    missing: "Enter your name and a valid email address.",
    failed: "That didn’t work. Write to joshua.briggs@fakundiae.com.",
  },
};

const INPUT = "box-control h-cta w-full px-md text-base";

export function Withdraw() {
  const { lang } = useI18n();
  const c = COPY[lang];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [ordered, setOrdered] = useState("");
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
        body: JSON.stringify({ action: "withdraw", name, email, ordered, lang }),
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
        <p role="status" className="mt-md text-base leading-28 text-ink">
          {c.done(received)}
        </p>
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
          <label className="flex flex-col gap-sm text-sm font-medium text-ink">
            {c.ordered}
            <input className={INPUT} value={ordered} onChange={(e) => setOrdered(e.target.value)} />
          </label>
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
