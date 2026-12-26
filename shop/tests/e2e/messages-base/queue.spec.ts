import { randomInt, randomUUID } from 'node:crypto';

import { CartAnswer, CartView } from '@minomarkt/shared/shapes/cart';
import { Menu } from '@minomarkt/shared/shapes/catalogue';
import { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { PlacedOrder } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { PickupTimeState, WayToPay } from '@minomarkt/shared/values/order';
import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';

const Order = z.object({
    contact: z.object({ email: z.string().nullable(), phone: z.string() }),
});

const PHONE_NUMBERS = 100_000_000;
const PHONE_DIGITS = 8;

function inventPhone(): string {
    const digits = String(randomInt(PHONE_NUMBERS));
    return `06${digits.padStart(PHONE_DIGITS, '0')}`;
}

async function send<Schema extends z.ZodType>(
    store: APIRequestContext,
    path: string,
    schema: Schema,
    data: object = {},
): Promise<z.output<Schema>> {
    const answer = await store.post(`/store/shop/cart${path}`, {
        data: { key: randomUUID(), ...data },
    });
    expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
    return schema.parse(await answer.json());
}

async function findDish(store: APIRequestContext): Promise<string> {
    const answer = await store.get('/store/shop/menu');
    const dish = Menu.parse(await answer.json()).dishes.find(
        ({ availability, hasChoices }) =>
            availability === DishAvailability.Available && !hasChoices,
    );
    if (dish === undefined) {
        throw new Error('The invented menu has no dish without choices.');
    }
    return dish.id;
}

async function findTime(
    store: APIRequestContext,
    cart: string,
): Promise<ChosenTime> {
    const answer = await store.get('/store/shop/pickup', { params: { cart } });
    const free = PickupForCart.parse(await answer.json()).days.flatMap(
        ({ day, times }) =>
            times
                .filter(({ state }) => state === PickupTimeState.Free)
                .map(({ end, start }) => ({ day, end, start })),
    );
    const last = free.at(-1);
    if (last === undefined) {
        throw new Error('The invented shop has no free time.');
    }
    return last;
}

async function orderWithoutAddress(
    store: APIRequestContext,
): Promise<PlacedOrder> {
    const { cartId } = await send(store, '', CartAnswer);
    await send(store, `/${cartId}/dishes`, z.unknown(), {
        choices: [],
        dishId: await findDish(store),
        pieces: 1,
    });
    const pickup = await findTime(store, cartId);
    const { amounts } = await send(store, `/${cartId}/details`, CartView, {
        details: {
            firstName: 'Anna',
            phone: inventPhone(),
            pickup,
            way: WayToPay.Cash,
        },
    });
    return send(store, `/${cartId}/place`, PlacedOrder, {
        agreedChanges: [],
        cardToken: null,
        expectedTotalCents: amounts.total.netCents,
        measuring: null,
        method: null,
        orderPass: null,
        origin: { detail: '', source: 'direct' },
        pickup,
        pickupConfirmed: true,
        way: WayToPay.Cash,
    });
}

test('guest without an address: the SMS is queued', async ({
    messages,
    playwright,
    staffPage,
}) => {
    const store = await playwright.request.newContext({
        baseURL: readSetting('MEDUSA_URL'),
        extraHTTPHeaders: {
            'x-publishable-api-key': readSetting('MEDUSA_PUBLISHABLE_KEY'),
            'x-site-key': readSetting('SITE_KEY'),
            'x-visitor-ip': `10.0.${randomInt(256)}.${randomInt(256)}`,
        },
    });
    const { number, orderId, payAddress } = await orderWithoutAddress(store);
    await store.dispose();
    expect(payAddress).toBeNull();
    const answer = await staffPage.request.get(
        `/admin/shop/orders/${orderId}`,
    );
    const { contact } = Order.parse(await answer.json());
    expect(contact.email).toBeNull();
    const { text } = await messages.waitFor({
        channel: MessageChannel.Sms,
        kind: MessageKind.OrderConfirmedSms,
        receiver: contact.phone,
    });
    expect(text).toContain(number);
    await staffPage.goto(`/app/orders/${orderId}`);
    await expect(
        staffPage.getByRole('row', {
            name: /Bevestiging zonder e-mailadres/,
        }),
    ).toHaveCount(1);
});
