import { buffer } from 'node:stream/consumers';

import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { ReportBlockKind, ReportView } from '@minomarkt/shared/shapes/report';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import type { MolliePage } from '../fixtures/mollie.ts';
import { expect } from '../fixtures/shop.ts';
import type { CartWish, Store } from '../fixtures/store.ts';

const PAID_WITHIN_MS = 60_000;

const Order = z.object({
    id: z.string(),
    lines: z.array(z.object({ id: z.string() })),
    number: z.string(),
    paidCents: z.number(),
    pickup: z.nullable(ChosenTime),
    refunds: z.array(z.object({ id: z.string() })),
    state: z.enum(OrderState),
    toCollectCents: z.number(),
    way: z.enum(WayToPay),
});

export type FoundOrder = z.infer<typeof Order>;

export async function readView(
    page: Page,
    address: string,
): Promise<ReportView> {
    const answer = await page.request.get(address);
    expect(answer.status(), address).toBe(200);
    return ReportView.parse(await answer.json());
}

export function figureOf(
    { blocks }: ReportView,
    title: string,
    label: string,
): number {
    const block = blocks.find((one) => one.title === title);
    const found =
        block?.kind === ReportBlockKind.Figures
            ? block.figures.find((one) => one.label === label)
            : undefined;
    return Number(found?.value?.value ?? 0);
}

export function rowsOf(
    { blocks }: ReportView,
    title: string,
): (number | string | null)[][] {
    const block = blocks.find((one) => one.title === title);
    return block?.kind === ReportBlockKind.Table
        ? block.rows.map((row) => row.map((cell) => cell?.value ?? null))
        : [];
}

export async function readOrder(page: Page, id: string): Promise<FoundOrder> {
    const answer = await page.request.get(`/admin/shop/orders/${id}`);
    return Order.parse(await answer.json());
}

interface Paying {
    readonly mollie: MolliePage;
    readonly owner: Page;
    readonly page: Page;
    readonly store: Store;
}

export async function payOrder(
    { mollie, owner, page, store }: Paying,
    wish: CartWish = {},
): Promise<FoundOrder> {
    const { orderId, payAddress } = await store.order(WayToPay.Online, wish);
    await page.goto(payAddress ?? '');
    await mollie.answer(PaymentChoice.Paid);
    await expect
        .poll(async () => (await readOrder(owner, orderId)).state, {
            timeout: PAID_WITHIN_MS,
        })
        .toBe(OrderState.Received);
    return readOrder(owner, orderId);
}

export async function downloadText(
    page: Page,
    button: string,
): Promise<{ name: string; text: string }> {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { exact: true, name: button }).click();
    const file = await waiting;
    const content = await buffer(await file.createReadStream());
    return {
        name: file.suggestedFilename(),
        text: content.toString('latin1'),
    };
}
