import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    addToCartWorkflow,
    createCartWorkflow,
    updateCartWorkflow,
    updateLineItemInCartWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';

const SHOP_CURRENCY = 'eur';
const SHOP_COUNTRY = 'nl';

export const CHECKED_LINES = { shop_checked_lines: true } as const;

const CheckedLines = z.object({ shop_checked_lines: z.literal(true) });

const NewCart = z.object({
    region_id: z.string(),
    items: z.array(z.unknown()).nullish(),
    promo_codes: z.array(z.string()).nullish(),
    additional_data: z.unknown().optional(),
});

const ChangedCart = z.object({
    input: z.object({
        region_id: z.string().nullish(),
        currency_code: z.string().nullish(),
    }),
    cart: z.object({
        region: z
            .object({ id: z.string(), currency_code: z.string() })
            .nullish(),
    }),
});

const ShopRegion = z.object({
    currency_code: z.literal(SHOP_CURRENCY),
    countries: z.tuple([z.object({ iso_2: z.literal(SHOP_COUNTRY) })]),
});

export function requireCheckedLines(additionalData: unknown): void {
    if (!CheckedLines.safeParse(additionalData).success) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
}

export function requireSameRegion(change: unknown): void {
    const { cart, input } = ChangedCart.parse(change);
    const isSame =
        input.region_id === cart.region?.id &&
        input.currency_code === cart.region?.currency_code;
    if (!isSame) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
}

export async function checkNewCart(
    scope: MedusaContainer,
    input: unknown,
): Promise<void> {
    const cart = NewCart.parse(input);
    if (cart.promo_codes?.length) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    if (cart.items?.length) {
        requireCheckedLines(cart.additional_data);
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'region',
            fields: ['currency_code', 'countries.iso_2'],
            filters: { id: cart.region_id },
        });
    if (!ShopRegion.safeParse(data[0]).success) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
}

addToCartWorkflow.hooks.validate(({ input }) => {
    requireCheckedLines(input.additional_data);
});

updateLineItemInCartWorkflow.hooks.validate(({ input }) => {
    requireCheckedLines(input.additional_data);
});

updateCartWorkflow.hooks.validate((change) => {
    requireSameRegion(change);
});

createCartWorkflow.hooks.validate(async ({ input }, { container }) => {
    await checkNewCart(container, input);
});
