import {
    DetailFault,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { OfferForOwner } from '~/workflows/catalogue/offer-shapes';

import {
    CATALOGUE_KEY,
    readFromShop,
    type WrongField,
} from './catalogue-client.ts';

const NAME_BORDER = ':';

const Offers = z.object({ offers: z.array(OfferForOwner) });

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
    | { readonly key: 'shared'; readonly names: string }
    | { readonly key: 'end' | 'noPrice' | 'tooHigh' };

export function useOffersOfDish(dishId: string) {
    return useQuery({
        queryFn: async () =>
            (
                await readFromShop(
                    `/admin/shop/offers?${new URLSearchParams({ dish: dishId })}`,
                    Offers,
                )
            ).offers,
        queryKey: [...CATALOGUE_KEY, 'offers', dishId],
        staleTime: 0,
    });
}

function faultNameOf(field: string): string {
    return field.split(NAME_BORDER, 1)[0] ?? '';
}

export function wrongOfferFields(wrong: readonly WrongField[]): WrongField[] {
    return wrong.flatMap(({ isEmpty, name }) => {
        const field = FIELD_OF_FAULT[faultNameOf(name)];
        return field === undefined ? [] : [{ isEmpty, name: `offer.${field}` }];
    });
}

export function refusalOfOffer(
    problem: ShopProblem | null,
    dishId: string,
): OfferRefusal | null {
    if (problem?.code === ProblemCode.StillUsed) {
        const [dish, other] = problem.values.by;
        return dish?.id === dishId && other !== undefined
            ? { key: 'double', offer: other.name }
            : {
                  key: 'shared',
                  names: problem.values.by.map(({ name }) => name).join(', '),
              };
    }
    if (problem?.code !== ProblemCode.DetailsMissing) {
        return null;
    }
    const fault = problem.values.fields.find(
        (one) => one.fault === DetailFault.Invalid,
    );
    switch (faultNameOf(fault?.field ?? '')) {
        case 'ends_at': {
            return { key: 'end' };
        }
        case 'no_price': {
            return { key: 'noPrice' };
        }
        case 'too_high': {
            return { key: 'tooHigh' };
        }
        default: {
            return null;
        }
    }
}
