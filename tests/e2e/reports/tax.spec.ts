import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { RefundPreview } from '@minomarkt/shared/shapes/refund';
import { OrderState } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { downloadText, findOrder, readView, rowsOf } from './report-page.ts';

const TODAY = dayOf(new Date());
const TOTAL = 'Totaal, grondslag en btw om aan te geven';
const NET = 6;
const SMALL_REFUND_CENTS = 100;

const Numbered = z.object({ visible_number: z.coerce.number() });
const Changed = Numbered.extend({ id: z.string() });
const Lost = z.object({ id: z.string(), mollie_id: z.string() });
const Question = z.object({
    code: z.literal(ProblemCode.NeedsConfirmation),
    values: z.object({ code: z.string() }),
});

function taxOf(from: string, to: string): string {
    return `/admin/shop/tax?from=${from}&to=${to}`;
}

const YEAR = taxOf(addDays(TODAY, -364), TODAY);

async function refundSmall(page: Page, orderId: string): Promise<void> {
    const address = `/admin/shop/orders/${orderId}/refund`;
    const target = { amountCents: SMALL_REFUND_CENTS, what: 'amount' };
    const preview = await page.request.post(`${address}/preview`, {
        data: { target },
    });
    const { key } = RefundPreview.parse(await preview.json());
    const asked = await page.request.post(address, {
        data: {
            previewKey: key,
            reason: 'Verzonnen reden',
            stock: [],
            target,
            work: 'refund',
        },
    });
    const { values } = Question.parse(await asked.json());
    const done = await page.request.post(address, {
        data: { confirmation: values.code },
    });
    expect(done.ok()).toBe(true);
}

test('the tax report of a year is right', async ({ ownerPage }) => {
    const view = await readView(ownerPage, YEAR);
    expect(rowsOf(view, 'Verschillen')).toEqual([]);
    await ownerPage.goto('/app/btw');
    await expect(ownerPage.getByText(/^Klopt: /)).toBeVisible();
    await expect(
        ownerPage.getByRole('heading', { name: 'Btw-percentages' }),
    ).toBeVisible();
    await expectAccessible(ownerPage, { within: 'main' });
});

test('scenario 2: a refund of today leaves the days before alone', async ({
    ownerPage,
}) => {
    const past = taxOf(addDays(TODAY, -364), addDays(TODAY, -1));
    const order = await findOrder(
        ownerPage,
        ({ paidCents, refunds, state }) =>
            state === OrderState.PickedUp &&
            paidCents > SMALL_REFUND_CENTS &&
            refunds.length === 0,
    );
    const [pastBefore, todayBefore] = await Promise.all([
        readView(ownerPage, past),
        readView(ownerPage, taxOf(TODAY, TODAY)),
    ]);
    await refundSmall(ownerPage, order.id);
    const backOf = (view: typeof pastBefore): number =>
        Number(rowsOf(view, 'Terugbetaald').at(-1)?.[NET] ?? 0);
    await expect
        .poll(async () =>
            backOf(await readView(ownerPage, taxOf(TODAY, TODAY))),
        )
        .toBe(backOf(todayBefore) - SMALL_REFUND_CENTS);
    const pastAfter = await readView(ownerPage, past);
    expect(rowsOf(pastAfter, TOTAL)).toEqual(rowsOf(pastBefore, TOTAL));
});

test('scenario 3: sale and refund of a cancelled order are both there', async ({
    ownerPage,
}) => {
    const order = await findOrder(
        ownerPage,
        ({ refunds, state }) =>
            state === OrderState.Cancelled && refunds.length > 0,
    );
    const file = await ownerPage.request.get(
        `${YEAR.replace('/tax?', '/tax/file?')}&report=tax-lines&type=csv`,
    );
    const lines = (await file.text())
        .split('\n')
        .map((line) => line.split(';'))
        .filter(([number]) => number === order.number);
    const kinds = new Set(lines.map((line) => line[3]));
    expect(kinds).toContain('Verkoop');
    expect(kinds).toContain('Terugbetaling');
    const cents = lines.map((line) =>
        Math.round(Number((line[10] ?? '').replace(',', '.')) * 100),
    );
    expect(cents.reduce((total, amount) => total + amount, 0)).toBe(0);
});

test('scenario 11: a payment that is missing here stands at Mollie', async ({
    ownerPage,
}) => {
    const lost = await inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select "id", "mollie_id" from "mollie_payment"
            where "outcome" = 'booked' and "mollie_id" is not null
            order by "paid_at" desc limit 1`;
        const { id, mollie_id: number } = Lost.parse(row);
        return { id, number };
    });
    const rename = (number: string): Promise<unknown> =>
        inDatabase(
            (sql) => sql`update "mollie_payment" set "mollie_id" = ${number}
                where "id" = ${lost.id}`,
        );
    await rename(`tr_verzonnen${Date.now()}`);
    try {
        const compared = await readView(
            ownerPage,
            YEAR.replace('/tax?', '/tax/mollie?'),
        );
        const numbers = rowsOf(compared, 'Alleen bij Mollie').flat();
        expect(numbers).toContain(lost.number);
    } finally {
        await rename(lost.number);
    }
});

test('scenario 16: an order made cheaper is lower once', async ({
    ownerPage,
}) => {
    const cheaper = await inDatabase(async (sql) => {
        const rows: unknown = await sql`select distinct "record"."visible_number"
            from "refund_record" as "refund"
            join "order_record" as "record"
                on "record"."order_id" = "refund"."order_id"
            where "refund"."purpose" = 'difference'
                and "refund"."state" in ('at_mollie', 'done')`;
        return z
            .array(Numbered)
            .parse(rows)
            .map((row) => row.visible_number);
    });
    test.skip(
        cheaper.length === 0,
        'The invented data has no order that became cheaper.',
    );
    const view = await readView(ownerPage, YEAR);
    const wrong = rowsOf(view, 'Verschillen').map(([number]) => number);
    expect(wrong.filter((number) => cheaper.includes(Number(number)))).toEqual(
        [],
    );
});

test('a difference is shown with its order and in every file', async ({
    ownerPage,
}) => {
    const changed = await inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select "amount"."id", "record"."visible_number"
            from "order_line_amount" as "amount"
            join "order_record" as "record"
                on "record"."order_id" = "amount"."order_id"
            join "amount_row" as "row"
                on "row"."order_id" = "amount"."order_id"
            where "record"."state" = 'picked_up'
                and "row"."tax_day" >= ${addDays(TODAY, -30)}
            limit 1`;
        const { id, visible_number: number } = Changed.parse(row);
        return { id, number: String(number) };
    });
    const add = (cents: number): Promise<unknown> =>
        inDatabase(
            (sql) => sql`update "order_line_amount"
                set "gross_cents" = "gross_cents" + ${cents},
                    "net_cents" = "net_cents" + ${cents}
                where "id" = ${changed.id}`,
        );
    await add(1);
    try {
        const days = `from=${addDays(TODAY, -30)}&to=${TODAY}`;
        await ownerPage.goto(`/app/btw?kind=own&${days}`);
        await expect(
            ownerPage.getByRole('link', { name: `#${changed.number}` }).first(),
        ).toBeVisible();
        const table = await downloadText(ownerPage, 'Tabel');
        expect(table.text.split('\n')[0]).toContain('Let op');
        const pdf = await downloadText(ownerPage, 'PDF');
        expect(pdf.text.startsWith('%PDF-')).toBe(true);
    } finally {
        await add(-1);
    }
});
