import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { WayToPay } from '@minomarkt/shared/values/order';

import { changeOrder } from '../../apps/medusa/src/workflows/orders/change-order.ts';
import { previewChange } from '../../apps/medusa/src/workflows/orders/preview-change.ts';
import { readLines } from '../../apps/medusa/src/workflows/place/save-line-amounts.ts';
import { askedBy } from '../integration/money/invented-order.ts';
import type { MoneyShop } from './shop.ts';

type Wanted = Pick<ChangeOrderInput, 'lines' | 'newDishes' | 'newPackages'>;

export async function changeDishes(
    shop: MoneyShop,
    owner: Actor,
    orderId: string,
    wanted: Partial<Wanted>,
    payDifference: WayToPay = WayToPay.Online,
): Promise<void> {
    const lines = await readLines(shop.scope, orderId);
    const change: Wanted = {
        lines: lines.map(({ lineId, pieces }) => ({ lineId, pieces })),
        newDishes: [],
        newPackages: [],
        ...wanted,
    };
    const asked = askedBy(owner);
    const { key } = await previewChange(shop.scope, {
        ...change,
        actor: asked.actor,
        orderId,
        payDifference,
    });
    await changeOrder(shop.scope, {
        ...asked,
        ...change,
        orderId,
        payDifference,
        previewKey: key,
        tellCustomer: false,
    });
}
