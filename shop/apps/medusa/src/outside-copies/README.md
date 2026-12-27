# Senders of outside services

One file per outside service, `<service>.ts`, with the name of the service in `OutsideCopyService` and a dash for an underscore. The job `outside-copies` reads this folder every 5 minutes, so a new service needs one file and no change in the job.

The file has one default export, made with `defineOutsideCopy` of `lib/outside-copy.ts`:

| Field                                   | Holds                                                                                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `service`                               | The value of `OutsideCopyService`                                                                                                                                    |
| `send(scope, subject)`                  | Asks `mayLeave` first, sends one subject and gives `{ fingerprint, sentAt?, againAt? }`. `null`: there is nothing to send. An error: not taken, so it is tried again |
| `waits`                                 | The time before each next try. The last one repeats                                                                                                                  |
| `maximumAge`                            | How long it may keep failing, counted from the first failure (`failing_since`). `null`: no end                                                                       |
| `findMissing(since, scope)`             | Optional. The subjects since that moment that should have a row, never from before the switch. Doubles and subjects that have a row are passed over                  |
| `late: { after, tell(scope, subject) }` | Optional. Runs once, at the first failure that comes this long after the first one. Trying goes on                                                                   |
| `whenClosed(scope, subject)`            | Optional. Runs when a subject is given up                                                                                                                            |

A subscriber sends through the same file, with `sendOutsideCopy(scope, sender, subject)`. `send` must be safe to run twice.

A missing subject gets a row with the first waiting time, so a subscriber that is still busy with it can finish first.

| File                                       | Part |
| ------------------------------------------ | ---- |
| `algolia.ts`                               | P15  |
| `brevo.ts`                                 | P22  |
| `algolia-orders.ts`, `google-analytics.ts` | P26  |
| `merchant.ts`                              | P27  |

The waiting times and greatest ages are in [events-and-messages.md](../../../../../specs/001-nextjs-shop/contracts/events-and-messages.md#jobs). `business_profile` has no file: the job `google-menu` sends the whole menu every hour.
