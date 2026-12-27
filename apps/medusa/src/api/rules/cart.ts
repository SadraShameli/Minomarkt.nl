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

export const cart: PartRules = {
    rules: [
        {
            address: CART,
            limit: [LimitName.AjaxNonce],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: `${CART}/:id`,
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        change('dishes', LimitName.AjaxCart),
        change('lines/:line', LimitName.AjaxCart),
        change('lines/:line/remove', LimitName.AjaxCart),
        change('lines/:line/restore', LimitName.AjaxCart),
        change('packages', LimitName.AjaxBundle),
        change('packages/:key', LimitName.AjaxCart),
        change('packages/:key/remove', LimitName.AjaxCart),
        change('coupon', LimitName.AjaxCoupon),
        change('coupon/remove', LimitName.AjaxCoupon),
        change('visit', LimitName.AjaxCart),
        change('welcome', LimitName.AjaxCoupon),
        change('points', LimitName.AjaxCart, Access.Customer),
        {
            address: `${CART}/:id/join`,
            method: Method.Post,
            role: Access.Customer,
        },
    ],
};
