import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { WayToPay } from '@minomarkt/shared/values/order';

import { changeOrder } from '../../apps/medusa/src/workflows/orders/change-order.ts';
import { previewChange } from '../../apps/medusa/src/workflows/orders/preview-change.ts';
import { askedBy } from '../integration/money/invented-order.ts';
import type { MoneyShop } from './shop.ts';

export type WantedChange = Partial<
    Pick<
        ChangeOrderInput,
        'lines' | 'newDishes' | 'newPackages' | 'payDifference'
    >
>;

export async function prepareChange(
    { scope }: MoneyShop,
    owner: Actor,
    orderId: string,
    wanted: WantedChange,
): Promise<{
    readonly input: ChangeOrderInput;
    readonly preview: ChangePreview;
}> {
    const change = {
        lines: [],
        newDishes: [],
        newPackages: [],
        orderId,
        payDifference: WayToPay.Online,
        ...wanted,
    };
    const preview = await previewChange(scope, {
        ...change,
        actor: owner,
    });
    return {
        input: {
            ...askedBy(owner),
            ...change,
            previewKey: preview.key,
            tellCustomer: false,
        },
        preview,
    };
}

export async function changeDishes(
    shop: MoneyShop,
    owner: Actor,
    orderId: string,
    wanted: WantedChange,
): Promise<ChangePreview> {
    const { input, preview } = await prepareChange(
        shop,
        owner,
        orderId,
        wanted,
    );
    await changeOrder(shop.scope, input);
    return preview;
}
