# Limits that count in the work

Most limits count by address: they stand in the row of `api/rules/<part>.ts`, and `apply.ts` does the rest. The limits below are counted by the part that does the work, because the address alone does not tell enough.

`countAttempt(name, subject)` counts one try and answers `{ allowed, waitSeconds }`. `isReached(name, subject)` only looks. Leave out the subject where the table says "Everybody together". The counter makes a keyed hash of the subject, so give it as it is; an email address in small letters. When Redis is away the answer follows the column "Without counter" of `LIMITS`: never decide that yourself.

`giveBackAttempt(name, subject)` takes one try back when the work was undone.

| Limit                     | Part                                             | Subject                                                                | Before which step                                                                                                                                              |
| ------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FormMailTotal`           | P22, `workflows/requests/mails.ts`               | Everybody together                                                     | Before a mail about a form is queued: `shop_form_new`, `shop_form_doubtful`, `shop_form_newsletter` and `form_receipt`. As the last of the limits of that mail |
| `DoubtfulFormMail`        | P22, `workflows/requests/mails.ts`               | Everybody together                                                     | Before `shop_form_doubtful` is queued, before `FormMailTotal`                                                                                                  |
| `DoubtfulNewsletterEntry` | P22, `workflows/requests/take-request.ts`        | Everybody together                                                     | Before a doubtful signup is saved. Reached: nothing is kept, and the visitor reads the text of a signup that waits                                             |
| `FormReceipt`             | P22, `workflows/requests/mails.ts`               | Email address of the sender                                            | Before `form_receipt` is queued, before `FormMailTotal`                                                                                                        |
| `NewsletterInvite`        | P22, `workflows/newsletter/send-signup.ts`       | Email address                                                          | Before Brevo is asked for a confirmation mail, before `NewsletterInviteTotal`                                                                                  |
| `NewsletterInviteTotal`   | P22, `workflows/newsletter/send-signup.ts`       | Everybody together                                                     | Before Brevo is asked for a confirmation mail                                                                                                                  |
| `NewsletterInvite`        | P11, `workflows/menu/ask-stock-alert.ts`         | `stock_alert\|<email address>`, so it counts apart from the newsletter | Before the mail that asks to confirm a stock alert. Reached: the wish stays, no mail goes out, and the page says the same                                      |
| `AccountMailTotal`        | P14                                              | Everybody together                                                     | Before a mail about an account is queued. Never for a mail about an order                                                                                      |
| `RegisterIp`              | P14, `finish-sign-in`                            | Visitor, from `readVisitor(request, rule address)`                     | Before `createCustomerAccountWorkflow`, whichever way the account is made. For staff it counts by address                                                      |
| `StaffPasswordMail`       | P28, `workflows/staff/may-send-password-link.ts` | Id of the staff member                                                 | Before a password link is queued for them                                                                                                                      |
| `AdminInteraction`        | P17, `telegram/access.ts`                        | `<staff id>\|telegram\|<command or button>`                            | After `readTelegramPerson`, before a command or button runs. In the dashboard it counts by address                                                             |
| `AdminPersonalData`       | P17, `telegram/access.ts`                        | `<staff id>\|telegram\|<screen>`                                       | Before a screen with personal data is read. In the dashboard it counts by address                                                                              |

## Addresses that count nothing

Every change under `/admin/shop` counts under `AdminInteraction` by itself, except the work of a busy evening: that counts under `CounterWork`, and its pages under `CounterView`, so nobody at the counter meets a limit. The lists stand in `apply.ts` and, for Telegram, in `telegram/access.ts`. An address that is asked with `POST` but only calculates or shows a preview gets `limit: []` in its rule. Without that, looking uses up the 10 changes per minute of the same action.

## On the site

The site counts these three itself, on the same Redis and with the same table `LIMITS` of `@minomarkt/shared/limits`. It cannot call the functions of this folder.

| Limit          | Part                          | Subject | Before which step                                                     |
| -------------- | ----------------------------- | ------- | --------------------------------------------------------------------- |
| `MenuFiles`    | P24, `/menu-bestanden/<file>` | Visitor | Before the render service is asked for a file                         |
| `ErrorReports` | P29, `POST /monitoring`       | Visitor | Before a report goes to Sentry                                        |
| `PagePassword` | P06, `openPage`               | Visitor | Look before the password is compared, and count only when it is wrong |

The visitor is the last address in `x-forwarded-for`, whole for IPv4 and its first 64 bits for IPv6.
