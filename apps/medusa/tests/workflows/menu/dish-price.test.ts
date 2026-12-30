import { describe, expect, it } from 'vitest';

import type { PriceRow } from '~/workflows/catalogue/write-price-change';
import {
    datedOffers,
    offerNow,
    wasPriceCents,
} from '~/workflows/menu/dish-price';

const NOW = new Date('2027-03-01T12:00:00.000Z');

function daysAgo(days: number): Date {
    return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
}

function makeRow(
    from: number,
    priceCents: number,
    offerCents: number | null = null,
    to: number | null = null,
): PriceRow {
    return {
        created_at: daysAgo(from),
        offer_cents: offerCents,
        price_cents: priceCents,
        valid_from: daysAgo(from),
        valid_to: to === null ? null : daysAgo(to),
    };
}

describe('the "was" price', () => {
    it('is the price before the offer', () => {
        const rows = [makeRow(90, 1000), makeRow(5, 1000, 800)];
        expect(wasPriceCents(rows, 800, NOW)).toBe(1000);
    });

    it('is the lowest of the 30 days before the offer', () => {
        const rows = [
            makeRow(90, 1000),
            makeRow(20, 900),
            makeRow(10, 1100),
            makeRow(5, 1100, 800),
        ];
        expect(wasPriceCents(rows, 800, NOW)).toBe(900);
    });

    it('counts an earlier offer in those days', () => {
        const rows = [
            makeRow(90, 1000),
            makeRow(25, 1000, 850, 20),
            makeRow(5, 1000, 800),
        ];
        expect(wasPriceCents(rows, 800, NOW)).toBe(850);
    });

    it('ignores a lower price that ended before those days', () => {
        const rows = [
            makeRow(90, 500),
            makeRow(60, 1000),
            makeRow(5, 1000, 800),
        ];
        expect(wasPriceCents(rows, 800, NOW)).toBe(1000);
    });

    it('stays the same while the offer runs for months', () => {
        const rows = [makeRow(200, 1000), makeRow(90, 1000, 800)];
        expect(wasPriceCents(rows, 800, NOW)).toBe(1000);
    });

    it.each([
        ['30 days are not known', [makeRow(20, 1000), makeRow(5, 1000, 800)]],
        ['it was as cheap before', [makeRow(90, 800), makeRow(5, 1000, 800)]],
        ['the offer is not in the history', [makeRow(90, 1000)]],
        ['there is no history', []],
    ])('is not shown when %s', (_, rows) => {
        expect(wasPriceCents(rows, 800, NOW)).toBeNull();
    });
});

describe('the offer of now', () => {
    const rows = [makeRow(90, 1000), makeRow(5, 1000, 800, -5)];

    it('has price, "was" price and end', () => {
        const offers = [{ from: daysAgo(5), offerCents: 800, to: daysAgo(-5) }];
        expect(offerNow({ offers, priceCents: 1000 }, rows, NOW)).toEqual({
            endsAt: daysAgo(-5).toISOString(),
            priceCents: 800,
            wasCents: 1000,
        });
    });

    it('does not start early', () => {
        const offers = [{ from: daysAgo(-1), offerCents: 800, to: null }];
        expect(offerNow({ offers, priceCents: 1000 }, rows, NOW)).toBeNull();
    });
});

describe('the offers with their days', () => {
    it('are those of now and later, each with its own "was" price', () => {
        const rows = [
            makeRow(90, 1000),
            makeRow(5, 1000, 800, -5),
            makeRow(-40, 1000, 900, -47),
        ];
        const offers = [
            { from: daysAgo(5), offerCents: 800, to: daysAgo(-5) },
            { from: daysAgo(-40), offerCents: 900, to: daysAgo(-47) },
        ];
        expect(datedOffers({ offers, priceCents: 1000 }, rows, NOW)).toEqual([
            {
                endsAt: daysAgo(-5).toISOString(),
                priceCents: 800,
                startsAt: daysAgo(5).toISOString(),
                wasCents: 1000,
            },
            {
                endsAt: daysAgo(-47).toISOString(),
                priceCents: 900,
                startsAt: daysAgo(-40).toISOString(),
                wasCents: 1000,
            },
        ]);
    });

    it('may have no start and no end', () => {
        const offers = [{ from: null, offerCents: 800, to: null }];
        expect(datedOffers({ offers, priceCents: 1000 }, [], NOW)).toEqual([
            { endsAt: null, priceCents: 800, startsAt: null, wasCents: null },
        ]);
    });
});
