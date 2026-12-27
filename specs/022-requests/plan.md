# Plan P22: Requests and Newsletter

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

## Summary

One workflow takes a form, one handles it. The site shows the forms with shadcn's parts and sends them through a Server Action; Medusa checks everything again. Staff work on one page in Medusa's dashboard. The newsletter is one small state machine around Brevo's own double sign-up, with one job for what still waits.

Read in the current code: `src/Forms`, `src/ThirdParty/Newsletter`, `src/Rest/NewsletterWebhookController.php`, `src/Admin/Action/Forms`, `src/Pages/Catering*.php`, `src/ThirdParty/Account/Sections/PreferencesSection.php`, `views/components/site-form*.twig`, `assets/scripts/components/form-place.ts`.

## What is used first

| Need | Used | Checked |
| --- | --- | --- |
| Fields, errors, buttons | shadcn Field, Input, Textarea, Calendar with Popover, Button, Spinner, Alert, Empty (P05) | [technical-direction.md](../001-nextjs-shop/technical-direction.md), "shadcn first" |
| Form state | react-hook-form with zod and Next.js Server Actions, which also work without scripts | research.md, section 3 |
| Spam check | `altcha` 3.9.2 in the browser, `altcha-lib` 2.10.0 on the server, the maker's own package (MIT, since 2024, 2,685,324 downloads in the past month, works on Bun 1 and up according to its README) | Read in both packages on 26 December 2026; both stand in research.md, section 5 |
| Staff page | Medusa's `DataTable`, `StatusBadge`, `CommandBar`, `usePrompt`, `Drawer`, `Toaster` from `@medusajs/ui` | Folders of `@medusajs/ui`; research.md, section 2, chose this page over Payload |
| Counting, locks, messages, jobs, alerts | `countAttempt` and `isReached` (P03), Medusa's locking, `queueMessage`, `raiseAlert`, `defineJob`, `listen`, `outside-copy.ts` (P04) | Their plans |
| Brevo | `@getbrevo/brevo` 6.5.0: `createDoiContact`, `createContact`, `getContactInfo`, `updateContact`, `deleteContact`, `removeContactFromList`, `getSmtpTemplates`, `createSmtpTemplate`, `updateSmtpTemplate` | Names read in its type files. Pattern: Medusa's Mailchimp guide |

## Own code, and why

| Own code | Reason |
| --- | --- |
| Boxes, assignee, read mark, repeated request | Medusa has no form requests; Payload's form builder does not check on the server and has no roles or log (research.md, section 2) |
| Judge that joins trap, proof and start | ALTCHA gives yes or no. That a failed check means "doubtful" and not "lost" is this shop's rule |
| States of a signup | Brevo sends the mail and knows who confirmed, but not who still waits after a fault, or on a day when the limit is reached |
| `RequestForm` and the start box | shadcn Field parts together, with the three lists of fields |

No own component replaces one that shadcn or Medusa has.

## Files

All under `shop/`.

```text
apps/web/src/
├── features/requests/
│   ├── index.ts                    what other features may use
│   ├── request-form.tsx            the form, for all three kinds
│   ├── request-field.tsx           one field by its kind
│   ├── request-thanks.tsx          thanks, with drawing
│   ├── request-start.tsx           date and people on the catering page
│   ├── newsletter-form.tsx         one line, for the footer
│   ├── spam-check.tsx              ALTCHA, not visible
│   ├── send-request.ts             Server Action
│   ├── texts.ts                    Dutch texts and problems
│   └── newsletter-result.tsx       the page after the link
├── app/(site)/nieuwsbrief/bevestigd/page.tsx
├── app/api/requests/challenge/route.ts, start/route.ts
└── blocks/form/                    config.ts, form.tsx, portions.tsx
apps/medusa/src/
├── workflows/requests/             take-request.ts, handle-request.ts, judge.ts, repeat.ts,
│                                   read-requests.ts, person-requests.ts, mails.ts
├── workflows/newsletter/           signup.ts, send-signup.ts, confirm-signup.ts, set-newsletter.ts,
│                                   opt-out.ts, update-contact.ts, forget-contact.ts, prepare-template.ts, states.ts
├── lib/brevo/                      client.ts, answers.ts
├── subscribers/brevo/              picked-up.ts
├── outside-copies/brevo.ts         what the job of P04 sends again
├── jobs/newsletter-signups.ts
├── api/store/shop/requests/        route.ts, challenge/route.ts, start/route.ts
├── api/store/shop/newsletter/      route.ts, confirm/route.ts
├── api/admin/shop/requests/        route.ts, many/route.ts, [id]/route.ts, [id]/read/route.ts
├── api/wp-json/mino/v1/newsletter/brevo/route.ts
├── api/rules/requests.ts           P03 made it empty for this part
└── admin/routes/aanvragen/         page.tsx, [id]/page.tsx, parts/, and i18n/requests.ts
tests/e2e/requests/
```

**The lead's work** (L008, L010, L011): in `proxy.ts` the way from `/?mino_nieuwsbrief=` to the page of the result; in `slots.tsx` the line for `newsletterForm`; `altcha` and `altcha-lib` in the two apps; the secret for ALTCHA in the environment.

## The three forms

The list of fields is one typed list per form in `packages/shared`: `RequestForms`, with `RequestInput`, `RequestForStaff`, `RequestAction` and `SignupState` ([shared-types.md](../001-nextjs-shop/contracts/shared-types.md)). Site, Medusa, dashboard, mail and Telegram read it, so a label or a check exists once.

| Form | `form_id` for statistics | Name in the answers | Label | Kind and check | Old number |
| --- | --- | --- | --- | --- | --- |
| `catering` "Cateringaanvraag" | 1 | `name` | Naam | Text, required, 200 characters | 1 |
| | | `phone` | Telefoon | Phone, required, same check as the checkout | 2 |
| | | `date` | Datum | Date `dd/mm/jjjj`, required, from tomorrow | 4 |
| | | `people` | Aantal personen | Whole number from 1, required | 6 |
| | | `wishes` | Wensen | Text field, may be empty, 5,000 characters, "Bijv. tijd, gerechten, allergieën" | 8 |
| | | Only in old requests | E-mailadres, Tijd ophalen, Gelegenheid, Privacy | Shown, never asked | 3, 5, 7, 9 |
| `contact` "Contact" | 2 | `name` | Naam | Text, required, 200 characters | 1 |
| | | `email` | E-mailadres | Email, required, 100 characters | 2 |
| | | `message` | Bericht | Text field, required, 5,000 characters | 4 |
| | | Only in old requests | Telefoon, Privacy | Shown, never asked | 3, 5 |
| `newsletter` "Nieuwsbrief" | 3 | `email` | E-mailadres, hidden label, "Je e-mailadres" | Email, required, 100 characters | 1 |

| Text | Dutch |
| --- | --- |
| Required | "<Label> is een verplicht veld." |
| Too long | "Gebruik maximaal <aantal> tekens."; email: "Dit e-mailadres is te lang. Gebruik een adres van maximaal 100 tekens." |
| Email, phone | "Vul een geldig e-mailadres in.", "Vul een geldig telefoonnummer in." |
| Number, date | "Vul een getal vanaf 1 in.", "Vul een datum in als dd/mm/jjjj.", "Kies een datum vanaf morgen." |
| Buttons | "Aanvraag versturen", "Versturen", "Aanmelden" |
| Under catering and contact | "We gebruiken je gegevens alleen om contact op te nemen. Zie ons privacybeleid.", with the link |
| Thanks | Catering: "Bedankt!", "We bellen je zo snel mogelijk.", drawing dinner. Contact: "Bedankt!", "We nemen zo snel mogelijk contact met je op.", drawing envelope |
| Thanks, newsletter | "Bijna klaar! Klik op de link in de e-mail die we je sturen. Sta je al op de lijst? Dan krijg je geen e-mail en hoef je niets te doen." |
| Newsletter that waits | "Je aanmelding is ontvangen. De e-mail met de link om hem te bevestigen komt later. Op een drukke dag is dat morgen." |
| Newsletter failed, cancelled | "Aanmelden is niet gelukt. Probeer het later opnieuw.", "Je aanmelding is niet verwerkt. Neem contact met ons op als je je wilt aanmelden." |

**Choosing the date.** The calendar opens on focus and click, except when the focus came because of a mistake, and shows the month of the date in the field, or of tomorrow. Below the field, above it when there is no room, and never over its label. Arrow down goes into it; arrows go a day or a week, Page Up and Page Down a month; Enter chooses and goes back to the field; Escape closes. Days before tomorrow are off, the earlier month too. A date can also be typed: the calendar follows it. On a phone the keyboard stays away. shadcn's Calendar has the keys and the grid; the field around it is a Popover.

The autofill names are `name`, `tel` and `email`; the date has none. The thanks get the focus and are read out by a screen reader.

## Taking a request

`take-request`, started by `POST /store/shop/requests` and `/newsletter`. The limit "Site form" is counted by P03 before it.

1. Check every field with the schema. Mistakes go back per field; nothing is saved.
2. Judge, table below.
3. Lock `request-sender:<form>:<key>`. The key is the cleaned email address, or the phone number as `+31...`, as a keyed hash.
4. Look for an earlier one, table "Repeated".
5. Doubtful newsletter entry: `countAttempt("doubtful_newsletter_entry")`. Reached: nothing is kept, the visitor reads the text of a signup that waits.
6. Write `form_request` with page and time, and `form_request_event`.
7. Queue the mails, table below, and raise the alert `request_new` for a new request that is not spam, in the same workflow. The alert goes only to the chats that chose this form. The mail to the shop is not part of the alert: it goes only through `queueMessage`, with its own key `request:<id>:<kind>`, and `request_new` writes no row for the mailbox, so nobody gets two mails.
8. After the workflow: `shop.request.received`, only for a new request that is not spam. Only the dashboard listens to it. For the newsletter: `signup`, only when the request is in the inbox.

| Judge, first match counts | Box |
| --- | --- |
| Trap field `mino_website` is filled in | `spam` |
| Valid ALTCHA proof: right signature, 3 seconds to 24 hours old, not used before | `active` |
| No proof, but this visitor's start was noted at least 3 seconds ago, and no answer holds a link (`http://`, `https://`, `www.`, `[url`, `<a `) | `active` |
| Everything else | `doubtful` |

**ALTCHA.** `GET /api/requests/challenge` on the site asks Medusa for a challenge (limit "Form start"). It is PBKDF2 with SHA-256, signed, valid for 24 hours, and holds the time it was made. The widget runs with `display: invisible`, `auto: onfocus` and Dutch as language, so the visitor sees nothing. The check starts when the first field gets the focus. If the form is sent sooner than 3.6 seconds after that, the button waits until then, as now, so a fast visitor or one with autofill never becomes doubtful. If the answer is still not ready 5 seconds after that, the form goes without it. A used proof is stored in Redis by its signature until it expires, so it counts once. The secret is an environment value.

**Without scripts.** A `noscript` image calls `GET /api/requests/start`, which notes the time for this visitor in Redis for 24 hours, under a hash of the address. This is how the current shop does it.

| Repeated | Rule |
| --- | --- |
| Catering, contact | Same form and sender, sent in the last 24 hours, same answers apart from email and phone |
| Newsletter | Same address, whenever it was sent |
| A valid new one against spam or trash | Not a repeat: a new request |
| A valid new one against a doubtful one | The old one moves to the inbox; no mail or alert again |
| More than one match | The one in the inbox, otherwise the newest |

| Mail (texts by P20) | When | Limits, counted in this order |
| --- | --- | --- |
| `shop_form_new` | Catering and contact, in the inbox | "Form mail total" |
| `shop_form_doubtful` | Catering and contact, doubtful | "Doubtful form mail", then "Form mail total" |
| `shop_form_newsletter` | Newsletter, in the inbox or doubtful. Off at the start, as today | "Form mail total" |
| `form_receipt` | In the inbox, with an email address, not the newsletter | "Form receipt" for the address, then "Form mail total" |

A limit that is reached skips the mail and leaves a line in `form_request_event`, so the request's page shows it.

## Handling

`handle-request`: a list of ids, an action, the revision per id, and for "assign" the person. Per request it takes the lock `request:<id>`, compares the revision, checks that the action is possible, writes, and gives a new revision. Another revision gives `changed_meanwhile`.

| Action | Label | Possible when | In bulk |
| --- | --- | --- | --- |
| `read`, `unread` | Markeer als gelezen, Markeer als ongelezen | In the inbox | Inbox, Ongelezen, Afgehandeld |
| `spam` | Markeer als spam | Inbox or doubtful | Inbox, Ongelezen, Afgehandeld, Te controleren |
| `trash` | Naar prullenbak | Not in the trash yet | All but Prullenbak |
| `restore` | Terug naar inbox | Not in the inbox | Te controleren, Spam, Prullenbak |
| `delete` | Definitief verwijderen | In the trash | Prullenbak |
| `assign`, `unassign` | Toewijzen, Toewijzing wissen | In the inbox; to a member of staff who is on; not the same one | No |
| `close`, `reopen` | Markeer als afgehandeld, Heropenen | In the inbox | No |

- Only the owner, with a confirmation that works once (`request.handle`), in the dashboard and in Telegram, through this one workflow.
- Opening a request marks it as read, for staff and owner, without a question. That is `POST /admin/shop/requests/:id/read`.
- `restore` of a newsletter request without a signup starts `signup`.
- `delete` removes the row, its events and a waiting signup. The action log keeps only the number.
- `closed_at` is written by `close` and emptied by `reopen`. Together with "last touched" it gives P29's clean-up the period of one year.

`readRequests` is the one way to read, for this page, Telegram (P17) and the command (P28): view, form, period (7, 30, 90 days or all), words, page. Words search the answers, name, email address, phone number in every way of writing, and the request's number. Every opening of one request writes a view in the action log (P03).

## The page "Aanvragen"

| Part | Holds |
| --- | --- |
| Views | Tabs with numbers: Inbox, Ongelezen, Afgehandeld, Te controleren, Spam, Prullenbak |
| Number of unread | Unread catering and contact in the inbox, plus everything doubtful. In the title of the page. Medusa's menu items take only a label, an icon, a place and a permission (read in `RouteConfig` of `@medusajs/admin-sdk` 2.25.5), so the number cannot stand in the menu |
| Table | 20 per page: Afzender, Formulier, Bericht (90 characters), Status, Toegewezen aan, Ingestuurd. Unread in bold and with a word for screen readers |
| Status | "Nog af te handelen", "Afgehandeld"; newsletter: "Aangemeld", "Wacht op klik in de e-mail", "Wordt verwerkt", "Aanmelden mislukt", "Geannuleerd" |
| Filters | Form, period, words. They stay in the address |
| One request | Every answer, page it came from, times, history with person, mail that was skipped. Buttons "Beantwoorden per e-mail", "Bellen", and the actions above |
| Empty, fault | "Er zijn geen aanvragen in dit overzicht." and "De aanvragen kunnen nu niet worden geladen." with a button to try again |

New requests appear by themselves through `useLive` (P04). Staff who are not the owner see no action buttons; the server refuses anyway.

## Newsletter

| State | Means | Goes to |
| --- | --- | --- |
| `pending` | Waits for its next attempt | `processing` |
| `processing` | One worker has it, for at most 120 seconds | All others |
| `confirming` | Brevo sent the mail with the link | `accepted`, `cancelled`, `pending` after a new signup |
| `accepted` | On the list | `cancelled`, `pending` after a new signup |
| `failed` | Refused by Brevo, or six attempts used | `pending`, by a new signup or by staff through the command |
| `cancelled` | Unsubscribed, erased, or the request left the inbox | `pending` after a new signup |

`send-signup`, under the lock `newsletter:<email_key>`:

1. Newsletter off, no key, no list or no template: wait 10 minutes. The daily total of 100 reached: wait 10 minutes. Neither uses an attempt.
2. Ask Brevo about the address. On the list and not blocked: `accepted`, no mail.
3. Unknown at Brevo and the address is confirmed in the shop already (only from the account): put on the list, `accepted`.
4. Otherwise count "Newsletter invite" (3 per address per day) and "Newsletter invite total" (100 per day), then `createDoiContact` with list, template and the way back to the shop. State `confirming`. A fourth time on one day sends nothing and also ends in `confirming`.
5. A fault: no answer, 408, 429 and 5xx are tried again after 1, 2, 4, 8 and 16 minutes, never earlier than Brevo asks. Any other answer, or six attempts: `failed`, with a line in Sentry without the address.

The first attempt runs right after the form, within the same request and at most 5 seconds, so the visitor reads the real result. The job `newsletter-signups` takes at most 50 that are due, every 5 minutes.

**The link.** `/?mino_nieuwsbrief=<code>`, as in the mails that are out now. `proxy.ts` sends it to the page `/nieuwsbrief/bevestigd/`. The code is stored as a hash in `one_time_link`, with the signup or the customer as subject. It has no end of its own and may be clicked again: the state decides what the page says. The page has `noindex`, the referrer rule `strict-origin` (with `no-referrer` a form without scripts sends no origin, and Next.js refuses it), is never cached and loads no measuring. `confirm-signup` puts the address on the list, sets `accepted`, switches the account's newsletter on with the time of consent, and removes an older refusal.

| Result | Page |
| --- | --- |
| Done | "Je bent aangemeld": "Leuk dat je erbij bent! Vanaf nu krijg je onze nieuwsbrief. Afmelden kan altijd, onderaan elke e-mail." |
| Failed | "Aanmelden niet gelukt": "Deze link is verlopen of al gebruikt. Meld je onderaan deze pagina opnieuw aan.", button "Opnieuw aanmelden" |
| All three | Title of the browser tab as the heading; breadcrumb "Home", "Nieuwsbrief"; the envelope as drawing |
| Brevo silent | "Even geduld": "We konden je aanmelding nu niet afronden. Klik over een paar minuten opnieuw op de link in de e-mail." |

**`set-newsletter`**, from the account (P14) with the customer: on follows steps 1 to 5 at once and answers `on`, `invited`, `busy` or `failed`. Off removes the choice, the consent, waiting signups and an open invitation first, then takes the address off Brevo's list. If Brevo refuses, a row in `outside_copy` (service `brevo`) lets the job `outside-copies` try again, and `opt_out_failed` is raised after 1 day and, for the last time, after 7.

**Another address.** When a customer with the newsletter on gets another address (P14: confirming it, "this was not me"; P21: a correction by staff), `move-newsletter-to-address` runs inside that workflow: the consent goes off, the old address is kept for an opt-out, and the new one gets a signup of the account. After the change both are sent at once, and the two jobs try again. So the new address follows the rule of every signup: on at once when the shop confirmed it and Brevo does not know it, else after a click. With the newsletter off nothing happens.

**From Brevo.** `POST /wp-json/mino/v1/newsletter/brevo?token=<secret>`: compared in constant time, 60 a minute, at most 64 kB and 500 events. Only `unsubscribe` does something: `opt-out` cancels signups, switches the account off, removes the consent and writes `message_refusal`. Wrong secret 401, storage fault 503 so Brevo sends it again, everything else 200.

**After a pickup.** `subscribers/brevo/picked-up.ts` on `shop.order.picked_up`: only a customer with an account, the newsletter on and a stored time of consent. It sends `FIRSTNAME`, `LAST_ORDER_AT` (day in Amsterdam) and `ORDER_COUNT` (orders picked up). An address Brevo does not know counts as done. The fingerprint in `outside_copy` prevents a second call; a fault is tried again by the job `outside-copies`. That job also looks for orders picked up in the last 7 days whose customer has the newsletter on and no row of that pickup, so an event that got lost is repaired.

**`outside-copies/brevo.ts`** is this part's one file for P04's job, made with `defineOutsideCopy`. It sends an open opt-out or contact update again after 5, 10, 20 and 40 minutes and then every hour, for at most 7 days. For an opt-out `opt_out_failed` is raised twice: once after 1 day, while the shop goes on, and when the row is closed after 7 days. Only the last one asks staff to take the address off the list by hand. An opt-out always goes before an update of the same address.

**The template.** `prepare-template` puts P20's mail `newsletter_confirm` with Brevo's `{{ params.DOIurl }}` in Brevo under the name of today, with the subject and the sender of today and the tag `optin`, and checks that Brevo accepted it as a double sign-up template. Its number is stored in `newsletter.brevoTemplateId`. It runs only by the command of P28, on the owner's word.

**Outside live** nothing goes to Brevo. The local shop asks the pretend Brevo of `infra/local/outside`, through `BREVO_API_ROOT`. In the mode `test` the newsletter is off (`mayLeave`, P01).

## For other parts

| Function | For |
| --- | --- |
| `NewsletterForm`, `RequestForm`, `RequestStart` from `features/requests` | Footer slot (P05), pages (P23) |
| `readRequests` (`workflows/requests/read-requests.ts`), `handle-request` | Telegram (P17), command (P28) |
| `set-newsletter` | Account (P14) |
| `findRequestsOfPerson`, `eraseRequestsOfPerson`, `forgetContact` | Finding, copying and erasing by email or phone (P21) |
| `send-signup`, `prepare-template` | Commands (P28) |

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `layout/_site-form.scss`, `shared/_form-card.scss` | P22-T004, T005 |
| `catering/_start.scss` | P22-T005 |
| `catering/_amounts.scss` | P22-T006 for the block, P23-T023 for the page |

## Limits and faults

| Fault | Handling |
| --- | --- |
| Medusa silent | The form keeps its values and shows the general sentence; Sentry gets no answers |
| Redis silent | A form goes through; the proof cannot be checked for a second use, so the request becomes doubtful. Mails about forms wait on "refuse", as in the inventory |
| Mail fails | `queueMessage` tries again (P04). The request stays visible in the dashboard |
| Brevo silent, full or refusing | Table above; "Status" (P28) shows how many wait and the last error |
| A crash after the request was saved and before the signup | The job looks for newsletter requests in the inbox without a signup, older than 5 minutes, and starts it |

## Personal data

Requests stay 1 year after closing (FR-071, P29). `newsletter_signup` keeps the address as long as its request. Logs, events and Sentry hold only numbers. The page a request came from is stored without its question part.

## Constitution check

- [x] Owner constraints: C1 (every current rule above has a task), C2 to C4 ("What is used first"), C5 (shadcn on the site, Medusa's parts in the dashboard), C6, C7 and C37 (tests are written, none run, nothing tried), C14 (one workflow for both channels), C20 (one year), C25, C27.
- [x] Customer data: "Personal data"; no address in this repository.
- [x] One source: fields, checks and labels once in `packages/shared`.
- [x] Not proven: that ALTCHA's invisible widget works in every supported browser and with a screen reader, and that a sent form without scripts gives the same page. Both are browser tests of the final round.

## Settled in the contracts

| Point | Answer |
| --- | --- |
| Shapes and values of a request | [shared-types.md](../001-nextjs-shop/contracts/shared-types.md) |
| Addresses for the challenge, the start and the confirmation | [store-api.md](../001-nextjs-shop/contracts/store-api.md#forms-newsletter-and-refusals) |
| Opening marks as read, for staff too | [admin-api.md](../001-nextjs-shop/contracts/admin-api.md#more-addresses) |
| Workflows and locks | [workflows.md](../001-nextjs-shop/contracts/workflows.md) |
| `/nieuwsbrief/bevestigd/`, and Brevo's address with its answers | [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md) |
| Fields of `newsletter_signup`; a `newsletter` link without an end | [data-model.md](../001-nextjs-shop/data-model.md#people) |
| Links of open signups from the old shop | [data-move.md](../001-nextjs-shop/contracts/data-move.md), row 12 |
| The mailbox gets queued messages and listens to nothing | [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) |
