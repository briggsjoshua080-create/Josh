# Legal check of Fakundiae, including the Pro preview (25 December 2026)

Checked: the code of branch `claude/confident-lovelace-lo5af1` (Pro preview). The findings
numbered 1 to 5 were built afterwards on the same branch.
This is not legal advice and not a lawyer's sign-off.

How sure: **[law]** checked against the official EU text on eur-lex.europa.eu.
**[secondary]** law-firm or vendor pages only. **[unchecked]** my own knowledge.
The German law site (gesetze-im-internet.de) could not be reached, so no German
statute wording was verified directly.

## Built on the preview branch, to be tested

1. Withdrawal button: "Vertrag widerrufen" in the footer, `/widerrufen`, receipt by email.
   It switches renewal off; **you end the subscription and refund by hand** within
   14 days (the mail to you says "PRÜFEN").
2. Order step with price, terms of renewal and "Zahlungspflichtig bestellen".
   A lawyer should still check it together with Stripe's page that follows.
3. Contract confirmation email with the terms, withdrawal notice and model form.
4. Landing page no longer says "no subscription" when Pro is on.
5. With a live Stripe key, checkout is refused while `legalReady()` is false.

## Still open before Pro goes on sale

6. **No telephone number** (`OWNER.phone` is empty). Once filled in, it appears in the
   legal notice and the withdrawal notice. [secondary/unchecked]
- Test one purchase, one cancellation and one withdrawal on the preview with Stripe
  test mode and real email delivery. None of this was run against Stripe or Resend.

## Fix now (live site)

7. **Data processing agreements not confirmed** (Vercel, Upstash, Resend,
   Anthropic). `processorsConfirmed` is false.
8. **Mailbox.** Now `joshua.briggs@fakundiae.com` at Zoho (EU) on this branch; the
   live site still shows the old Gmail address. Open: Zoho's Data Processing Addendum.

## Corrected in the texts on this branch

- Privacy: added contact by email and the mailbox provider; what the cancel form collects and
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
