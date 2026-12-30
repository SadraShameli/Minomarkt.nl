import type { DatedOffer, Offer } from '@minomarkt/shared/shapes/catalogue';

import {
    type MedusaPrice,
    priceAt,
    type PriceRow,
} from '~/workflows/catalogue/write-price-change';

const DAY_MS = 24 * 60 * 60 * 1000;
const KNOWN_DAYS = 30;

export function knownSince(start: Date): Date {
    return new Date(start.getTime() - KNOWN_DAYS * DAY_MS);
}

function changesOf(rows: readonly PriceRow[]): Date[] {
    return rows
        .flatMap(({ valid_from, valid_to }) =>
            valid_to === null ? [valid_from] : [valid_from, valid_to],
        )
        .toSorted((one, other) => one.getTime() - other.getTime());
}

function startOfOffer(
    rows: readonly PriceRow[],
    offerCents: number,
    now: Date,
): Date | null {
    const past = changesOf(rows).filter((moment) => moment <= now);
    const lastOther = past.findLastIndex(
        (moment) => priceAt(rows, moment)?.offerCents !== offerCents,
    );
    return past[lastOther + 1] ?? null;
}

export function wasPriceCents(
    rows: readonly PriceRow[],
    offerCents: number,
    now: Date,
): number | null {
    const start = startOfOffer(rows, offerCents, now);
    if (start === null) {
        return null;
    }
    const firstMoment = knownSince(start);
    if (priceAt(rows, firstMoment) === null) {
        return null;
    }
    const lowest = Math.min(
        ...[firstMoment, ...changesOf(rows)]
            .filter((moment) => moment >= firstMoment && moment < start)
            .flatMap((moment) => {
                const price = priceAt(rows, moment);
                return price ? [price.offerCents ?? price.priceCents] : [];
            }),
    );
    return lowest > offerCents ? lowest : null;
}

export function isRunning(
    { from }: MedusaPrice['offers'][number],
    now: Date,
): boolean {
    return from === null || from <= now;
}

export function offerNow(
    { offers }: MedusaPrice,
    rows: readonly PriceRow[],
    now: Date,
): Offer | null {
    const [offer] = offers
        .filter((one) => isRunning(one, now))
        .toSorted((one, other) => one.offerCents - other.offerCents);
    return offer
        ? {
              priceCents: offer.offerCents,
              wasCents: wasPriceCents(rows, offer.offerCents, now),
              endsAt: offer.to?.toISOString() ?? null,
          }
        : null;
}

export function datedOffers(
    { offers }: MedusaPrice,
    rows: readonly PriceRow[],
    now: Date,
): Omit<DatedOffer, 'dishId'>[] {
    return offers.map(({ from, offerCents, to }) => ({
        priceCents: offerCents,
        wasCents: wasPriceCents(
            rows,
            offerCents,
            from !== null && from > now ? from : now,
        ),
        startsAt: from?.toISOString() ?? null,
        endsAt: to?.toISOString() ?? null,
    }));
}
