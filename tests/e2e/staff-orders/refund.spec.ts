import { RefundAnswer } from '@minomarkt/tests/fakes/mollie/store';
import {
    OrderState,
    RefundState,
    RefundWay,
    VatClass,
} from '@minomarkt/shared/values/order';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { readSetting } from '../fixtures/settings.ts';
import {
    type DeskOrder,
    euros,
    expect,
    openOrder,
    section,
    test,
} from './desk.ts';

const LONG_ANSWER_MS = 90_000;
const REASON = 'Verzonnen reden';

const Refunds = z.object({ count: z.int() });

async function startRefund(page: Page, order: DeskOrder): Promise<Locator> {
    await openOrder(page, order);
    await section(page, 'Betaling en terugbetalingen')
        .getByRole('button', { name: 'Terugbetalen…' })
        .click();
    const modal = page.getByRole('dialog');
    await expect(
        modal.getByRole('heading', {
            name: `Bestelling #${order.number} terugbetalen`,
        }),
    ).toBeVisible();
    return modal;
}

async function giveReason(modal: Locator): Promise<void> {
    await modal.getByRole('button', { name: 'Verder' }).click();
    await modal.getByLabel('Reden').fill(REASON);
    await modal.getByRole('button', { name: 'Controleren' }).click();
}

async function chooseAmount(modal: Locator, amount: string): Promise<void> {
    await modal.getByRole('radio', { name: 'Een bedrag' }).click();
    await modal.getByLabel('Bedrag in euro').fill(amount);
}

async function countAtMollie(paymentId: string): Promise<number> {
    const answer = await fetch(
        `${readSetting('MOLLIE_API_ENDPOINT')}payments/${paymentId}/refunds`,
        { headers: { authorization: 'Bearer test_verzonnen' } },
    );
    return Refunds.parse(await answer.json()).count;
}

test(
    'scenario 16: one dish of three goes back, and the order keeps its state',
    async ({ desk, menu, mollie, ownerPage, page }) => {
        const cake = await menu.dish({ place: 1 });
        const others = [await menu.dish(), await menu.dish({ place: 2 })];
        const order = await desk.paid(page, mollie, {
            dishAddresses: [cake, ...others].map(({ address }) => address),
        });
        const { lines, paidCents } = await desk.read(order);
        const line = lines.find(({ name }) => name === cake.name);
        const cents = line?.amounts[0]?.netCents ?? 0;
        expect(cents).toBeGreaterThan(0);

        const modal = await startRefund(ownerPage, order);
        await modal.getByLabel(cake.name).fill('1');
        await giveReason(modal);
        await expect(modal).toContainText('Btw 9%');
        await expect(modal).toContainText(REASON);
        await expectAccessible(ownerPage, { within: '[role=dialog]' });
        await modal.getByRole('button', { name: /^Betaal .* terug$/ }).click();
        await expect(
            ownerPage.getByText('De terugbetaling staat bij de bestelling.'),
        ).toBeVisible();

        const after = await desk.read(order);
        expect(after.state).toBe(OrderState.Received);
        expect(after.refunds).toMatchObject([
            { amountCents: cents, reason: REASON, way: RefundWay.Online },
        ]);
        expect(after.leftToRefundCents).toBe(paidCents - cents);
        expect(
            after.lines.map(({ refundedPieces }) => refundedPieces).toSorted(),
        ).toEqual([0, 0, 1]);
    },
);

test('scenario 17: a free amount is shown per VAT rate before it goes', async ({
    desk,
    make,
    menu,
    mollie,
    ownerPage,
    page,
}) => {
    const bag = await menu.shown(
        await make.dish({ change: { vat_class: VatClass.High } }),
    );
    const order = await desk.paid(page, mollie, {
        dishAddresses: [(await menu.dish({ from: 500 })).address, bag.address],
    });
    const modal = await startRefund(ownerPage, order);
    await chooseAmount(modal, '5,00');
    await giveReason(modal);
    await expect(modal).toContainText('Btw 9%');
    await expect(modal).toContainText('Btw 21%');
    await expect(modal).toContainText(euros(500));
    expect((await desk.read(order)).refunds).toEqual([]);
});

test('scenario 18: without an answer Mollie is asked first, and pays once', async ({
    desk,
    mollie,
    page,
}) => {
    const order = await desk.paid(page, mollie, {}, RefundAnswer.NoAnswer);
    const path = `/${order.orderId}/refund`;
    const { leftToRefundCents, payments } = await desk.read(order);
    const paymentId = payments[0]?.mollieNumber ?? '';
    await desk.confirmed(
        path,
        {
            ...(await desk.previewRefund(order, 100)),
            reason: REASON,
            stock: [],
            work: 'refund',
        },
        LONG_ANSWER_MS,
    );
    const [refund] = (await desk.read(order)).refunds;
    expect(refund?.state).toBe(RefundState.Requested);
    expect(await countAtMollie(paymentId)).toBe(1);

    await desk.confirmed(
        path,
        { refundId: refund?.id, work: 'again' },
        LONG_ANSWER_MS,
    );
    const after = await desk.read(order);
    expect(await countAtMollie(paymentId)).toBe(1);
    expect(after.refunds).toHaveLength(1);
    expect(after.leftToRefundCents).toBe(leftToRefundCents - 100);
});

test('scenario 19: money of an order paid in the shop goes back by hand', async ({
    desk,
    ownerPage,
}) => {
    const order = await desk.order();
    await desk.ready(order);
    await desk.step(order, OrderState.PickedUp);
    const modal = await startRefund(ownerPage, order);
    await chooseAmount(modal, '2,50');
    await giveReason(modal);
    await expect(modal).toContainText('zelf teruggeven');
    await modal
        .getByRole('button', {
            name: /^Vastleggen dat ik .*2,50 heb teruggegeven$/,
        })
        .click();
    await expect(
        section(ownerPage, 'Betaling en terugbetalingen').getByText(
            'Zelf teruggegeven',
        ),
    ).toBeVisible();
    expect((await desk.read(order)).refunds).toMatchObject([
        { amountCents: 250, state: RefundState.Done, way: RefundWay.ByHand },
    ]);
});

test('scenario 20: more than is left is refused with what is left', async ({
    desk,
    mollie,
    ownerPage,
    page,
}) => {
    const order = await desk.paid(page, mollie);
    const { leftToRefundCents } = await desk.read(order);
    const modal = await startRefund(ownerPage, order);
    await chooseAmount(modal, '999,00');
    await modal.getByRole('button', { name: 'Verder' }).click();
    const refusal = modal.getByRole('alert');
    await expect(refusal).toContainText('terug te betalen');
    await expect(refusal).toContainText(euros(leftToRefundCents));
    expect((await desk.read(order)).refunds).toEqual([]);
});
