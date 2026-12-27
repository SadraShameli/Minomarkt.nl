import { SendFaultName } from '@minomarkt/medusa/src/lib/sending';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import loadCatalogue from '@minomarkt/medusa/src/start-data/020-catalogue';
import {
    readMessages,
    readMessagesOfOrder,
} from '@minomarkt/medusa/src/workflows/messages/message-overview';
import { ShopMode } from '@minomarkt/shared/mode';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { addDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { findStartDishes } from '../money/invented-order.ts';
import { inputFor, newCart, place } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';

const RECEIVER = 'anna@example.test';
const WITHIN = { interval: 1000, timeout: 150_000 };
const LONGEST_TEST_MS = 240_000;

let shop: StartedShop;
let system: SystemService;
let dishId: string;

async function saveSender(): Promise<void> {
    await system.changeSetting({
        change: (stored) => ({ ...stored, email: 'shop@example.test' }),
        encryptedKeys: {},
        group: SettingGroup.Company,
        person: 'staff_invented',
    });
    forgetSettings(SettingGroup.Company);
}

beforeAll(async () => {
    shop = await startShop({
        mode: ShopMode.Test,
        settings: { TEST_RECEIVERS: RECEIVER },
    });
    system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    await saveSender();
    await loadCatalogue({ container: shop.scope, args: [] });
    [dishId = ''] = await findStartDishes(shop.scope, 1);
});

afterAll(() => shop.stop());

async function order(): Promise<string> {
    const cartId = await newCart(shop.scope, dishId);
    const input = await inputFor(shop.scope, cartId);
    return (await place(shop.scope, input)).orderId;
}

async function confirmationOf(orderId: string) {
    const [row] = await system.listMessages({
        kind: MessageKind.OrderConfirmed,
        subject: `order:${orderId}`,
    });
    return row;
}

describe('the mail service gives no way in', () => {
    it(
        'goes on with ordering, and the message waits and is shown',
        async () => {
            const first = await order();
            await vi.waitFor(async () => {
                expect(await confirmationOf(first)).toMatchObject({
                    attempts: 1,
                    channel: MessageChannel.Email,
                    last_error: SendFaultName.KeyMissing,
                    receiver: RECEIVER,
                    state: MessageState.Open,
                });
            }, WITHIN);
            const waiting = await confirmationOf(first);
            expect(waiting?.due_at.getTime()).toBeGreaterThan(Date.now());
            expect(waiting?.values).not.toBeNull();

            const second = await order();
            const records = await shop.scope
                .resolve<OrdersService>(ORDERS_MODULE)
                .listOrderRecords({ order_id: [first, second] });
            expect(records.map(({ state }) => state)).toEqual([
                OrderState.Received,
                OrderState.Received,
            ]);

            const shown = {
                error: SendFaultName.KeyMissing,
                id: waiting?.id,
                state: MessageState.Open,
            };
            expect(await readMessagesOfOrder(shop.scope, first)).toContainEqual(
                expect.objectContaining(shown),
            );
            expect(
                await system.listMessages({ kind: AlertKind.KeysUnreadable }),
            ).toContainEqual(expect.objectContaining({ place: 'dashboard' }));
            const now = new Date();
            const { messages } = await readMessages(
                shop.scope,
                MessageState.Open,
                { from: addDays(now, -1), until: addDays(now, 1) },
            );
            expect(messages).toContainEqual(expect.objectContaining(shown));
        },
        LONGEST_TEST_MS,
    );
});
