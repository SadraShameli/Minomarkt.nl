# Implementation Plan: P17 Telegram

**Spec**: [spec.md](spec.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Waits for**: P02, P03, P04

## Summary

grammY receives Telegram's messages and calls Telegram. Our own code is only what this shop needs on top: the 33 commands, the screens, one card per order and chat, and the texts of the alerts. Nothing here calculates or decides about orders.

## What is used first

| Need | Used | Source |
| --- | --- | --- |
| Receiving, types, calling Telegram, files | `grammy` 1.48.1 | [grammy.dev](https://grammy.dev), package read on 26 December 2026: it has `sendMessage` with `ephemeral_message_parameters`, `editEphemeralMessageText`, `deleteEphemeralMessage`, `createForumTopic`, `setChatMenuButton`, `setMyCommands` |
| Forms in several steps | `@grammyjs/conversations` 2.1.1, storage of type `key` with own `getStorageKey`, `version` and `prefix` | [Conversations](https://grammy.dev/plugins/conversations) |
| "Too many requests" | `@grammyjs/auto-retry` 2.0.2 with `maxDelaySeconds` 20 and `rethrowHttpErrors` on | Its type file: without that option it repeats a call that may have arrived |
| Sending alerts and reports, once-only, trying again | `raiseAlert`, `queueMessage`, table `message`, provider `telegram-chat`, `listen` | [P04](../005-messages-base/plan.md) |
| Who may do what, confirmations, action log, limits | `readTelegramPerson`, `askConfirmation`, `useConfirmation`, `cancelConfirmation`, the action log, `LIMITS` | [P03](../004-access/plan.md) |
| One after the other per person | Medusa's Locking Module, `telegram:<chat>:<user>` | Already used for orders |
| Timed work | `defineJob` | P04 |
| Pattern for order messages | Medusa's official Slack guide | [research.md](../001-nextjs-shop/research.md), section 2 |
| Dutch texts | The texts of today, from `src/Admin` and `src/ThirdParty/Notifications/Chat` | Read, not run |

### The menu plugin is not used

As research.md says. Read in its type file (1.5.0, `menu.d.ts`, line 590): "Sending the menu is not directly possible via `bot.api.sendMessage`, only via the context object". Our cards, alerts and reports are sent by the worker, without such a context, and open the same screens as the commands. Using the plugin for the commands alone would give two kinds of buttons for one screen. It also writes its own button content (menu, row, column), while [admin-api.md](../001-nextjs-shop/contracts/admin-api.md) fixes action, subject and code. So every button is grammY's own `InlineKeyboard` with one `callback_query` handler.

## Files

```text
shop/apps/medusa/src/
├── telegram/
│   ├── bot.ts                 one grammY bot per connection, middleware in fixed order
│   ├── access.ts              person, chat, role; the screen with the own Telegram number
│   ├── connection.ts          key, address and mode of one bot; every call asks mayLeave
│   ├── context.ts, answer.ts, faults.ts   what a handler gets, short answers, errors without content
│   ├── command-list.ts        name, old names, text, role, group and usage of the 33 commands
│   ├── screen.ts              shape of a screen, pages, private and protected
│   ├── screen-text.ts         a screen as plain text, for the command "screen" of P28
│   ├── deliver.ts             private message in a group, own chat, "open the chat first"
│   ├── card.ts                building and comparing the order card
│   ├── session-store.ts       conversations in telegram_session
│   ├── confirm.ts             confirmation screen and its two buttons
│   ├── setup.ts               connection, command lists, topics
│   ├── commands/<name>.ts     one file per command, found by folder
│   ├── screens/<name>.ts      one file per screen that a button opens
│   └── forms/<name>.ts        note, points, coupon, move, period
├── workflows/telegram/        telegram-setup, save-telegram-update, sync-card, repair-cards, forget-card, move-chat
├── subscribers/telegram/      order card, updates, membership
├── jobs/order-alerts.ts
└── api/
    ├── wp-json/mino/v1/telegram/webhook/[channel]/route.ts
    ├── admin/shop/telegram/{commands,connect}/route.ts
    └── rules/telegram.ts
shop/packages/emails/src/chat/       markup.ts (bold, links, parts that fold out, cutting at 4,096;
                                     used by screens, cards and alerts), buttons.ts, codes.ts, texts,
                                     and one file per alert:
                                     topic, sound, text, buttons, still useful; general.ts for the
                                     alerts without an own file; staff-log.ts for the topic "Log"; report.ts. Shown by "bun run mails"
shop/tests/telegram/                 tests with a pretend Telegram; pretend/ also runs in the local start
shop/apps/medusa/src/start-data/050-telegram.ts   the bot, chats and people of the local shop
```

Unit tests stand in `tests/` of the app or package, under the same path.

## How a message from Telegram is handled

1. Telegram calls `POST /wp-json/mino/v1/telegram/webhook/<channel>`. The site passes it on unchanged.
2. The route checks the volume limit, the failed-proof limit, and the secret header in constant time. Wrong: 401. An unknown or switched-off channel: 200 without doing anything, so nobody can test channels.
3. `save-telegram-update` saves the message in `telegram_update`, under bot and Telegram's number, and only then the answer is 200. A number that exists is not saved again. After that the event `shop.telegram.update` is sent.
4. At that event the worker takes the lock of that bot and person, also when they write in two chats, and gives the message to grammY's `bot.handleUpdate`.
5. Middleware: person and chat, then limits, then a running form, then command or button.
6. The screen reads, the action starts its workflow, and the answer changes the same message. A button is answered with `answerCallbackQuery` before the work when the work can take longer than a second (cancel, file, connection).
7. The row is marked handled. A row still open after one minute is taken again by the job `order-alerts`. A message older than 10 minutes is answered with "Deze knop is te laat verwerkt. Open het menu opnieuw." and changes nothing, so an old tap never cancels an order later.

## Buttons

`2:<kind>:<code>:<subject>:<page>`, at most 64 bytes, Telegram's limit.

| Piece | Content |
| --- | --- |
| `2` | Marks a button of the new shop |
| kind | `s` screen, `a` action, `c` confirm, `x` cancel, `d` close |
| code | Two letters per screen or action. The list is one file; a test looks for doubles |
| subject | The visible order number, or another short id. Longer content is stored in `telegram_session` under `arg:<code>` for 7 days |
| page | Empty or a number |

A button is not signed any more. The secret header proves that it came from Telegram, and the person, role and state are checked at every press, so a made-up button gives nobody more than their own rights. Today's signature is also the reason that buttons stop working after one to two days.

A button without `2:` is from the old shop. Its two forms (`mino:<verb>:<number>:<sign>` and `<marker>:<code>:<argument>:<page>:<sign>`) give only a number, if there is one, and never an action (FR-037). The number is matched to `metadata.old_id` first and then to the visible number, and shown only to a linked person.

A confirmation holds the code of the table `confirmation`: 5 minutes, one person, once. Asking again for the same action makes the older code invalid, as today.

## The card

| Step | How |
| --- | --- |
| Trigger | `shop.order.received`, `shop.order.changed`, `shop.order.picked_up`, `shop.order.ended`, `shop.refund.changed` |
| Not through `message` | That table sends a new message once. A card is sent once and then changed, so it has its own small way |
| Sending | Read the order once for all chats and compare the fingerprint of each card. Same: stop, without a lock or a call. Otherwise under the lock `card:<order>:<chat>`: read the order again, build the card, compare. A card exists: edit. "Not found": post again only at an event of that chat |
| New card | Only at an event that the chat chose. Its number goes to `telegram_card` at once |
| Late events | They build the newest state, so an older event can never put back an old state |
| Telegram was down, or a stop halfway | `repair-cards` runs inside the job `order-alerts`, every 2 minutes: it looks only at orders whose card can differ since the last good turn, and posts a first card that should have been there. See "Which cards the repair looks at" |
| 90 days after the end | `forget-card` edits it to number, state and total |

Telegram lets a bot change its own normal messages without a time limit, but delete them only within 48 hours ([editMessageText](https://core.telegram.org/bots/api#editmessagetext), [deleteMessage](https://core.telegram.org/bots/api#deletemessage)). So old cards are edited and not deleted.

### Which cards the repair looks at

| Reason | Found by |
| --- | --- |
| A step, a cancel | `order_state_change.changed_at` |
| A move, a delay, other dishes, another name | `action_log.time` |
| A note | `order_note.created_at` |
| Money: a refund, also days after the pickup, a payment, a chargeback | `updated_at` of `refund_record`, `mollie_payment` and `chargeback` |
| A warning on the card, such as points short | The alert in `message` |
| The pickup time is over, so "na 18:30" goes away | `pickup_booking.ends_at`, open orders only |
| The customer changed the allergens to avoid | `customer_profile.updated_at`, open orders only |
| An address was blocked or is free again, so the line "De klant krijgt geen berichten" comes or goes | `blocked_address.updated_at`, joined by `email_key`, open orders only |
| SMS went on or off | `sms` in the result of the last turn differs from now: open orders with a phone number and without a usable mail address |
| It failed in an earlier turn | `left` in the result of the last turn, for 24 hours after the first failure |
| A chat is new, listens to other events or works again | `chats` in the result of the last turn: then every open order and the changes of the past 24 hours |

"Since the last turn" starts one minute before the last good turn of `order-alerts`, and never before the oldest chat was made or longer than 24 hours ago. The move makes the chats after the orders, so an order of the old shop is looked at only when it is still open, once, or when it changes in the new shop. A turn stops after 90 seconds; what is left goes to the next one.

## Personal data that stays in a chat (FR-071)

Not only cards hold personal data. After 90 days the shop also changes these messages to a short text without personal data. Telegram allows that without a time limit for the bot's own normal messages.

| Message | How it is found again | Period |
| --- | --- | --- |
| Order card | `telegram_card` | 90 days after the order ended |
| Alert with personal data: every message of `CHAT_MESSAGES` with `isProtected` (form request, new account, failed SMS and others) | Its row in `message`: `place` is the id of our `telegram_chat`, `service_number` is Telegram's number of the message. No new storage | 90 days after `sent_at` |
| Protected screen in someone's own chat (order, customer, request) and a file with personal data | `telegram_session` under `shown:<bot>:<chat>:<message>`, which ends after 90 days. It holds only these three numbers. `deliver.ts` writes it with `rememberShown` | 90 days after it was shown last |
| Private message in a group | Not kept: Telegram lets it expire by itself | |

`forget-card` does the cards (for one person's orders with `orderIds`, otherwise everything that ended 90 days ago), and the same clean-up runs `forget-messages` for the two others: it edits the text, takes the buttons away, and replaces a file by one without content. Only then is the row of `telegram_session` removed, or `service_number` of the alert emptied, so it is done once. After a new number of a group the old numbers are emptied too: they could belong to another message there. A chat that is gone counts as done; an answer that Telegram is down is tried at the next clean-up.

So the clean-up of P29 removes a row of `telegram_session` by its `expires_at`, never by its age, and leaves rows that start with `shown:` to this part. It keeps `place` and `service_number` of `message` when it empties receiver and content.

## Private messages in a group

The command list marks commands with `is_ephemeral`, so also the question is only seen by the asker. The answer goes with `ephemeral_message_parameters`. Telegram allows this within 15 seconds after the action, or at any time when the bot is administrator, and does not promise that it arrives ([Bot API](https://core.telegram.org/bots/api#ephemeral-messages)). When it fails, the shop sends the message to the person's own chat, and when that fails too, one line in the group says how to open it. Files always go to the own chat.

## Reading: functions of other parts

Every command reads only through the functions of [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#shared-read-functions). That table fixes name, file, input and output. All return shapes of `packages/shared`.

| Function | Part | Used here by |
| --- | --- | --- |
| `readBoard`, `findOrders`, `readOrder` | P16 | `/menu`, `/vandaag`, `/open`, `/bestelling`, `/zoek`, `/notities`, `/opgehaald`, the card |
| `readPickupDay`, `readFreeTimes`, `readClosings` | P16 | `/menu`, `/afhalen`, `/sluiten`, `/verzet`, `/beheer` |
| `readAvailability` | P10 | `/menu`, `/zoek`, `/voorraad`, `/uit`, `/aan` |
| `readPrinting` | P18 | `/printer`, the receipt of one order |
| `readStaffFigures`, `readOwnerFigures`, `readMorningReport`, `readEveningReport`, `readPointsFigures`, `readDeposits`, `readPreorders`, `readReviewFigures` | P19 | The reports |
| `findPeople`, `readPerson`, `readPersonOrders`, `readPointsHistory`, `readCoupons` | P21 | `/klant`, `/punten`, `/coupon` |
| `readRequests` | P22 | `/formulieren` |
| `readStaff`, `readLog`, `readStatus` | P28 | `/wie`, `/log`, "Systeemstatus" |

### Who raises which alert

A part that sees something raises it with `raiseAlert`, in the same workflow. This part gives each kind its Telegram text and buttons, P20 the mail. The list is `AlertKind` in [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#alerts-to-staff).

| Alerts | Raised by |
| --- | --- |
| `order_new`, `order_cancelled`, `order_failed`, `refund_failed`, `chargeback`, `outside_refund`, `late_payment`, `paid_online_after_all`, `payment_sent_back`, `payment_check`, `stock_low`, `stock_out`, `stock_below`, `welcome_twice` | P02 |
| `points_failed`, `points_skipped`, `points_short`, `points_negative` | P02, P21 |
| `review_new`, `erase_failed` | P21 |
| `dish_no_vat`, `preorder_no_limit`, `choice_stock_wrong` | P10 |
| `sms_failed`, `message_failed`, `bot_blocked` | P04 |
| `account_new`, `password_changed`, `email_by_hand`, `privacy_request` | P14 |
| `withdrawal`, `ordering_still_off` | P13 |
| `request_new`, `opt_out_failed` | P22 |
| `keys_unreadable` | P03, P04, P15, P27 |
| `google_failed` | P27 |
| `search_refresh_refused` | P15 |
| `figures_differ` | P19 |
| `mailbox_confirm`, `mailbox_changed` | P20 |
| `payment_way_on` | P28 |
| `job_failed` | P04, P29 |
| `order_due`, `order_overdue`, `bot_removed`, `bot_promoted`, `chat_renumbered` | This part |

`order_new` and `order_cancelled` are the card itself. `welcome_twice` is a note that P02 writes on the order; the card shows it and no message goes out.

The setting `messages` says per alert whether it goes to the chat. The start values are in the same contract.

**The line in the topic "Log"** is queued by `log-action` of P03, in the same step as the action ([contract](../001-nextjs-shop/contracts/events-and-messages.md#messages)). This part makes only its text, in `chat/staff-log.ts`.

## Contracts

| Contract | What it fixes here |
| --- | --- |
| [admin-api.md](../001-nextjs-shop/contracts/admin-api.md) | Staff actions with role and confirmation; the section "Telegram" |
| [workflows.md](../001-nextjs-shop/contracts/workflows.md) | Every change |
| [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) | Events, keys, trying again, "not useful any more", job `order-alerts` |
| [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md) | The address for Telegram and its proof |
| [shared-types.md](../001-nextjs-shop/contracts/shared-types.md) | `ChatTopic`, `AlertKind`, `ReportKind`, `ShopProblem`, `OrderForStaff`, `StaffPerson`, `ReportView` |
| [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) | Every read function and every function of another part |
| [data-model.md](../001-nextjs-shop/data-model.md) | `telegram_chat`, `telegram_card`, `telegram_session`, `telegram_update` |

## Limits and faults

| Limit or fault | Handling |
| --- | --- |
| Chat webhook volume, 120 in 1 minute | Let through without a counter; above it 429, Telegram sends again |
| Chat webhook auth fail, 10 in 5 minutes | Refused, also without a counter |
| Admin interaction, 10 in 1 minute per person and action; admin personal data, 20 in 1 minute per person and screen | Refused with the text of the spec |
| Telegram asks to wait | Up to 20 seconds inside the call; longer: the next try of the alert or of `repair-cards` |
| Telegram down | Alerts wait as P04 says: 1, 5, 30, 120 minutes, 12 hours. Cards are repaired every 2 minutes and then show the newest state |
| No answer to a call that sends | Not repeated at once; the row tries again after a minute. A double alert is possible only then |
| Chat blocked, not found, no rights | No more tries for that message. `telegram_chat` is marked and the other chats get an alert |
| Reading a figure fails | "Dit overzicht kon niet worden geladen. Open het menu en probeer het opnieuw." |
| A workflow refuses | The code of `ShopProblem` as Dutch text, and the screen is read again |
| Database restarts during a form | The form is in `telegram_session` |
| New version during a form | `version` of the conversation changes with its code; a form of an older version ends with "Begin opnieuw" |

## Security and privacy

- A button never carries a name, phone number or amount.
- The bot's token and secret are read decrypted only in the worker and in the route, never logged. Calls in the error report lose the token in the address.
- Personal screens are private, protected and logged. The log holds the subject, not the content.
- Test systems use a pretend Telegram through grammY's `apiRoot`. Without a real token nothing can leave.
- A row of `telegram_session` goes after its end time: 15 minutes for a form, 7 days for a long argument, 90 days for a screen that was shown; a row of `telegram_update` 7 days after it was handled.

## Own code, and why

| Own code | Why |
| --- | --- |
| Commands, screens, texts | They are this shop's rules. Searched on npm and GitHub in research.md: the Medusa plugins for Telegram have 4 stars or few users |
| Button content | Buttons sent outside a grammY context; the menu plugin cannot do that |
| The same text for a card, a screen and the command line | Telegram's HTML has only a few tags; `screen.ts` writes bold, italic, code, fold-out parts and links, and cuts them safely |
| Card with fingerprint | No library keeps one message per order and chat |
| Storage for conversations | grammY asks for an adapter; its ready ones bring a second database connection. Ours is three small functions on `telegram_session` |

## Constitution check

- [x] Existing solutions first: table above, with the one refused plugin and its evidence.
- [x] Nothing dropped: 33 commands, the two screens without a command, the old names, all 17 alert lines, topics, silent messages, chosen events.
- [x] Money and pickup times: only through workflows.
- [x] Privacy: section above.
- [x] Tests are written with the code and run in the final round only (C6, C7).
- [x] Bun only; no new package.
