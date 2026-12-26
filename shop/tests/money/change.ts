import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import { WayToPay } from '@minomarkt/shared/values/order';

import { changeOrder } from '../../apps/medusa/src/workflows/orders/change-order.ts';
import { previewChange } from '../../apps/medusa/src/workflows/orders/preview-change.ts';
import { readLines } from '../../apps/medusa/src/workflows/place/save-line-amounts.ts';
import { askedBy } from '../integration/money/invented-order.ts';
import type { MoneyShop } from './shop.ts';

type Wanted = Pick<ChangeOrderInput, 'lines' | 'newDishes' | 'newPackages'>;

export async function changeDishes(
    shop: MoneyShop,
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
    const { key } = await previewChange(shop.scope, { orderId, ...change });
    await changeOrder(shop.scope, {
        ...askedBy(await shop.newStaff()),
        ...change,
        orderId,
        payDifference,
        previewKey: key,
        tellCustomer: false,
    });
}
