import { randomUUID } from 'node:crypto';

import type { PlacedOrder } from '@minomarkt/shared/shapes/order';
import {
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import type { Locator, Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { expect } from '../fixtures/shop.ts';
import type { Store } from '../fixtures/store.ts';

const OrderOfGuest = z.object({
    amounts: z.unknown(),
    contact: z.object({ firstName: z.string(), phone: z.string() }),
    state: z.enum(OrderState),
});

export interface Guest {
    readonly firstName: string;
    readonly order: PlacedOrder;
    readonly phone: string;
}

export interface InventedAccount {
    readonly email: string;
    readonly id: string;
    readonly name: string;
}

export async function readOrder(page: Page, orderId: string) {
    const answer = await page.request.get(
        dashboard(`/admin/shop/orders/${orderId}`),
    );
    expect(answer.ok()).toBe(true);
    return OrderOfGuest.parse(await answer.json());
}

export async function makeGuest(page: Page, store: Store): Promise<Guest> {
    const order = await store.order();
    const { contact } = await readOrder(page, order.orderId);
    return { ...contact, order };
}

export async function takeSteps(
    page: Page,
    orderId: string,
    steps: readonly OrderState[],
): Promise<void> {
    for (const to of steps) {
        const { state } = await readOrder(page, orderId);
        const answer = await page.request.post(
            dashboard(`/admin/shop/orders/${orderId}/step`),
            { data: { key: randomUUID(), seenState: state, to } },
        );
        expect(answer.ok(), `to ${to}: ${answer.status()}`).toBe(true);
    }
}

export function handOver(page: Page, orderId: string): Promise<void> {
    return takeSteps(page, orderId, [
        OrderState.Preparing,
        OrderState.Ready,
        OrderState.PickedUp,
    ]);
}

export async function makeAccount(points = 0): Promise<InventedAccount> {
    const key = randomUUID();
    const account = {
        email: `${key}@example.test`,
        id: `cus_${key}`,
        name: `Klant${key.slice(0, 8)}`,
    };
    await inDatabase((sql) =>
        sql.begin(async (work) => {
            await work`insert into "customer" ("id", "email", "first_name", "has_account") values (${account.id}, ${account.email}, ${account.name}, true)`;
            if (points !== 0) {
                await work`insert into "points_entry" ("id", "customer_id", "kind", "cause", "points", "state", "key") values (${`pointsent_${key}`}, ${account.id}, ${points > 0 ? PointsKind.Earned : PointsKind.Reversed}, 'picked_up', ${points}, ${PointsState.Final}, ${key})`;
            }
        }),
    );
    return account;
}

export function block(page: Page, title: string): Locator {
    return page
        .getByRole('heading', { exact: true, level: 2, name: title })
        .locator('xpath=ancestor::div[2]');
}

export function question(page: Page): Locator {
    return page.getByRole('alertdialog');
}
