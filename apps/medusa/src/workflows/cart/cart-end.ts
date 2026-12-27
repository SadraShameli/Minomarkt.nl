import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { type CartDays, daysOfCart } from '@minomarkt/shared/cart-days';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { addDays, max } from 'date-fns';
import { z } from 'zod';

import { readSettings } from '~/modules/system/settings/read';

import { StoredNotes } from './read-cart.ts';

const StoredStay = z.object({
    customer_id: z.string().nullish(),
    metadata: z.object({ shop: StoredNotes.optional() }).nullish(),
});

export interface CartStay {
    readonly hasAccount: boolean;
    readonly keptUntil: Moment | null;
}

export function laterEndOfCart(
    { hasAccount, keptUntil }: CartStay,
    days: CartDays,
    now: Date,
): Moment {
    return max([
        new Date(keptUntil ?? now),
        addDays(now, daysOfCart(days, hasAccount)),
    ]).toISOString();
}

export async function firstEndOfCart(hasAccount: boolean): Promise<Moment> {
    const days = await readSettings(SettingGroup.Ordering);
    return addDays(new Date(), daysOfCart(days, hasAccount)).toISOString();
}

async function isAccount(
    scope: MedusaContainer,
    customerId: string | null | undefined,
): Promise<boolean> {
    if (!customerId) {
        return false;
    }
    const customers = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { has_account: true, id: customerId },
            { select: ['id'], take: 1 },
        );
    return customers.length > 0;
}

export async function readCartStay(
    scope: MedusaContainer,
    cartId: string,
): Promise<CartStay | null> {
    const [found] = await scope.resolve(Modules.CART).listCarts(
        { id: cartId },
        {
            select: ['id', 'customer_id', 'metadata'],
            take: 1,
        },
    );
    if (found === undefined) {
        return null;
    }
    const cart = StoredStay.parse(found);
    return {
        hasAccount: await isAccount(scope, cart.customer_id),
        keptUntil: cart.metadata?.shop?.keptUntil ?? null,
    };
}
