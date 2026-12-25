# Legal check of Fakundiae, including the Pro preview (25 December 2026)

Checked: the code of branch `claude/confident-lovelace-lo5af1` (Pro preview).
This is not legal advice and not a lawyer's sign-off.

How sure: **[law]** checked against the official EU text on eur-lex.europa.eu.
**[secondary]** law-firm or vendor pages only. **[unchecked]** my own knowledge.
The German law site (gesetze-im-internet.de) could not be reached, so no German
statute wording was verified directly.

## Fix before Pro goes on sale

1. **No withdrawal button.** Needed: "Vertrag widerrufen", then "Widerruf bestätigen",
   with an emailed receipt showing content, date and time. The withdrawal notice
   must then mention it. [law: Directive 2023/2673 Art. 11a; secondary: § 356a BGB,
   in force 19 June 2026]
2. **Order button does not say you pay.** Paywall buttons say "50 € im Jahr" and
   Stripe's page says "Subscribe" or "Start trial". Without wording like
   "zahlungspflichtig bestellen" the customer is not bound. Likely fix: an own
   last step with price, term, renewal, cancellation and that button. A lawyer
   should confirm this works with Stripe's page after it. [law: Directive 2011/83
   Art. 8(2); secondary: § 312j BGB, OLG Düsseldorf 20 UKl 4/23]
3. **No contract confirmation email.** The terms promise one; the code sends none.
   It must contain the terms, withdrawal notice and model form. [law: Art. 8(7)]
4. **Landing page says "no subscription".** The FAQ ("Kostet es etwas?") and
   "Kostenlos." stay unchanged when Pro is on, which would be misleading.
5. **`legalReady()` is never checked** by checkout, although BILLING_LAUNCH.md
   says Pro must stay off while it is false.
6. **No telephone number** (`OWNER.phone` is empty). [secondary/unchecked: needed
   for consumer sales; courts differ for the withdrawal notice]

## Fix now (live site)

7. **Data processing agreements not confirmed** (Vercel, Upstash, Resend,
   Anthropic). `processorsConfirmed` is false.
8. **Gmail.** Customer mail goes to a free Gmail box. As far as I know a free
   account has no processing agreement; a mailbox that offers one is safer.
   [unchecked]

## Corrected in the texts on this branch

- Privacy: added contact by email and Gmail; what the cancel form collects and
  where the copy goes; the payment and cancellation counters; sign-in tokens of
  other devices surviving account deletion.
- Cookies: removed `fakundiae.pro`, an entry the app never stores; "Reset data"
  now described as it behaves.

## Ask a lawyer

- Do spoken answers about health or politics need separate consent (Art. 9 GDPR)?
- Accounts from age 16 without parental consent.
- Consent box: does it cover paying pro rata after withdrawal (§ 357a BGB)?
- The liability clause.
- Licence notices for the fonts and libraries are not shipped with the app.

## Owner settings

- Stripe: turn on the trial reminder. For a 48-hour trial Stripe sends it as soon
  as the trial starts. Sandboxes send none. [Stripe docs]
- Check trade registration and Finanzamt registration.
