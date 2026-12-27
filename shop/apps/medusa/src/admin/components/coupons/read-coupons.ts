import {
    Cents,
    Day,
    Id,
    Moment,
} from '@minomarkt/shared/shapes/basics';
import { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '../../../lib/hidden-products.ts';
import { CouponDiscount } from '../../../workflows/customers/coupon-input.ts';
import { CouponState } from '../../../workflows/customers/coupon-state.ts';
import { askShop } from '../access/ask-shop.ts';

export const COUPONS = '/admin/shop/coupons';
export const COUPONS_KEY = ['shop', 'coupons'] as const;

const MOST_CHOICES = 1000;
const HIDDEN: readonly string[] = Object.values(HiddenProduct);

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

const Dishes = z.object({
    products: z.array(
        z.object({
            handle: z.string(),
            id: Id,
            title: z.string(),
            type: z.object({ value: z.string() }).nullish(),
        }),
    ),
});

const Categories = z.object({
    product_categories: z.array(z.object({ id: Id, name: z.string() })),
});

export interface CouponChoice {
    readonly label: string;
    readonly value: string;
}

export interface CouponChoices {
    readonly categories: CouponChoice[];
    readonly dishes: CouponChoice[];
}

export function addressOf(id: string) {
    return `${COUPONS}/${encodeURIComponent(id)}` as const;
}

export async function readCoupons(question: URLSearchParams) {
    const asked = await askShop(`${COUPONS}?${question}`);
    if (!asked.isDone) {
        throw new Error('The coupons could not be read');
    }
    return FoundCoupons.parse(asked.answer);
}

export async function readCoupon(
    id: string,
    page: number,
): Promise<OpenedCoupon> {
    const asked = await askShop(`${addressOf(id)}?page=${page}`);
    if (!asked.isDone) {
        throw new Error('The coupon could not be read');
    }
    return OpenedCoupon.parse(asked.answer);
}

async function readMedusa(address: string): Promise<unknown> {
    const response = await fetch(address, { credentials: 'include' });
    if (!response.ok) {
        throw new Error(`${address} could not be read`);
    }
    return response.json();
}

export async function readCouponChoices(): Promise<CouponChoices> {
    const [products, categories] = await Promise.all([
        readMedusa(
            `/admin/products?limit=${MOST_CHOICES}&order=title&fields=id,title,handle,type.value`,
        ),
        readMedusa(
            `/admin/product-categories?limit=${MOST_CHOICES}&order=name&fields=id,name`,
        ),
    ]);
    return {
        categories: Categories.parse(categories).product_categories.map(
            ({ id, name }) => ({ label: name, value: id }),
        ),
        dishes: Dishes.parse(products)
            .products.filter(
                ({ handle, type }) =>
                    !HIDDEN.includes(handle) && type?.value !== PACKAGE_TYPE,
            )
            .map(({ id, title }) => ({ label: title, value: id })),
    };
}
