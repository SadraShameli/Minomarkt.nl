import { ReportBlockKind, ReportView } from '@minomarkt/shared/shapes/report';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect } from '../fixtures/shop.ts';

const Orders = z.object({ orders: z.array(z.object({ id: z.string() })) });

const Order = z.object({
    id: z.string(),
    number: z.string(),
    paidCents: z.number(),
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

export async function findOrder(
    page: Page,
    isWanted: (order: FoundOrder) => boolean,
): Promise<FoundOrder> {
    const list = await page.request.get('/admin/orders?fields=id&limit=100');
    for (const { id } of Orders.parse(await list.json()).orders) {
        const order = await readOrder(page, id);
        if (isWanted(order)) {
            return order;
        }
    }
    throw new Error('The invented data has no such order.');
}

export async function downloadText(
    page: Page,
    button: string,
): Promise<{ name: string; text: string }> {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { exact: true, name: button }).click();
    const file = await waiting;
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) {
        chunks.push(Buffer.from(chunk));
    }
    return {
        name: file.suggestedFilename(),
        text: Buffer.concat(chunks).toString('latin1'),
    };
}
