# Browser tests

Each part has its own folder next to this one: `tests/e2e/<part>/<name>.spec.ts`. The names of the folders stand in `tests/flows.ts`.

| What | Where |
| --- | --- |
| Steps on a screen that more than one part needs | A class in this folder, `<screen>.ts` |
| Steps on a screen that one part needs | The folder of that part |
| What every test gets | `fixtures/shop.ts` |

## A test

```ts
import { FlowTag } from '../../flows.ts';
import { expect, test } from '../fixtures/shop.ts';

test(
    'a paid order says paid',
    { tag: FlowTag.PayOnline },
    async ({ mollie, page }) => {
        await page.goto('/menu/');
        await mollie.answer('paid');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    },
);
```

A test that follows one of the 14 flows carries its `FlowTag`. The final round is red when a folder in `writtenIn` of a flow has no test with that tag. A Vitest test in `tests/telegram/` gives it the same way, in the name of its `describe`.

## What `fixtures/shop.ts` gives

| Name | Is |
| --- | --- |
| `page` | A visitor on the site |
| `newVisitor()` | One more visitor, with an own cart and address |
| `ownerPage`, `staffPage` | The dashboard, signed in. A test that signs out, changes a role or resets the second step makes an own person first: all tests share these two |
| `mollie` | `answer()` works on the pretend and the real test page. `answerOnlyPretend()` is for late, double, no answer and refunds |
| `messages` | The mails, SMS and Telegram texts that the local shop kept |

Every page may call only this computer and Mollie. Any other call is stopped, and the test fails with its address.

## Before a run

The shop runs with `bun run local`, and the messages with `bun run mails`. The tests read the addresses from `.env.local`.
