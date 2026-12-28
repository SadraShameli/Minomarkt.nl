# P03 Access

## What this part does

It decides who may do what, and it does so in one place for the dashboard, Telegram, the content admin, the print connector and the site.

- **Customers** notice only the limits on attempts, with a clear sentence.
- **Staff** sign in with a password and a second step, see only what their role may use, and confirm what cannot be undone.
- **Other parts** get ready functions: check a staff member or a customer, count an attempt, ask for a confirmation, write the log, read and save a setting.

It is part of the foundation. The pages for settings, staff and the log are P28. The accounts of customers are P14; the check that a customer's session still counts is here. The site's half of the content sign-in is P06.

## Scenarios

### Story 1: Only the right person, at once (P1)

1. **Given** a staff member who is signed in, **When** the owner removes them, **Then** their next click in the dashboard, the content admin and Telegram is refused.
2. **Given** a staff member, **When** the owner makes them owner or takes that away, **Then** every older session and token stops, and they sign in again with the new role.
3. **Given** a new staff member without a second step, **When** they sign in, **Then** they reach only their own profile page, where they set it up.
4. **Given** a staff member with a second step, **When** they try to switch it off, **Then** it is refused.
5. **Given** a staff member, **When** they open an address for the owner, **Then** it is refused and the log has a line with "refused".
6. **Given** an address that a Medusa update or a plugin adds, **When** anybody opens it, **Then** it is refused until someone puts it on the list.
7. **Given** a user of Medusa without a row in `staff_member`, **When** they sign in, **Then** they reach nothing.
8. **Given** a dashboard that stays open, **When** the session ended elsewhere or somebody else signed in, and the person comes back to it, **Then** the page closes and asks to sign in; when a field was changed, it says so first and reloads only on the button.
9. **Given** a dashboard that stays in view, such as the order board on a tablet, **When** the session ends, **Then** the first question that the shop refuses closes the page in the same way, and the page asks nothing more. Ticks and filters on the order board and the print queue are nothing to lose, so they do not keep the page open.
10. **Given** a page of one staff member, **When** somebody else signs in in another tab, **Then** nothing that the first page asks is done or logged under the name of the second, and the page closes. Every question of the dashboard to an address below `/admin` names the person of the page, also those of Medusa's own screens: `page-person.ts` wraps the `fetch` of the page once, and the guard compares the name with the session. The question who is signed in names nobody. After somebody signs in or out in the page itself, nobody is named until the page has looked again. A page that is opened by its address alone, such as a receipt to print in a new tab, cannot name anybody: it counts for whoever is signed in and needs the role of that person.
11. **Given** a session of 10 hours ago, **When** something uses it, **Then** it is over, also when a page asked on by itself all that time. Medusa keeps the stored session longer at every question, so the shop counts from the sign-in.

### Story 2: Confirm once (P1)

1. **Given** an action that asks for confirmation, **When** a person starts it, **Then** nothing happens yet and they read what will happen.
2. **Given** that question, **When** they confirm twice, also at the same moment, **Then** the action runs once and the second gets "already used".
3. **Given** a code of another person, or one older than 5 minutes, **When** it is used, **Then** nothing happens and the log has "refused" or "expired".
4. **Given** the question, **When** they cancel it, **Then** the code stops working and the log has "cancelled".
5. **Given** two questions for the same action and subject, **When** the older button is pressed, **Then** it no longer works.

### Story 3: Limits that stop guessing, not customers (P1)

1. **Given** five wrong passwords of one visitor for one account, **When** that visitor tries a sixth time, **Then** it is refused for the rest of the 15 minutes, also with the right password, with the sentence of today. Somebody else, such as the customer, still signs in. From all visitors together one account gets 100 wrong tries in 15 minutes: that takes at least twenty visitors at once. Staff count apart from customers, also when both sit in the shop on the same network.
2. **Given** a customer who signs in correctly many times, **When** they do it again, **Then** nothing is refused, because only wrong tries count.
3. **Given** Redis does not answer, **When** someone signs in, **Then** it is refused; **When** someone changes the cart, **Then** it goes through. Each limit follows its own column in the inventory.
4. **Given** a visitor with an IPv6 address, **When** they use another address of their own network, **Then** they still count as the same visitor. One home can have a whole /48, so every limit against guessing and against mails counts a /48 as one visitor. A limit that lets through without its counter only slows shopping, and counts a /56: phones of one provider can share a /48, and they may not stop each other from ordering. `visitorOf` of `packages/observability` is the only place that makes this key, also for the site.
5. **Given** a visitor who sends a made-up `x-visitor-ip` from the internet, **When** it reaches Medusa, **Then** it is ignored.
6. **Given** ten calls to Telegram's address with a wrong secret, **When** Telegram itself calls next, **Then** its message still comes in.

### Story 4: Machines and chats prove who they are (P1)

1. **Given** a linked Telegram account in a chat that is not approved, or an approved chat with an account that is not linked, **When** a message arrives, **Then** no order, person or setting is shown and nothing changes. A stranger who sends the bot a command in a private chat gets only their own Telegram number, as today, so the owner can link them.
2. **Given** a printer station that is withdrawn, or a wrong key, **When** it asks for a job, **Then** the answer is 401 and the same as for an unknown station.
3. **Given** a printer station, **When** it reports on a job of another station, **Then** it is refused.

### Story 5: Settings that are safe to change (P2)

1. **Given** two owners with the same page open, **When** the second saves, **Then** they read that it changed meanwhile and nothing is overwritten.
2. **Given** a saved key of an outside service, **When** anybody opens the page or the log, **Then** the key itself is never sent, only that there is one.
3. **Given** a changed group, **When** it is saved, **Then** a version is kept with who changed it and when, without keys.
4. **Given** a key that can no longer be read, **When** a part asks for it, **Then** it gets "not readable", never an empty or wrong key.

### Story 6: A customer who is signed out everywhere (P1)

1. **Given** a customer with sessions on two devices, **When** they change their password or staff sign them out everywhere, **Then** the older sessions reach nothing of the account any more, at the next click.
2. **Given** Medusa's own sign-in address for customers, **When** anybody calls it, also with the site key, **Then** it is refused.
3. **Given** a stolen token of a customer, **When** the customer changed the password or pressed "this was not me", **Then** that token reads and changes nothing any more, also not the address book.

## Edge cases

- The last owner that is on cannot be removed, switched off or made staff, and nobody can do this to themselves.
- A phone is lost: the owner resets the second step. The only owner has lost it: the command on the server does the same.
- Medusa is down: the content admin refuses everyone, and shows nothing it had before.
- A person signs in within the same second as a change of their role: they sign in once more. Tokens count in whole seconds.
- Double slashes, capitals and encoded letters in an address do not open a closed one.
- A secret API key of Medusa opens nothing: only a person can be staff.
- A confirmation is made in Telegram and used in the dashboard by the same person: it works, once.
- The code to go to the content admin is used in another browser, twice, or after 60 seconds: refused.

## Own code, and why

| Own code                             | Reason                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Roles, list of addresses, action log | Medusa's roles and audit log need the paid Enterprise licence                                  |
| `requireStaff`                       | Medusa keeps old sessions alive after a removal or change of role                              |
| Confirmation that works once         | Medusa has only a window in the browser; Telegram and a second press need a code on the server |
| Table of limits                      | Which limit counts where is this shop's                                                        |
| Store of settings                    | Medusa's store has only free `metadata`, without a schema, versions or encryption              |
