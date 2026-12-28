# Sender records of the shop's mail

Belongs to step "Days before" of [switch-plan.md](../specs/001-nextjs-shop/switch-plan.md). The records are set on the owner's word. Real values stand only in the dashboards of the services and the DNS of the domain, never here. `<domain>` is the domain of the shop's email address.

## Who sends and who receives

| Who         | Does                                                                                                                       | From                                                                                                       | Answers go to                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Lettermint  | Every mail of the shop, on the route `outgoing`; a review request on `broadcast`. Lettermint gives every project these two | `EMAIL_FROM`, an address on the own domain: Lettermint refuses every other one. Without it `company.email` | `company.email`, or the customer's for a mail to the shop about a customer. The function `senderOf` decides |
| Brevo       | The newsletter and the mail that confirms a signup                                                                         | `nieuwsbrief@<domain>`                                                                                     | The address set at Brevo                                                                                    |
| The mailbox | What people write themselves, and everything that comes in                                                                 | The address of the shop                                                                                    |                                                                                                             |

## What stays

These records belong to the mailbox. Nobody changes or removes them.

| Record                       | Name                                 | Why                                                              |
| ---------------------------- | ------------------------------------ | ---------------------------------------------------------------- |
| MX                           | `<domain>`                           | Mail arrives in the normal mailbox                               |
| TXT with `v=spf1`            | `<domain>`                           | Lets the mailbox send. A domain has only one: never add a second |
| DKIM of the mailbox provider | `<its selector>._domainkey.<domain>` | Signs what people write                                          |

## How many mails

The shop stays on the free plan of Lettermint (C93): **300 mails a month**, for all routes together, without a limit per day and without paying for more ([prices](https://lettermint.co/pricing), [limits](https://lettermint.co/docs/platform/teams/spend-limits), read on 27 December 2026). Every receiver of a mail counts as one. The newsletter goes through Brevo and does not count.

`queueMessage` asks this for every mail, so nobody who queues one can forget it. The shop counts the mails of the last 31 days itself, from the stored messages, so it does not matter on which day a month starts at Lettermint. Which mail belongs to which part stands in `PART_OF_MAIL` of `packages/shared/src/mail-month.ts`.

| Part                                                                                            | At most in 31 days | When it is used up                                                                                                             |
| ----------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| About an order or a payment, to the customer and to the shop                                    | No limit           | These are never held back. The other parts leave at least 60 for them                                                          |
| About an account that exists: links, passwords, addresses, own data, also of staff              | 90                 | The page says that no mail can be sent now. A password and Google still work                                                   |
| Asked by strangers: links for a new account, forms, reviews, stock alerts, and their mail to us | 60                 | A form, review or alert is kept without a mail, and a dish that is back is told later. No link for a new account; Google works |
| Other mails to the shop and the staff: stock, points, services, faults, invitations             | 50                 | An alert that also goes to Telegram is not mailed any more. One that no chat gets still is                                     |
| The question for a review, the least urgent mail                                                | 40                 | It waits. When there is no room within 7 days after its moment, it is left out                                                 |
| All together                                                                                    | 240                | One warning. From here on only mails about orders go out, the four below, and alerts that no chat gets                         |

Four mails always go, and count in the 90: the password was changed, the email address was changed, the own data is ready, the own data is erased (`ALWAYS_MAILED`). They are about safety or a right.

Below the month stand limits of a day, so nobody uses up a part at once:

| Mails                                                    | At most in one day | Limit in the code                          |
| -------------------------------------------------------- | ------------------ | ------------------------------------------ |
| About an account that exists                             | 20                 | `LimitName.AccountMailTotal`               |
| To make a new account                                    | 10                 | `LimitName.NewAddressMailTotal`            |
| About forms                                              | 10                 | `LimitName.FormMailTotal`                  |
| Links that one visitor asks                              | 10                 | `LimitName.MagicLinkIpDay`                 |
| New addresses that one visitor fills in                  | 5                  | `LimitName.NewAddressMailIp`               |
| Links or passwords that one visitor asks for one address | 5 of each          | `MagicLinkEmail`, `LostPasswordIdentifier` |
| Reviews of one visitor                                   | 5                  | `LimitName.ProductReview`                  |
| Password links for one staff member                      | 5                  | `LimitName.StaffPasswordMail`              |

And in 31 days, for one person: 15 links and 15 passwords for one address (`MagicLinkEmailTotal`, `LostPasswordIdentifierTotal`), 5 changes of the address and 5 of the password (`EmailChange`, `PasswordChange`). So one known address or one account never uses up the 90.

When Lettermint takes no more mails, every mail waits in the shop and is tried again each hour, for 31 days. The owner hears it by Telegram and on the page "Status", once a day. Lettermint itself also mails the owner of its account at 50, 80 and 100 percent.

Mails that are sent with `mails send` count at Lettermint and not in the shop. Send only the few of the list below, not all kinds, in the month of the switch.

## What must be there

Copy names and values from the dashboard of the service. They differ per account.

| Service                    | Type                                                     | Name                                                                | Value                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lettermint, DKIM           | Two CNAME records                                        | `<prefix>1._domainkey.<domain>` and `<prefix>2._domainkey.<domain>` | From Lettermint. Keep both: it changes its keys between them                                                                                                      |
| Lettermint, return path    | CNAME                                                    | `lm-bounces.<domain>`                                               | From Lettermint. This makes SPF right for its mails, so the SPF record of the domain stays as it is                                                               |
| Brevo, owner of the domain | TXT                                                      | `<domain>`                                                          | From Brevo                                                                                                                                                        |
| Brevo, DKIM                | Two CNAME records, or one TXT record in an older account | From Brevo                                                          | From Brevo. When it is there already, leave it                                                                                                                    |
| DMARC, for all three       | One TXT record                                           | `_dmarc.<domain>`                                                   | `v=DMARC1; p=none` at least. A stricter policy that is there already stays. It never has `aspf=s`, because Lettermint sends with its own subdomain as return path |

Rules:

- One DMARC record and one SPF record per domain, never two.
- Add records, never replace the whole list.
- CNAME records point straight to the service, without a proxy in between.

Read on 26 December 2026: [Lettermint, domains](https://lettermint.co/docs/platform/domains/introduction), [Lettermint, SPF](https://lettermint.co/docs/platform/domains/spf), [Brevo, authenticate your domain](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC).

## What is checked, and when

| When                               | Check                                                                                                                                                                  | Good when                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Days before, before a change       | Write down every record of the domain                                                                                                                                  | The list is in the private folder of the switch                                           |
| Days before, after the change      | The state of the domain at Lettermint and Brevo                                                                                                                        | Both say verified                                                                         |
| Days before                        | One mail of each group (Bestellingen, Account, Meldingen aan de winkel) and one review request, sent with `mails send` to a staff address at Gmail, Outlook and iCloud | In the inbox, and its source says `pass` for SPF, DKIM and DMARC                          |
| Days before                        | An answer to one mail of each group                                                                                                                                    | It arrives in the mailbox. For a mail about a customer it goes to that customer's address |
| Days before                        | A mail that a person writes from the mailbox, and one that comes in from outside                                                                                       | Both arrive, with `pass` for DKIM                                                         |
| The evening, before the shop opens | One mail to the owner, and an answer to it                                                                                                                             | Both arrive                                                                               |
| The day after                      | An answer to a real confirmation, the reports of Lettermint, the blocked addresses                                                                                     | The answer is in the mailbox, and no address is blocked that should not be                |

## What the owner does

1. Fills in the email address of the shop under "Instellingen". Answers go there, and without it `senderOf` refuses.
2. Gives the word for the records.
