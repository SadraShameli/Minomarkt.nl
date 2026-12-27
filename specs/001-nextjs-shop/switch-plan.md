# The Switch

**Spec**: [spec.md](spec.md) (story 3, FR-074 to FR-088) | **Tasks**: [tasks.md](tasks.md), "The switch" | **Moving the data**: [data-move.md](contracts/data-move.md)

We switch once (C60). Until step 15 the owner can stop for the night: the old shop opens again and nothing is lost. After the yes of step 15 there is only forward: ordering stays closed until what is wrong is repaired.

This file fixes every step, its order, who does it, how long it may take, what is checked and what happens when it fails. [evening.md](../030-data-move/evening.md) follows it step by step and adds the commands and the times measured in the rehearsals. The version with real addresses is private.

## Before the evening

| When | What | Good when |
| --- | --- | --- |
| Before the early run of the move | The place of the live shop is set up in Dokploy, by `docs/deployment.md`. Its **first deploy ends red at `web`**, because an empty shop has no pages, and no address works yet. Then the result of the early run goes in, and a **second deploy** follows. The commands stand in [evening.md](../030-data-move/evening.md#the-first-data-of-the-new-server) | The second deploy is green, and the staff address opens |
| Before the first rehearsal | The key of Lettermint (Bird and Postcode.eu stay empty, C45), the shop's VAT number and the connection with Google are filled in, in the shop that the early run of the move left on the new server. That is the first **prepared shop**; every later finished run takes these over and becomes the prepared shop itself | "Status" shows each as "ingesteld", and every permission of Google apart |
| After that connection, before the evening | **Register as a developer** at Google: the Cloud project of the shop is linked to the Merchant Center account, with one call of the Merchant API ([Google](https://developers.google.com/merchant/api/guides/quickstart/registration)). It is done before step 17 ends the connection of the old plugin. The connection with Google belongs to the staff address: when that address changes, the owner fills in the new return address at Google and connects again | Google answers with the registration, and the old plugin still works |
| Then | Two full rehearsals in all, each from an empty database, each with stopping for the night | Green without a change in the second one |
| After the second rehearsal | Its result is now the prepared shop, and stays on in the mode `test`, on the new server and the staff address. In it each staff member accepts the invitation, sets password and second step, and links Telegram. The new version of the print connector is put on the computers in the shop and tried on the prepared shop. After that the old one goes on until step 17, because each version prints only for its own shop | Each person signed in once and a test receipt came out |
| Some days before, not at lunch or dinner time | **A small pull request to `release`** brings `go-back.sh` and `restore-database.sh` to the old server, in the version that refuses while the shop is closed for the move. An older version would open the old shop during the evening. The merge is a real deploy of the old shop, so it needs the owner's word and hour | Both files on the old server name "closed for the move", and the old shop is open |
| Days before | Certificates for every address through the DNS check, because the normal check needs the address to point to the new server already | Each certificate is seen on the new server |
| Days before | Mail from the new sender is proven at the large mail providers. The mailbox's own records do not change. The records that say who may send (SPF, DKIM and DMARC) name Lettermint, Brevo and the mailbox together | Arrived, not in spam |
| Days before | The waiting time of the address records (TTL) goes to 5 minutes. The old value is written down | Seen from outside |
| The day before | All photos are copied. The disk and Dokploy's copies are looked at | No open alert |
| The owner gives the date | Every line of the inventory is checked (FR-087) | No open line |

**The mode.** Everything above happens in `test`, so nothing reaches a customer. `live` is never used with a copy of real data before the evening (FR-086). What changes with it is practised on the server, with invented data and the keys of the test accounts. The rehearsals do the same steps and stay in `test`.

**What is prepared does not get lost.** The evening starts from empty databases too. The scripts take over from the prepared shop: staff with their password, second step, role and Telegram account, the connection with Google, and the new keys. How is in [data-move.md](contracts/data-move.md#how).

## The evening, minute by minute

**Planned** is when a step starts if everything goes well. **At most** is how long it may take. **Ready by** is the last moment at which it may end, so that ordering still opens before 12:00. A step starts only when the one before it is good. "Lead" is the AI lead, with a second reader who follows every step. The owner may give the word for steps 11 and 15 beforehand, in writing, only for the case that everything is green.

### A. The old shop closes

| # | Planned | At most | Ready by | Who | What | Checked | When it fails |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 20:30 | 15 min | 20:45 | Owner, lead | Last look: both servers, the prepared shop, the copies, the merges into `release` up to today. The owner says "go" | Nothing is open, everybody who is needed can be reached | Another evening. Nothing has changed |
| 2 | 20:45 | 10 min | 20:55 | Lead, on the owner's word | The old deploy loses its start by a push: one pull request to `release` that changes only `.github/`. A push could open the old shop again | No deploy runs, and the file on `release` has no start by a push. The button is still there | Another evening. Put the start back |
| 3 | 21:00 | 10 min | 21:10 | Lead | Wait for the evening report of the old shop | It stands in every chat | Start it once by hand. Still nothing: go on, and note it |
| 4 | 21:10 | 5 min | 21:15 | Lead, on the owner's word | Ordering closes: the closed page of the old shop, with the hour at which ordering opens again. Everything gets 503, also Mollie. Mollie sends a message that gets no 200 ten times in all, spread over 26 hours ([Mollie](https://docs.mollie.com/reference/webhooks)), so nothing is lost: the new shop asks Mollie itself | From outside: every address gives 503 with the text | Take the closed page away. Another evening |
| 5 | 21:15 | 20 min | 21:35 | Lead | The old shop stands still. The closed page does not stop jobs through WP-CLI, so these are stopped too, and running ones are waited for. No mail, no Telegram, no Google and no Brevo leaves any more | Two looks, 5 minutes apart: no row of the database changed | Find what still writes and stop it. Longer than 20 minutes: open the old shop and choose another evening |
| 6 | 21:35 | 20 min | 21:55 | Lead | Every unpaid order is asked at Mollie, only reading. The copy of the database of step 7 is made just before it, because the list of unpaid orders is read from that copy; steps 6 and 7 together take at most 50 minutes. The answers go in a list next to the copy, not in the old shop | Every unpaid order has an answer | Ask again. No answer from Mollie: such an order moves as "waiting for payment" and step 19 asks once more |

### B. The data moves

| # | Planned | At most | Ready by | Who | What | Checked | When it fails |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 7 | 21:55 | 30 min | 22:25 | Lead | The last copy of the database (already made for step 6), and the photos that are new since yesterday | The copy opens, and its number of orders and newest order equal the old shop | Copy again, once. Still wrong: open the old shop, another evening |
| 8 | 22:25 | 15 min | 05:05 | Lead | The prepared shop stops. Its databases are fetched from the new server, because only there stands what staff and owner set up, and they are not deleted. New databases from the template, in the mode `test`, with all jobs stopped, ordering off and the hour of opening filled in. Then what was prepared is taken over | An own query: each staff member, factor, key and permission is there once | Start step 8 again. The prepared databases are still there |
| 9 | 22:40 | 90 min | 06:35 | Lead | The move, in the order of [data-move.md](contracts/data-move.md#what-goes-where), with the open orders and Mollie's answers of step 6 | Per kind: read, written, skipped with the reason. Nothing left the shop | Fix the script and start again at step 8 |
| 10 | 00:10 | 50 min: 30 to compare, 20 to load | 07:25, green by 07:05 | Lead | The comparison: counts, and per order total, VAT per rate, discount and refunds. As soon as it is green, while the owner reads step 11, databases and new photos go to the new server, because the move runs on the lead's computer. The prepared databases are put aside there | Green: everything equal to the cent. The databases on the new server are equal to those that were compared, and no photo is missing | Fix the script and start again at step 8. One more turn of steps 8 to 10 takes at most 135 minutes, so two more fit when the first is red at 00:40. They then leave 115 minutes in all for repairing the scripts. Only the loading fails: load again |
| 11 | 00:40 | 10 min | 07:25 | Owner | The owner reads the result and says "go on" | Green | Red at 07:05, or the owner says no: stop for the night |

### C. The new shop goes live, still unseen

| # | Planned | At most | Ready by | Who | What | Checked | When it fails |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 12 | 01:00 | 5 min | 07:30 | Lead | `SHOP_MODE` goes from `test` to `live` in the environment of the Compose service in Dokploy, from which all programs read it. `MEDUSA_PUBLISHABLE_KEY` stays: the release of step 13 gives that key to the new database | Read back from Dokploy: it says `live` | Set it again. No program runs since step 8, so nothing can start in the wrong mode |
| 13 | 01:05 | 40 min | 08:10 | Lead | **The first release**: the button "Deploy" in Dokploy, with the branch on the commit that passed all checks. Dokploy builds it, changes the tables, starts the four programs, and looks at home page, menu, cart and checkout from inside the server. Visitors still see the old shop | The code in Dokploy is that commit, and all programs answer with the mode `live` (`/internal/state`, and the worker's note in Redis). Dokploy made a copy of both new databases | Nobody sees the programs, ordering is off and the jobs are stopped. Try once more. Still wrong: stop for the night |
| 14 | 01:45 | 25 min | 08:35 | Lead, owner for signing in | What was made in `test` goes: the cache of pages is emptied, and the search list is built again under its live name. Then the look from inside | `robots.txt` lets search engines in and no page says `noindex`; Mollie's live key gives its list of ways to pay; one mail reaches the owner (`mails send`, see [the commands](../028-settings/spec.md#the-commands)); the search list has as many records as the shop; the owner signs in at the staff address with the password and second step of before; ordering is off and the jobs are stopped | Fix a setting and start the program again. A fault in the program: stop for the night |
| 15 | 02:10 | 10 min | 08:45 | Owner | **The one moment.** The owner says yes, or stops for the night. After a yes there is only forward | Everything above is good | Stop for the night. The old shop is open again within 15 minutes |

### D. Visitors come to the new shop

| # | Planned | At most | Ready by | Who | What | Checked | When it fails |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 16 | 02:20 | 15 min | 09:00 | Lead, on the owner's word | The address records point to the new server. Mail records stay as they are. The old server keeps answering 503, for who still comes there | From three places outside: the new shop answers, with the right certificate, and says when ordering opens | Repair the record. The old server keeps the closed page, so nobody can order twice |
| 17 | 02:35 | 20 min | 09:20 | Lead | The connections, each first off at the old shop and then on at the new one: Telegram gets the new secret and the commands; the connection of the old plugin with Merchant Center is ended at Google, so no dish stands there twice; Brevo gets the new address by hand, and each print connector the new version, with the same key. | Telegram answers a command of the owner; Merchant Center shows one source; each paired station is "online" | One connection that fails stops nothing: ordering does not need it. It is named and repaired the same day. Telegram or the printer must work before step 22 |
| | 02:55 | | | | **Pause until 08:00.** Without the pause the steps go on, when the night took longer | | |
| 18 | 08:00 | 30 min | 09:50 | Lead, owner, staff | The look from outside, on a phone and a computer: menu, dish, cart, checkout that says ordering is off, account of a moved customer, old addresses, dashboard, board "Afhalen", Telegram, a test receipt | Each as in the list of `evening.md` | A small fault is fixed or noted. Something that ordering needs: repair it, release, and look again. Ordering stays closed meanwhile |
| 19 | 08:30 | 15 min | 10:05 | Lead | All open payments of both shops are read at Mollie and booked on the right order. The jobs are still stopped, so `sync-payments` runs once by its command: `jobs run name=sync-payments person=<email of the owner> confirm`  | No payment without an order, and no order that is paid at Mollie and open here | Read the list by hand. A difference that is not understood: ordering stays closed |
| 20 | 08:45 | 30 min | 10:35 | Owner | **One real order through the checkout.** The owner presses "Eén testbestelling toestaan" in the dashboard, opens the link on a phone, refuses cookies, orders a dish for a free time and pays with iDEAL. Everybody else still reads that ordering is off. Then the owner refunds everything | The order says paid; it is on the board, in Telegram and on paper; the confirmation reached the owner; after the refund the order is cancelled, the place is free and **Mollie accepted the refund**. The money itself is on the account some days later | Paying fails: read the state at Mollie, fix, and make a new link. The refund is refused: record it by hand and pay it back in Mollie's screens. Not solved at 10:35: ordering stays closed, with a later hour |
| 21 | 09:15 | 30 min | 11:05 | Lead | The missed daily jobs run once, one command each, also when they are more than an hour late, in this order: points expiry, best-seller order, clean-up, search refresh, morning report, Google figures | The command says of each that it ran | One failed job stops nothing, except points expiry and clean-up: look first. The job runs again by its own time |
| 22 | 09:45 | 10 min | 11:15 | Owner | `running.jobsStopped` goes off, and **ordering opens** with `start-ordering`. Review requests go at 11:00 by themselves, or once at the opening when that is later | A stranger's phone can order. "Status" shows the jobs that run every few minutes | Stop ordering again. Then as at 23 |
| 23 | 09:55 | 45 min | | Lead, staff | Watching the first real order until it is on the board, in Telegram and on paper | The first order went the whole way | Stop ordering, repair, and start it again. The orders that are in stay and staff see them |
| 24 | 10:40 | 20 min | | Lead, on the owner's word | `nextjs-shop` is merged into `release`. That starts nothing: the old deploy has no start by a push, and "Auto Deploy" of the new shop is still off in Dokploy. Then Dokploy builds from `release`, with "Auto Deploy" on, so later releases work | No deploy and no release ran. The commit of the live shop is on `release` | Try again another day: the shop does not need it |

**Does it fit?** Counted with every step at its longest, from closing at 21:10:

| Part | Longest | Ends | Room left |
| --- | --- | --- | --- |
| Steps 4 to 17, step 11 beside the loading of step 10 | 345 min | 02:55 | 385 min until 09:20, or 305 until the pause ends at 08:00 |
| Steps 18 to 22 | 115 min | 09:55 | 80 min until 11:15 |

So it fits, also with two red comparisons: then step 17 ends at 07:25, plus the minutes of repairing. The longest risk is **steps 8 to 10**: the longest step, no time measured on real data yet, and each red comparison costs 135 minutes **and** the repair of the script, which nobody can plan. The least room is **after 08:00**: 80 minutes for a payment, printer or sign-in that fails, with the owner and staff needed. The room of the night does not help there, unless the pause is shortened. The hour that visitors read is best not before 11:15, the latest moment of step 22.

**When ordering is not open at 11:20**, the owner chooses a later hour. The new shop shows it to every visitor, and staff take orders by phone.

**When a computer or the internet fails:** the evening goes on from the last finished step. Steps 7 to 10 start from empty. Steps 12 to 22 can each be done twice without harm.

**Only one shop acts.** From step 5 the old shop sends, takes and prints nothing, and it stays that way. The new one sends from step 14, only to the owner; it takes one order at step 20 and opens at step 22. Two people keep this list next to each other all evening.

## Machine addresses that must keep working

- The link to stop messages in old mails, because the law asks it: `/?mino_review_optout=1&key=`
- The links to pay and to see an order in old mails: their number and key moved with the order
- The receipt's stylesheet, the product feed, the sitemap, the news feed and the change-password address

These get a new address on the evening, in step 17: Telegram, Brevo and the print connector. Mollie's messages for payments of the old shop go to an address that no longer exists: the job `sync-payments` asks Mollie for them every 5 minutes.

## Stopping for the night

Until step 15, on the owner's word. At most 15 minutes, and nothing is lost: the old shop has not changed since step 5.

1. The programs of the new shop stop, and their setting goes back to `test`.
2. Mail, jobs, Telegram, Google and Brevo of the old shop go on again, and the closed page goes away.
3. The old deploy gets its start by a push back.
4. The payments that Mollie reported meanwhile come by themselves, because Mollie repeats its message. The lead starts the check of open payments once.
5. When step 10 already loaded the new server, the prepared databases go back in their place, because the next evening would otherwise take the stopped move for the prepared shop. This may wait until the old shop is open.

## After the switch

On the owner's word, when the switch is done. The order with its commands is ["Cleaning up"](../030-data-move/evening.md#cleaning-up) of `evening.md`.

- The old orders all stand in the new shop, so no copy of the old one is kept.
- The copy of the evening, the scripts, the prepared databases and the files on the old server go.
- The old shop's connections to Telegram and Brevo go. The one to Google is only removed there, never withdrawn, because the new shop uses the same token.
- The old hosting may end. The mailbox and its records stay, and the second domain first points to the new server.

## Still to be seen

Read at the source on 26 December 2026, and seen for real only later:

| Point | Read in | Seen in |
| --- | --- | --- |
| A changed setting counts after "Deploy", which makes each program again that uses it. So the mode changes with the first release, never by itself | Dokploy's source, 0.32.0: it writes the settings in the file that Compose reads at each deploy | The check of a first release on the server |
| How long a whole build takes on the new server, inside the 40 minutes of step 13 | Not known. Dokploy's daily cleaning can remove the kept layers just before | Both rehearsals |
| The new server answers for the shop's host name before the address records change | The certificate comes from the DNS check | Second rehearsal |
| Mollie repeats a message for 26 hours | Mollie's documentation | The evening |
| All times "at most" | An estimate | Both rehearsals. `evening.md` gets the measured times; when a step takes longer than here, this table is made again before the owner gives the date |
