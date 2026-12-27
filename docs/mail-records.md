# Sender records of the shop's mail

Belongs to step "Days before" of [switch-plan.md](../specs/001-nextjs-shop/switch-plan.md). The records are set on the owner's word. Real values stand only in the dashboards of the services and the DNS of the domain, never here. `<domain>` is the domain of the shop's email address.

## Who sends and who receives

| Who         | Does                                                                                  | From                                     | Answers go to                                                                                                |
| ----------- | ------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Lettermint  | Every mail of the shop, on the route `transactional`; a review request on `broadcast` | The address of the shop, `company.email` | The same address, or the customer's for a mail to the shop about a customer. The function `senderOf` decides |
| Brevo       | The newsletter and the mail that confirms a signup                                    | `nieuwsbrief@<domain>`                   | The address set at Brevo                                                                                     |
| The mailbox | What people write themselves, and everything that comes in                            | The address of the shop                  |                                                                                                              |

## What stays

These records belong to the mailbox. Nobody changes or removes them.

| Record                       | Name                                 | Why                                                              |
| ---------------------------- | ------------------------------------ | ---------------------------------------------------------------- |
| MX                           | `<domain>`                           | Mail arrives in the normal mailbox                               |
| TXT with `v=spf1`            | `<domain>`                           | Lets the mailbox send. A domain has only one: never add a second |
| DKIM of the mailbox provider | `<its selector>._domainkey.<domain>` | Signs what people write                                          |

## How many mails

| Mails                         | At most in one day | Limit in the code               |
| ----------------------------- | ------------------ | ------------------------------- |
| About an account that exists  | 2000               | `LimitName.AccountMailTotal`    |
| To make a new account         | 300                | `LimitName.NewAddressMailTotal` |
| About orders, and to the shop | No limit           | The shop never holds these back |

So the plan at Lettermint must allow **2300 mails in one day on top of the mails about orders**. Lettermint counts per month, all routes together, and has no limit per day ([prices](https://lettermint.co/pricing), read on 27 December 2026):

- The free plan stops at 300 mails a month. It is too small: one day of sign-in links would use it up, and then no order mail goes out.
- A paid plan starts at 10,000 mails a month and goes on above it, for a price per 1000 mails. More than four such full days in one month go above it.
- **A spend limit there pauses all mails when it is reached, also those about orders.** Leave it off, or set it far above a month of full days: about 69,000 mails for accounts.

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

1. Fills in the email address of the shop under "Instellingen". Without it `senderOf` refuses, so no mail leaves without a sender.
2. Gives the word for the records.
