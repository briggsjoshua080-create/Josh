# Pro subscription: what the legal pages already promise

The AGB, privacy notice and cookie page already describe the Pro subscription
(5,00 EUR/month, 50,00 EUR/year, 48-hour trial, Stripe Checkout). The
payment code (server/billing.ts, api/billing.ts, api/stripe-webhook.ts) exists on
the branch `claude/confident-lovelace-lo5af1` (cancel page, consent box and 18+ included). When it is built, it must do exactly the following, or the
pages must change in the same change (legal-pages rules 1, 5 and 6).

## 1. The owner's facts (src/legal/owner.ts)

Until a fact is filled in, the sentence that needs it is left out of the page
(nothing is shown as a gap). Fill in, then check `legalReady()`:

| Field | What to enter |
| --- | --- |
| `address` | Full postal address, one line |
| `business` | Legal form from the trade registration, e.g. "Einzelunternehmen" |
| `taxMode` | `"small"` (Kleinunternehmer, § 19 UStG) or `"vat"` |
| `vatId` | Only if `taxMode` is `"vat"` |
| `processorsConfirmed` | `true` once the data processing agreements are accepted with Vercel, Upstash, Resend, Anthropic and Stripe |
| `phone` | Optional |
| `region` | Optional: the Upstash region |

The payment feature must stay off while `legalReady()` is false.

## 2. What the code must do

1. **Hosted checkout.** Stripe Checkout (redirect). No Stripe script on our pages, so the CSP and the cookie page stay true.
2. **Order button.** The final button must make the payment obligation clear ("zahlungspflichtig bestellen" or an equally clear wording). Show price, term, renewal and cancellation terms before it.
3. **One consent checkbox** at checkout: accepts the AGB and the withdrawal notice, confirms age 18+, and asks that the service starts during the withdrawal period (Stripe `consent_collection.terms_of_service`; needs the AGB URL in the Stripe dashboard).
4. **Cancellation button.** A public page at `/kuendigen` reachable from every page (footer), without sign-in: email field, then a confirm button, then a confirmation email with date, time and end of contract. No discount or "pause" offers on it. The AGB name this page and this wording ("Verträge hier kündigen").
5. **Trial reminder.** Stripe sends an email before the trial ends (Stripe dashboard, subscriptions emails). The AGB promise it.
6. **Account deletion.** Deleting an account must also delete the stored subscription record and the Stripe customer link (`fk:sub:*`, `fk:cust:*`). The privacy notice promises this. A running subscription must be ended first.
7. **Data stored from Stripe:** only customer number, status, plan, trial end, period end, cancel flag. Nothing about cards.
8. **Minimum age 18** for buying Pro.
9. **Tests:** remove the "ships no payment library" ban in `tests/legal/legal.test.ts` (it is there because no payment code exists), and keep the price test pinned to `PRO_PRICES` in `owner.ts`.

10. **Withdrawal button** at `/widerrufen` (built). On each "PRÜFEN: Widerruf" mail:
    check the 14 days, end the subscription in Stripe now, refund within 14 days.
11. **Webhook** needs `RESEND_API_KEY` (and `MAIL_FROM`) to send the contract confirmation.

## 3. Stripe dashboard (owner, in this order)

1. Activate the account (business details, bank account).
2. Settings, Public details: business name, support email, AGB URL `https://www.fakundiae.com/agb`.
3. Settings, Billing, Subscriptions and emails: turn on the free-trial reminder email and the receipts.
4. Create the two prices (monthly, yearly) matching `PRO_PRICES`.
5. Tax: Kleinunternehmer needs no Stripe Tax; with VAT, set up Stripe Tax.
6. Data processing agreement: accepted in Settings, Compliance (then set `processorsConfirmed`).

## 4. Before launch

Have a lawyer read the AGB and the withdrawal notice once. The texts follow the
statutory model wording but are not legal advice.

## 5. Open before go-live

- A lawyer checks the order button: in subscription mode Stripe's button cannot say "zahlungspflichtig bestellen".
- The preview shares the live Upstash database. Delete the test keys (`fk:sub:*`, `fk:cus:*`, `fk:cusmail:*`) before switching to the live Stripe key.
