import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { HiddenProduct } from '../../../lib/hidden-products.ts';
import { CouponState } from '../../../workflows/customers/coupon-state.ts';
import { askShop } from '../../components/access/ask-shop.ts';

export const COUPONS = '/admin/shop/coupons';
export const COUPONS_KEY = ['shop', 'coupons'] as const;

export function couponAddress(id: string) {
    return `${COUPONS}/${encodeURIComponent(id)}` as const;
}

const PACKAGE_TYPE = 'pakket';
const MOST_CHOICES = 1000;

const count = z.int().nonnegative();
const number = count.nullable();
const ids = z.array(z.string());

const StoredCoupon = z.object({
    code: z.string(),
    conditions: z.object({
        allowedEmails: ids,
        maximumCents: number,
        maximumPieces: number,
        minimumCents: number,
        notCategoryIds: ids,
        notDishIds: ids,
        notWithOffers: z.boolean(),
        onlyCategoryIds: ids,
        onlyDishIds: ids,
        standsAlone: z.boolean(),
        timesInTotal: number,
        timesPerPerson: number,
    }),
    discount: z.discriminatedUnion('kind', [
        z.object({
            kind: z.literal(DiscountKind.Percent),
            percentHundredths: count,
        }),
        z.object({ amountCents: count, kind: z.literal(DiscountKind.Fixed) }),
        z.object({
            amountCents: count,
            kind: z.literal(DiscountKind.PerProduct),
        }),
    ]),
    endsOn: z.string().nullable(),
    isWelcome: z.boolean(),
    note: z.string(),
    startsOn: z.string().nullable(),
});

export type StoredCoupon = z.infer<typeof StoredCoupon>;

const CouponForStaff = z.object({
    conditions: z.array(z.string()),
    coupon: StoredCoupon,
    discount: z.string(),
    id: z.string(),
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
    uses: z.array(
        z.object({
            at: Moment,
            discountCents: count,
            id: z.string(),
            order: z
                .object({ id: z.string(), number: z.string() })
                .nullable(),
            state: z.enum(CouponUseState),
        }),
    ),
    usesTotal: count,
});

export type OpenedCoupon = z.infer<typeof OpenedCoupon>;

export interface CouponListQuestion {
    readonly page: number;
    readonly state: CouponState | null;
    readonly words: string;
}

async function readCoupons({ page, state, words }: CouponListQuestion) {
    const question = new URLSearchParams({
        page: String(page),
        words,
        ...(state !== null && { state }),
    });
    const asked = await askShop(`${COUPONS}?${question}`);
    if (!asked.isDone) {
        throw new Error('The coupons could not be read');
    }
    return FoundCoupons.parse(asked.answer);
}

export function useCoupons(question: CouponListQuestion) {
    return useQuery({
        placeholderData: (last) => last,
        queryFn: () => readCoupons(question),
        queryKey: [
            ...COUPONS_KEY,
            'list',
            question.page,
            question.state,
            question.words,
        ],
    });
}

async function readCoupon(
    id: string,
    page: number,
): Promise<OpenedCoupon | null> {
    const asked = await askShop(`${couponAddress(id)}?page=${page}`);
    if (asked.isDone) {
        return OpenedCoupon.parse(asked.answer);
    }
    if (asked.problem?.code === ProblemCode.NotFound) {
        return null;
    }
    throw new Error('The coupon could not be read');
}

export function useCoupon(id: string, page = 1) {
    return useQuery({
        placeholderData: (last) => (last?.id === id ? last : undefined),
        queryFn: () => readCoupon(id, page),
        queryKey: [...COUPONS_KEY, id, page],
    });
}

export interface CouponChoice {
    readonly id: string;
    readonly name: string;
}

export interface CouponChoices {
    readonly categories: readonly CouponChoice[];
    readonly dishes: readonly CouponChoice[];
}

const Products = z.object({
    products: z.array(
        z.object({
            handle: z.string().nullable(),
            id: z.string(),
            title: z.string(),
            type: z.object({ value: z.string() }).nullish(),
        }),
    ),
});

const Categories = z.object({
    product_categories: z.array(z.object({ id: z.string(), name: z.string() })),
});

async function readMedusa(address: string): Promise<unknown> {
    const response = await fetch(address, { credentials: 'include' });
    if (!response.ok) {
        throw new Error('The dishes could not be read');
    }
    return response.json();
}

async function readChoices(): Promise<CouponChoices> {
    const page = `limit=${MOST_CHOICES}`;
    const [products, categories] = await Promise.all([
        readMedusa(
            `/admin/products?fields=id,title,handle,type.value&order=title&${page}`,
        ),
        readMedusa(`/admin/product-categories?fields=id,name&${page}`),
    ]);
    const hidden: readonly string[] = Object.values(HiddenProduct);
    return {
        categories: Categories.parse(categories).product_categories,
        dishes: Products.parse(products)
            .products.filter(
                ({ handle, type }) =>
                    type?.value !== PACKAGE_TYPE &&
                    !hidden.includes(handle ?? ''),
            )
            .map(({ id, title }) => ({ id, name: title })),
    };
}

export function useCouponChoices() {
    return useQuery({
        queryFn: readChoices,
        queryKey: [...COUPONS_KEY, 'choices'],
        staleTime: 60_000,
    });
}
