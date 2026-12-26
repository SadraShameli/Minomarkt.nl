import { describe, expect, it } from 'vitest';

import {
    refusalOfOffer,
    wrongOfferFields,
} from '../../../../src/admin/components/catalogue/offers.ts';

function refusedField(field: string) {
    return refusalOfOffer(
        {
            code: 'details_missing',
            values: { fields: [{ fault: 'invalid', field }] },
        },
        'prod_1',
    );
}

function refusedBy(by: { id: string; name: string }[]) {
    return refusalOfOffer({ code: 'still_used', values: { by } }, 'prod_1');
}

describe('a refused offer', () => {
    it('marks the field that the fault belongs to', () => {
        expect(
            wrongOfferFields([
                { isEmpty: false, name: 'too_high:Verzonnen: soep' },
                { isEmpty: true, name: 'price_cents' },
                { isEmpty: false, name: 'ends_at' },
                { isEmpty: false, name: 'rules' },
            ]),
        ).toEqual([
            { isEmpty: false, name: 'offer.price_cents' },
            { isEmpty: true, name: 'offer.price_cents' },
            { isEmpty: false, name: 'offer.ends_at' },
        ]);
    });

    it('names the other offer in the same days', () => {
        expect(
            refusedBy([
                { id: 'prod_1', name: 'Verzonnen soep' },
                { id: 'plist_2', name: 'Andere actie' },
            ]),
        ).toEqual({ key: 'double', offer: 'Andere actie' });
    });

    it('names the other dishes when their days would change too', () => {
        expect(
            refusedBy([
                { id: 'prod_2', name: 'Ander gerecht' },
                { id: 'prod_3', name: 'Derde gerecht' },
            ]),
        ).toEqual({ key: 'shared', names: 'Ander gerecht, Derde gerecht' });
    });

    it('has a sentence for a price and an end that cannot be', () => {
        expect(refusedField('too_high:Verzonnen soep')).toEqual({
            key: 'tooHigh',
        });
        expect(refusedField('no_price:Verzonnen soep')).toEqual({
            key: 'noPrice',
        });
        expect(refusedField('ends_at')).toEqual({ key: 'end' });
        expect(refusedField('rules')).toBeNull();
        expect(refusalOfOffer(null, 'prod_1')).toBeNull();
    });
});
