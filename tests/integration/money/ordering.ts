import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { TimeRule } from '@minomarkt/medusa/src/modules/pickup/times';
import { readSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { calculateCart } from '@minomarkt/medusa/src/workflows/cart/apply-amounts';
import { makeCart } from '@minomarkt/medusa/src/workflows/cart/make-cart';
import { readCart } from '@minomarkt/medusa/src/workflows/cart/read-cart';
import { setDetails } from '@minomarkt/medusa/src/workflows/cart/set-details';
import type { OrderCartInput } from '@minomarkt/medusa/src/workflows/place/check-before-order';
import { placeOrder } from '@minomarkt/medusa/src/workflows/place/place-order';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { Locale } from '@minomarkt/shared/values/locale';
import { WayToPay } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

let times = 0;

export function nextTime(): ChosenTime {
    times += 1;
    return {
        day: addDays(dayOf(new Date()), (times % 5) + 1),
        start: `${13 + (times % 7)}:00`,
        end: `${13 + (times % 7)}:15`,
    };
}

export function guest() {
    return {
        actor: { kind: ActorKind.Guest },
        channel: Channel.Site,
        key: randomUUID(),
    };
}

export async function newCart(
    scope: MedusaContainer,
    dishId: string,
    pickup: ChosenTime = nextTime(),
): Promise<string> {
    const { result } = await makeCart(scope).run({ input: guest() });
    const { cartId } = result;
    await addDish(scope).run({
        input: { ...guest(), cartId, dishId, pieces: 2, choices: [] },
    });
    await setDetails(scope).run({
        input: {
            ...guest(),
            cartId,
            details: {
                firstName: 'Anna',
                phone: '0612345678',
                email: 'anna@example.test',
                note: 'Graag warm',
                pickup,
            },
        },
    });
    return cartId;
}

export async function inputFor(
    scope: MedusaContainer,
    cartId: string,
    changes: Partial<OrderCartInput> = {},
): Promise<OrderCartInput> {
    const cart = await readCart(scope, cartId);
    const { amounts } = await calculateCart(scope, cart);
    return {
        ...guest(),
        cartId,
        expectedTotalCents: amounts.total.netCents,
        agreedChanges: [],
        pickup: cart.notes.pickup ?? nextTime(),
        pickupConfirmed: true,
        way: WayToPay.Cash,
        method: null,
        orderPass: null,
        overTheLimit: false,
        origin: { source: 'direct', detail: '' },
        language: Locale.Dutch,
        measuring: null,
        ...changes,
    };
}

export function place(scope: MedusaContainer, input: OrderCartInput) {
    return placeOrder(scope, input);
}

export async function fillTime(
    scope: MedusaContainer,
    chosen: ChosenTime,
    alreadyTaken = 0,
): Promise<void> {
    const rules = {
        pickup: await readSettings(SettingGroup.Pickup),
        hours: await readSettings(SettingGroup.Hours),
    };
    const service = scope.resolve<PickupService>(PICKUP_MODULE);
    for (let at = alreadyTaken; at < rules.pickup.ordersPerSlot; at += 1) {
        await service.take(scope, {
            ...rules,
            owner: { cartId: `cart_${randomUUID()}` },
            wanted: { rule: TimeRule.Offered, chosen, onlyDay: null },
            holdUntil: null,
            mayGoOver: null,
        });
    }
}
