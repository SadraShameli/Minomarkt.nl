import { Cents, Day, Id, Moment } from '@minomarkt/shared/shapes/basics';
import { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import { CouponState, CouponUseState } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { pagePerson } from '~/admin/components/access/page-person';
import { readFromShop } from '~/admin/components/access/read-shop';
import { CouponDiscount } from '~/workflows/customers/coupon-input';

export const COUPONS = '/admin/shop/coupons';
export const COUPONS_KEY = ['shop', 'coupons'] as const;

const CATEGORIES =
    '/admin/product-categories?limit=1000&order=name&fields=id,name';

const count = z.number().int().nonnegative();

const CouponForStaff = z.object({
    conditions: z.array(z.string()),
    coupon: z.object({
        code: z.string(),
        conditions: CouponConditions,
        discount: CouponDiscount,
        endsOn: Day.nullable(),
        isWelcome: z.boolean(),
        note: z.string(),
        startsOn: Day.nullable(),
    }),
    discount: z.string(),
    id: Id,
    isWelcomeNow: z.boolean(),
    madeAt: Moment,
    state: z.enum(CouponState),
    used: count,
});

export type CouponForStaff = z.infer<typeof CouponForStaff>;

const FoundCoupons = z.object({
    coupons: z.array(CouponForStaff),
    total: count,
});

const OpenedCoupon = CouponForStaff.extend({
    isUsed: z.boolean(),
    savedState: z.string(),
    uses: z.array(
        z.object({
            at: Moment,
            discountCents: Cents,
            id: Id,
            order: z.object({ id: Id, number: z.string() }).nullable(),
            state: z.enum(CouponUseState),
        }),
    ),
    usesTotal: count,
});

export type OpenedCoupon = z.infer<typeof OpenedCoupon>;

export const SavedCoupon = z.object({ id: Id });

const Categories = z.object({
    product_categories: z.array(z.object({ id: Id, name: z.string() })),
});

export interface CouponChoice {
    readonly label: string;
    readonly value: string;
}

export function addressOf(id: string) {
    return `${COUPONS}/${encodeURIComponent(id)}` as const;
}

export function readCoupons(question: URLSearchParams) {
    return readFromShop(`${COUPONS}?${question}`, FoundCoupons);
}

export function useCoupon(id: string, page = 1) {
    return useQuery({
        placeholderData: (last, query) =>
            query?.queryKey[2] === id ? last : undefined,
        queryFn: () =>
            readFromShop(`${addressOf(id)}?page=${page}`, OpenedCoupon),
        queryKey: [...COUPONS_KEY, id, page],
    });
}

export async function readCategories(): Promise<CouponChoice[]> {
    const response = await pagePerson.ask(CATEGORIES);
    if (!response.ok) {
        throw new Error('The categories could not be read');
    }
    return Categories.parse(await response.json()).product_categories.map(
        ({ id, name }) => ({ label: name, value: id }),
    );
}
