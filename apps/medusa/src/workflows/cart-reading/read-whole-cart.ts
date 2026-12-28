import type { MedusaContainer } from '@medusajs/framework/types';

import { underCartLock } from '~/lib/locks';
import { readCart, type ShopCart } from '~/workflows/cart/read-cart';

function isWhole({ lines }: ShopCart): boolean {
    return lines.every(({ vatRate }) => vatRate !== null);
}

export async function readWholeCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<ShopCart> {
    const cart = await readCart(scope, cartId);
    return isWhole(cart)
        ? cart
        : underCartLock(scope, cartId, () => readCart(scope, cartId));
}
