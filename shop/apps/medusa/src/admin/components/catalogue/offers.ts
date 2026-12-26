import {
    DetailFault,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import type { OfferForOwner } from '../../../workflows/catalogue/offer-overview.ts';
import { CATALOGUE_KEY, readFromShop, type WrongField } from './catalogue-client.ts';

const NAME_BORDER = ':';

const Named = z.object({ id: z.string(), name: z.string() });

const cents = z.number().int();

const Offers: z.ZodType<{ offers: OfferForOwner[] }> = z.object({
    offers: z.array(
        z.object({
            dish: Named,
            endsAt: z.string().nullable(),
            id: z.string(),
            listId: z.string(),
            listName: z.string(),
            offerCents: cents,
            otherDishes: z.array(Named),
            priceCents: cents.nullable(),
            startsAt: z.string().nullable(),
            state: z.enum(['draft', 'ended', 'planned', 'running']),
            wasCents: cents.nullable(),
            whyNoWasPrice: z.enum(['not_cheaper', 'too_new']).nullable(),
        }),
    ),
});

const FIELD_OF_FAULT: Readonly<Record<string, string>> = {
    amount: 'price_cents',
    ends_at: 'ends_at',
    no_price: 'price_cents',
    price_cents: 'price_cents',
    starts_at: 'starts_at',
    too_high: 'price_cents',
};

export type OfferRefusal =
    | { readonly key: 'double'; readonly offer: string }
    | { readonly key: 'end' | 'noPrice' | 'tooHigh' };

export function useOffers(dishId: string) {
    return useQuery({
        queryFn: async () =>
            (
                await readFromShop(
                    `/admin/shop/offers?${new URLSearchParams({ dish: dishId })}`,
                    Offers,
                )
            ).offers,
        queryKey: [...CATALOGUE_KEY, 'offers', dishId],
    });
}

function faultNameOf(field: string): string {
    return field.split(NAME_BORDER, 1)[0] ?? '';
}

export function wrongOfferFields(
    wrong: readonly WrongField[],
): WrongField[] {
    return wrong.flatMap(({ isEmpty, name }) => {
        const field = FIELD_OF_FAULT[faultNameOf(name)];
        return field === undefined
            ? []
            : [{ isEmpty, name: `offer.${field}` }];
    });
}

export function refusalOfOffer(
    problem: ShopProblem | null,
): OfferRefusal | null {
    if (problem?.code === ProblemCode.StillUsed) {
        return { key: 'double', offer: problem.values.by[1]?.name ?? '' };
    }
    if (problem?.code !== ProblemCode.DetailsMissing) {
        return null;
    }
    const fault = problem.values.fields.find(
        (one) => one.fault === DetailFault.Invalid,
    );
    switch (faultNameOf(fault?.field ?? '')) {
        case 'ends_at':
            return { key: 'end' };
        case 'no_price':
            return { key: 'noPrice' };
        case 'too_high':
            return { key: 'tooHigh' };
        default:
            return null;
    }
}
