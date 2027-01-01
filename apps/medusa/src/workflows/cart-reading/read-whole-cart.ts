import type { MedusaContainer } from '@medusajs/framework/types';

import { underCartLock } from '~/lib/locks';
import { readCart, type ShopCart } from '~/workflows/cart/read-cart';

function isWhole({ lines }: ShopCart): boolean {
    return lines.every(({ vatRate }) => vatRate !== null);
}

export async function readWholeCart(
    scope: MedusaContainer,
    cartId: string,
    check?: (cart: ShopCart) => void,
): Promise<ShopCart> {
    const read = async (): Promise<ShopCart> => {
        const cart = await readCart(scope, cartId);
        check?.(cart);
        return cart;
    };
    const cart = await read();
    return isWhole(cart) ? cart : underCartLock(scope, cartId, read);
}
