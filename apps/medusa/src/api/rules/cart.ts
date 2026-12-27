import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { Address, EntryRule, PartRules } from './types.ts';

const CART: Address = '/store/shop/cart';

function change(
    address: string,
    limit: LimitName,
    role: EntryRule['role'] = Access.GuestOrCustomer,
): EntryRule {
    return {
        address: `${CART}/:id/${address}`,
        limit: [limit],
        method: Method.Post,
        role,
    };
}

function removal(address: string, limit: LimitName): EntryRule {
    return { ...change(address, limit), method: Method.Delete };
}

export const cart: PartRules = {
    rules: [
        {
            address: CART,
            limit: [LimitName.CartStart],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: `${CART}/:id`,
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        change('dishes', LimitName.CartChange),
        change('lines/:line', LimitName.CartChange),
        removal('lines/:line', LimitName.CartChange),
        change('lines/:line/restore', LimitName.CartChange),
        change('packages', LimitName.CartPackage),
        change('packages/:key', LimitName.CartChange),
        removal('packages/:key', LimitName.CartChange),
        change('coupon', LimitName.CartCoupon),
        removal('coupon', LimitName.CartCoupon),
        change('visit', LimitName.CartChange),
        change('welcome', LimitName.CartCoupon),
        change('points', LimitName.CartChange, Access.Customer),
        {
            address: `${CART}/:id/join`,
            method: Method.Post,
            role: Access.Customer,
        },
    ],
};
