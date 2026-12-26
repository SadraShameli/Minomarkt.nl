import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { WayToPay } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import { TimeRule } from '../../../apps/medusa/src/modules/pickup/times.ts';
import { readSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import { addDish } from '../../../apps/medusa/src/workflows/cart/add-dish.ts';
import { calculateCart } from '../../../apps/medusa/src/workflows/cart/apply-amounts.ts';
import { makeCart } from '../../../apps/medusa/src/workflows/cart/make-cart.ts';
import { readCart } from '../../../apps/medusa/src/workflows/cart/read-cart.ts';
import { setDetails } from '../../../apps/medusa/src/workflows/cart/set-details.ts';
import type { OrderCartInput } from '../../../apps/medusa/src/workflows/place/check-before-order.ts';
import { placeOrder } from '../../../apps/medusa/src/workflows/place/place-order.ts';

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
        measuring: null,
        ...changes,
    };
}

export async function place(scope: MedusaContainer, input: OrderCartInput) {
    return (await placeOrder(scope).run({ input })).result;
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
