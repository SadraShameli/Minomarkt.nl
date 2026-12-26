import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import {
    OrderSource,
    OrderState,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { LEDGER_MODULE } from '../../../apps/medusa/src/modules/ledger/index.ts';
import type { LedgerService } from '../../../apps/medusa/src/modules/ledger/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptText } from '../../../apps/medusa/src/modules/system/settings/cipher.ts';
import { forgetSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import { addDish } from '../../../apps/medusa/src/workflows/cart/add-dish.ts';
import { calculateCart } from '../../../apps/medusa/src/workflows/cart/apply-amounts.ts';
import { makeCart } from '../../../apps/medusa/src/workflows/cart/make-cart.ts';
import { readCart } from '../../../apps/medusa/src/workflows/cart/read-cart.ts';
import { setDetails } from '../../../apps/medusa/src/workflows/cart/set-details.ts';
import { makeReady } from '../../../apps/medusa/src/workflows/orders/make-ready.ts';
import { startPreparing } from '../../../apps/medusa/src/workflows/orders/start-preparing.ts';
import { placeOrder } from '../../../apps/medusa/src/workflows/place/place-order.ts';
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
    const { result } = await placeOrder(scope).run({
        input: {
            ...guest(),
            agreedChanges: [],
            cartId,
            expectedTotalCents: totalCents,
            measuring: null,
            method: null,
            orderPass: null,
            origin: { detail: '', source: OrderSource.Direct },
            overTheLimit: false,
            pickup,
            pickupConfirmed: true,
            way: WayToPay.Cash,
        },
    });
    return { orderId: result.orderId, totalCents };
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
