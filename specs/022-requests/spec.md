# P22 Requests and Newsletter

## What this part does

For visitors: the catering form, the contact form and the newsletter form, with a clear message for every mistake and nothing typed lost. For staff: the page "Aanvragen" in Medusa's dashboard, where everyone reads and the owner handles. For the newsletter: signing up with a click in an email, the switch in the account, unsubscribing on both sides, and the customer's data at Brevo kept up to date with their consent.

The newsletter itself is written and sent in Brevo. That does not change.

## Scenarios

### 1. A visitor sends a form

1. **Given** the catering form, **When** it is shown, **Then** it asks name, phone, date from tomorrow, number of people, and wishes that may stay empty. It does not ask an email address.
2. **Given** the contact form, **When** it is shown, **Then** it asks name, email address and message.
3. **Given** a form with a mistake, **When** it is sent, **Then** each wrong field says what is wrong, the first one gets the focus, and everything typed is still there.
4. **Given** a date of today or earlier, **When** the catering form is sent, **Then** the field says "Kies een datum vanaf morgen."
5. **Given** a valid catering request, **When** it is sent, **Then** the visitor reads "Bedankt! We bellen je zo snel mogelijk.", staff see it in the dashboard, the mailbox gets a mail, and the chats that are set for this form get a message.
6. **Given** a valid contact message, **When** it is sent, **Then** the visitor reads "Bedankt! We nemen zo snel mogelijk contact met je op." and gets a receipt by email, at most one per address per day.
7. **Given** the shop system does not answer, **When** a form is sent, **Then** the visitor reads "Versturen is niet gelukt. Probeer het opnieuw of bel ons." and keeps what was typed.
8. **Given** a browser without scripts, **When** a form is filled in and sent, **Then** it works, with the same checks and the same texts.
9. **Given** the start box on the catering page, **When** a date and a number of people are filled in and sent, **Then** the page moves to the form with both already filled in.

### 2. Spam

1. **Given** the hidden trap field is filled in, **When** the form arrives, **Then** the request goes to spam, nobody gets a message, and the sender reads the normal thanks.
2. **Given** a form that Cloudflare Turnstile did not prove (no token, a refused one, or Cloudflare out of reach), **When** it arrives, **Then** it is kept under "Te controleren". The shop gets a mail that says so, the sender gets no receipt. The sender reads the normal thanks; for the newsletter the text of a signup that waits.
3. **Given** the same token is sent a second time, **When** it arrives, **Then** it does not count as a proof.
4. **Given** Turnstile is on and a browser without scripts, **When** a form is sent, **Then** it is kept under "Te controleren", because it has no token. Without the keys of Turnstile every form with an empty trap goes to the inbox.
5. **Given** more than 5 sent forms of one kind in 15 minutes from one visitor, **When** the next one is sent, **Then** it is refused with "Te veel aanvragen. Probeer het later opnieuw.", and everything typed stays.

**The captcha** (C103). Cloudflare Turnstile in managed mode, shown only when Cloudflare wants a click, stands on: signing up and in with a link or a password, asking for a new password, the newsletter, the catering and contact forms, reviews and the stock alert. Never on the checkout, the payment, the cart or a screen of staff; the newsletter in the footer of the checkout is a link to the form on the home page. The site asks `siteverify` and compares the host of `SITE_ADDRESS` and the action of the form. When Cloudflare is out of reach, the four forms above are kept as doubtful; signing in, a new password, a review and a stock alert go on, under their limits. A missing or refused token is refused there. `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`: both or neither, without them nothing is asked.

### 3. A repeated request

1. **Given** the same person sent the same catering or contact answers within 24 hours, **When** it arrives again, **Then** the first one stays, no second mail or alert goes out, and the visitor reads the normal thanks.
2. **Given** the first one was doubtful and the second one has a valid proof, **When** the second one arrives, **Then** the first one moves to the inbox.
3. **Given** the first one is in spam or in the trash and the second one has a valid proof, **When** it arrives, **Then** it is kept as a new request.
4. **Given** an email address that signed up for the newsletter before, **When** it signs up again, **Then** there is still one request, and the signup starts again.

### 4. Staff handle requests

1. **Given** the page "Aanvragen", **When** a staff member opens it, **Then** they see the inbox with sender, form, start of the message, state and time, and unread ones stand out. Six views each show a number: Inbox, Ongelezen, Afgehandeld, Te controleren, Spam, Prullenbak.
2. **Given** an unread request, **When** someone opens it, **Then** it counts as read from then on.
3. **Given** a request, **When** the owner assigns it to a member of staff, clears that, closes it or opens it again, **Then** the state shows at once in the dashboard and in Telegram, with who did it and when.
4. **Given** a request in spam or in the trash, **When** the owner chooses "Terug naar inbox", **Then** it is in the inbox again. A doubtful newsletter signup that is approved this way gets its confirmation mail.
5. **Given** a request in the trash, **When** the owner chooses "Definitief verwijderen" and confirms, **Then** it is gone and cannot come back.
6. **Given** a staff member who is not the owner, **When** they try any change, **Then** it is refused and written in the action log.
7. **Given** two people change the same request, **When** the second one presses, **Then** they read that it was changed in the meantime, and see the present state.
8. **Given** several chosen requests, **When** the owner starts one action for all, **Then** the ones for which it is possible change, and the page says how many did and which did not.
9. **Given** a word, a number, a name, an email address or a phone number, **When** staff search, **Then** the matching requests show, together with the filters on form and period.

### 5. Newsletter

1. **Given** an address that is not on the list, **When** it is sent in, **Then** the visitor reads that a mail with a link follows, and no newsletter goes to it before the link is clicked.
2. **Given** an address that is on the list already, **When** it is sent in, **Then** the visitor reads the same text and gets no mail, so nobody can test who is on the list.
3. **Given** the link in the mail, **When** it is clicked, **Then** the page says "Je bent aangemeld". Clicked again it says the same. If the address belongs to an account, the switch in that account is on too.
4. **Given** a link that is wrong or whose signup was cancelled, **When** it is opened, **Then** the page says "Aanmelden niet gelukt" with a button to the form.
5. **Given** Brevo does not answer, **When** someone signs up or clicks the link, **Then** the visitor reads what to do, and the signup is tried again by itself.
6. **Given** 100 confirmation mails went out today, **When** another person signs up, **Then** they read that the mail comes at another moment, "op een drukke dag is dat morgen", and it is sent then.
7. **Given** a customer with a confirmed email address, **When** they switch the newsletter on in the account, **Then** they are on the list at once, unless they unsubscribed at Brevo before: then they get the mail with the link.
8. **Given** a customer switches it off, **When** Brevo cannot be reached, **Then** the shop remembers the choice at once, tries again for 7 days, and tells the shop's mailbox after 1 day. After 7 days the mailbox gets the alert to remove the address by hand. Telegram gets it too when the owner switched that on.
9. **Given** someone unsubscribes in a newsletter, **When** Brevo tells the shop, **Then** the switch in the account goes off, the consent is removed and a waiting signup is cancelled.
10. **Given** a customer with the newsletter on and a stored moment of consent, **When** their order is picked up, **Then** Brevo gets their first name, the day of the last order and the number of orders. Without consent nothing is sent.

### 6. The owner's page block

1. **Given** the block "Formulier", **When** the owner chooses a form, a title and a text, **Then** the page shows that form with them. With "Anker" filled in, a link can lead straight to it.
2. **Given** the fields under "Hoeveel eten", **When** up to three dishes with a name and advice are filled in, **Then** they stand above the form with the photo of each dish and the link to the chosen article. A dish that is no longer sold leaves its place out; without dishes the whole part stays away.

## Edge cases

- The same person sends two forms at the same second: one lock per form and sender, so there is one request.
- A counter for limits cannot be reached: a form still goes through, a mail does not (the numbers and this choice are in the inventory). The request itself is always kept and visible.
- A sender who left an address and got no receipt: the history of the request says so, and why when it is a limit. That is also so when the request is doubtful, when the owner switched that mail off, and when the mail could not be delivered, which staff may hear only later.
- More than 10 form mails or 3 doubtful ones on one day, or the mails of the month are used up: the request is kept, the mail is not sent, and the page "Aanvragen" still shows and counts it.
- A member of staff who is assigned to a request is removed: the request shows the name with "geen toegang meer" and can be assigned again.
- An old request holds answers the forms no longer ask (email, pickup time, occasion, phone, privacy): each shows under its own name.
- A person asks to erase their data and sent only a catering request: it is found by phone number, because that form has no email address.
- Brevo sends an event about an address the shop does not know: nothing changes, the answer is 200.
- The list in the settings changes while signups wait: a signup that was already offered to another list ends as failed and is shown, instead of putting someone on a list they did not choose.
- The clock changes: "from tomorrow" follows the date in Europe/Amsterdam.

## Own code, and why

| Own code                                     | Reason                                                                                                                     |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Boxes, assignee, read mark, repeated request | Medusa has no form requests; Payload's form builder does not check on the server and has no roles or log                   |
| Judge that joins trap and proof              | Turnstile gives yes or no. That a failed check means "doubtful" and not "lost" is this shop's rule                         |
| States of a signup                           | Brevo sends the mail and knows who confirmed, but not who still waits after a fault, or on a day when the limit is reached |
| `RequestForm` and the start box              | shadcn Field parts together, with the three lists of fields                                                                |
| `NewsletterForm`                             | Stands on every page: react-hook-form and the checks load when somebody points at it or gives it the focus                 |

No own component replaces one that shadcn or Medusa has.
