'use server';

import { forgetCart } from '~/features/cart/server/cart-cookie';
import { clearSession, readSession } from '~/server/session';
import { endCustomerSession } from '~/server/shop';

export async function endSession(): Promise<void> {
    if ((await readSession()) !== null) {
        await endCustomerSession();
    }
    await clearSession();
    await forgetCart();
}
