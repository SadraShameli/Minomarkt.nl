import { PriceListStatus, PriceListType } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { wasPriceOf } from '../../../src/workflows/catalogue/offer-overview.ts';
import type { OfferList } from '../../../src/workflows/catalogue/offer-rows.ts';
import {
    isSameDays,
    sentenceOfOffer,
} from '../../../src/workflows/catalogue/offer-rules.ts';
import {
    withListChange,
    withPriceChanges,
} from '../../../src/workflows/catalogue/set-offer.ts';

const NOW = new Date('2027-02-15T12:00:00.000Z');
const on = (day: string) => new Date(`2027-02-${day}T00:00:00.000Z`);

const LIST: OfferList = {
    endsAt: null,
    hasRules: false,
    id: 'plist_1',
    startsAt: null,
    status: PriceListStatus.ACTIVE,
    title: 'Winteractie',
    type: PriceListType.SALE,
};

function normalSince(moment: string, cents = 1000) {
    const valid_from = new Date(moment);
    return {
        created_at: valid_from,
        offer_cents: null,
        price_cents: cents,
        valid_from,
        valid_to: null,
    };
}

describe('two offers', () => {
    it.each([
        ['without days', [null, null], [null, null], true],
        ['one after the other', [on('01'), on('03')], [on('03'), null], false],
        ['one inside the other', [on('01'), on('09')], [on('03'), on('04')], true],
        ['one without a start', [null, on('03')], [on('02'), null], true],
        ['one that ended before', [null, on('01')], [on('02'), null], false],
    ] as const)('%s', (_name, [a, b], [c, d], expected) => {
        const one = { endsAt: b, startsAt: a };
        const other = { endsAt: d, startsAt: c };
        expect(isSameDays(one, other)).toBe(expected);
        expect(isSameDays(other, one)).toBe(expected);
    });
});

describe('a changed price list', () => {
    it('takes empty dates and leaves alone what was not sent', () => {
        const changed = withListChange(
            { ...LIST, endsAt: on('09') },
            { ends_at: null, starts_at: '2027-02-01T00:00:00.000Z' },
        );
        expect(changed).toEqual({ ...LIST, startsAt: on('01') });
    });

    it('sees a customer group, and no empty one', () => {
        const withGroups = (ids: string[]) =>
            withListChange(LIST, { rules: { 'customer.groups.id': ids } });
        expect(withGroups(['cusgroup_1']).hasRules).toBe(true);
        expect(withGroups([]).hasRules).toBe(false);
    });

    it('adds, changes and removes prices', () => {
        const price = {
            cents: 800,
            currency: 'eur',
            hasLimits: false,
            id: 'price_1',
            variantId: 'variant_1',
        };
        const second = { ...price, id: 'price_2', variantId: 'variant_2' };
        expect(
            withPriceChanges([price, second], {
                create: [
                    {
                        amount: 7.555,
                        currency_code: 'eur',
                        variant_id: 'variant_3',
                    },
                ],
                delete: ['price_2'],
                update: [
                    {
                        amount: 7.5,
                        id: 'price_1',
                        rules: { region_id: 'reg_1' },
                        variant_id: 'variant_1',
                    },
                ],
            }),
        ).toEqual([
            { ...price, cents: 750, hasLimits: true },
            {
                cents: null,
                currency: 'eur',
                hasLimits: false,
                id: null,
                variantId: 'variant_3',
            },
        ]);
    });
});

describe('the old price of an offer', () => {
    const offer = {
        endsAt: null,
        offerCents: 800,
        priceCents: 1000,
        startsAt: null,
    };

    it('is the lowest of the 30 days before', () => {
        const history = [
            normalSince('2027-01-01T00:00:00.000Z', 1000),
            normalSince('2027-02-01T00:00:00.000Z', 950),
        ];
        expect(wasPriceOf(history, offer, NOW)).toEqual({
            wasCents: 950,
            whyNoWasPrice: null,
        });
    });

    it('is not there yet for a new dish, but for a later offer', () => {
        const history = [normalSince('2027-02-10T00:00:00.000Z')];
        expect(wasPriceOf(history, offer, NOW).whyNoWasPrice).toBe('too_new');
        const later = {
            ...offer,
            startsAt: new Date('2027-03-20T00:00:00.000Z'),
        };
        expect(wasPriceOf(history, later, NOW).wasCents).toBe(1000);
    });

    it('is not there when the dish was as cheap already', () => {
        const history = [
            normalSince('2027-01-01T00:00:00.000Z', 800),
            normalSince('2027-02-01T00:00:00.000Z', 1000),
        ];
        expect(wasPriceOf(history, offer, NOW)).toEqual({
            wasCents: null,
            whyNoWasPrice: 'not_cheaper',
        });
    });
});

describe('a refused offer in the form of Medusa', () => {
    it('names the dish and the other offer', () => {
        expect(
            sentenceOfOffer({
                code: ProblemCode.StillUsed,
                values: {
                    by: [
                        { id: 'prod_1', name: 'Pizza Voorbeeld' },
                        { id: 'plist_1', name: 'Winteractie' },
                    ],
                },
            }),
        ).toBe(
            'Pizza Voorbeeld heeft in deze dagen al de aanbieding “Winteractie”.',
        );
    });
});
