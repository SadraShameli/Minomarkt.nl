# Browser tests

Each part has its own folder next to this one: `tests/e2e/<part>/<name>.spec.ts`. The name of the folder stands in the plan of the part. `tests/flows.ts` lists the folders that hold one of the 14 flows.

| What                                            | Where                                 |
| ----------------------------------------------- | ------------------------------------- |
| Steps on a screen that more than one part needs | A class in this folder, `<screen>.ts` |
| Steps on a screen that one part needs           | The folder of that part               |
| What every test gets                            | `fixtures/shop.ts`                    |

## A test

```ts
import { PaymentChoice } from '../../../infra/local/mollie/store.ts';
import { FlowTag } from '../../flows.ts';
import { expect, test } from '../fixtures/shop.ts';

test(
    'a paid order says paid',
    { tag: FlowTag.PayOnline },
    async ({ mollie, page }) => {
        await page.goto('/menu/');
        await mollie.answer(PaymentChoice.Paid);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    },
);
```

A test that follows one of the 14 flows carries its `FlowTag`. The final round is red when a folder in `writtenIn` of a flow has no test with that tag. A Vitest test in `tests/telegram/` gives it the same way, in the name of its `describe`.

## What `fixtures/shop.ts` gives

| Name                     | Is                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page`                   | A visitor on the site                                                                                                                             |
| `newVisitor()`           | One more visitor, with an own cart and address                                                                                                    |
| `ownerPage`, `staffPage` | The dashboard, signed in. A test that signs out, changes a role or resets the second step makes an own person first: all tests share these two    |
| `mollie`                 | `answer()` works on the pretend page and on Mollie's real test page. Late, double, no answer and `answerRefunds()` exist only on the pretend page |
| `messages`               | The mails, SMS and Telegram texts that the local shop kept, the newest first. Use an own receiver per test, so no older message is found          |

Every page may call only this computer and Mollie. Any other call is stopped, and the test fails with its address.

## For everyone

Each flow checks its own screens with one line from `fixtures/accessibility.ts`, once the screen shows what the flow is about.

| Line                                                    | Does                                                                                                                             |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `await expectAccessible(page)`                          | WCAG 2.2 A and AA of the open page, with an open window or message                                                               |
| `await expectAccessible(staffPage, { within: 'main' })` | The same for our own part of the dashboard, without Medusa's frame                                                               |
| `await walkWithTab(page)`                               | Goes through the page with Tab: a visible focus, a name, and nothing covered. Not in WebKit, because Safari skips links with Tab |

## Before a run

The shop runs with `bun run local`. The tests read the addresses from `.env.local`.
