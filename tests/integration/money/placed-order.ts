import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { calculateCart } from '@minomarkt/medusa/src/workflows/cart/apply-amounts';
import { makeCart } from '@minomarkt/medusa/src/workflows/cart/make-cart';
import { readCart } from '@minomarkt/medusa/src/workflows/cart/read-cart';
import { setDetails } from '@minomarkt/medusa/src/workflows/cart/set-details';
import { placeOrder } from '@minomarkt/medusa/src/workflows/place/place-order';
import {
    makeReady,
    startPreparing,
} from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    OrderSource,
    OrderState,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { askedBy, inventDish, type inventStaff } from './invented-order.ts';

export type Person = Awaited<ReturnType<typeof inventStaff>>;

export interface PlacedOrder {
    readonly orderId: string;
    readonly totalCents: number;
}

let placed = 0;

export function guest() {
    return {
        actor: { kind: ActorKind.Guest },
        channel: Channel.Site,
        key: randomUUID(),
    };
}

export async function prepareSale(scope: MedusaContainer): Promise<string> {
    const { productId } = await inventDish(scope);
    const [channel] = await scope
        .resolve(Modules.SALES_CHANNEL)
        .listSalesChannels({}, { take: 1 });
    await scope.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.PRODUCT]: { product_id: productId },
        [Modules.SALES_CHANNEL]: { sales_channel_id: channel?.id ?? '' },
    });
    await scope.resolve<LedgerService>(LEDGER_MODULE).createVatRates([
        { class: VatClass.Low, rate: 900, valid_from: '2020-01-01' },
        { class: VatClass.High, rate: 2100, valid_from: '2020-01-01' },
    ]);
    await scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => stored,
        encryptedKeys: { mollieKey: encryptText('test_invented') },
        group: SettingGroup.Keys,
        person: null,
    });
    forgetSettings(SettingGroup.Keys);
    return productId;
}

export async function placeCashOrder(
    scope: MedusaContainer,
    dishId: string,
): Promise<PlacedOrder> {
    placed += 1;
    const hour = 13 + (placed % 7);
    const pickup = {
        day: addDays(dayOf(new Date()), 1 + (placed % 5)),
        end: `${hour}:15`,
        start: `${hour}:00`,
    };
    const { result: cart } = await makeCart(scope).run({ input: guest() });
    const { cartId } = cart;
    await addDish(scope).run({
        input: { ...guest(), cartId, choices: [], dishId, pieces: 2 },
    });
    await setDetails(scope).run({
        input: {
            ...guest(),
            cartId,
            details: {
                email: 'anna@example.test',
                firstName: 'Anna',
                note: '',
                phone: '0612345678',
                pickup,
            },
        },
    });
    const { amounts } = await calculateCart(
        scope,
        await readCart(scope, cartId),
    );
    const totalCents = amounts.total.netCents;
    const { orderId } = await placeOrder(scope, {
        ...guest(),
        agreedChanges: [],
        cartId,
        expectedTotalCents: totalCents,
        language: Locale.Dutch,
        measuring: null,
        method: null,
        orderPass: null,
        origin: { detail: '', source: OrderSource.Direct },
        overTheLimit: false,
        pickup,
        pickupConfirmed: true,
        way: WayToPay.Cash,
    });
    return { orderId, totalCents };
}

export async function cook(
    scope: MedusaContainer,
    person: Person,
    orderId: string,
    until: typeof OrderState.Preparing | typeof OrderState.Ready,
): Promise<void> {
    await startPreparing(scope).run({
        input: { ...askedBy(person), orderId },
    });
    if (until === OrderState.Ready) {
        await makeReady(scope).run({ input: { ...askedBy(person), orderId } });
    }
}
