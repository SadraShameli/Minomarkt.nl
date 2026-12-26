import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readSettings } from '../../modules/system/settings/read.ts';
import {
    type CheckedCoupon,
    checkCoupons,
    staysOnCart,
} from './check-coupon.ts';
import type { ShopCart } from './read-cart.ts';

const WithCode = z.object({ code: z.string() });

export async function readWelcomeCode(
    scope: MedusaContainer,
): Promise<string | null> {
    const { enabled, promotionId } = await readSettings(SettingGroup.Welcome);
    if (!enabled || promotionId === null) {
        return null;
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'promotion',
            fields: ['code'],
            filters: { id: promotionId },
        });
    return data[0] === undefined ? null : WithCode.parse(data[0]).code;
}

export async function readRememberedCode(
    scope: MedusaContainer,
    { notes }: Pick<ShopCart, 'notes'>,
): Promise<string | null> {
    return notes.rememberedWelcome ? readWelcomeCode(scope) : null;
}

export function wantsPoints({
    customer,
    notes,
}: Pick<ShopCart, 'customer' | 'notes'>): boolean {
    return customer !== null && notes.pointsWanted > 0;
}

export function isOnCart(
    { notes }: Pick<ShopCart, 'notes'>,
    code: string,
): boolean {
    return notes.discountOrder.includes(code);
}

export async function checkWithRemembered(
    scope: MedusaContainer,
    cart: ShopCart,
    codes: readonly string[],
): Promise<CheckedCoupon[]> {
    const remembered = await readRememberedCode(scope, cart);
    if (remembered !== null && isOnCart(cart, remembered)) {
        return checkCoupons(scope, cart, [...codes, remembered]);
    }
    const typed = await checkCoupons(
        scope,
        cart,
        codes.filter((code) => code !== remembered),
    );
    return remembered === null ||
        wantsPoints(cart) ||
        typed.some(staysOnCart)
        ? typed
        : [...typed, ...(await checkCoupons(scope, cart, [remembered]))];
}
