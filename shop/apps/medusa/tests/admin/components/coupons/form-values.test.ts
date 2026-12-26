import { describe, expect, it } from 'vitest';

import {
    type CouponFormValues,
    fieldOf,
    readForm,
    valuesOf,
} from '../../../../src/admin/components/coupons/form-values.ts';
import { coupons } from '../../../../src/admin/i18n/coupons.ts';
import { ERASED, inventStored } from './invent-coupon.ts';

function faultsOf(changes: Partial<CouponFormValues>) {
    const read = readForm({ ...valuesOf(inventStored()), ...changes }, []);
    return 'faults' in read ? read.faults : [];
}

describe('the fields of a coupon', () => {
    it.each([
        inventStored(),
        inventStored(
            {
                discount: { amountCents: 250, kind: 'per_product' },
                endsOn: '2099-01-31',
                isWelcome: true,
                note: 'Voor de open dag',
                startsOn: '2099-01-01',
            },
            {
                allowedEmails: ['*@example.test', 'gast@example.test'],
                maximumCents: 5050,
                maximumPieces: 2,
                minimumCents: null,
                notCategoryIds: ['pcat_drinks'],
                notDishIds: ['prod_soup'],
                notWithOffers: true,
                onlyCategoryIds: ['pcat_pizza'],
                onlyDishIds: ['prod_grill'],
                standsAlone: false,
                timesInTotal: 100,
                timesPerPerson: null,
            },
        ),
    ])('are filled in and read back without a change', (stored) => {
        expect(readForm(valuesOf(stored), [])).toEqual({ coupon: stored });
    });

    it('show amounts and percentages the Dutch way', () => {
        const values = valuesOf(
            inventStored(
                { discount: { kind: 'percent', percentHundredths: 1250 } },
                { minimumCents: 1500 },
            ),
        );
        expect(values).toMatchObject({ amount: '12,50', minimum: '15' });
        expect(readForm({ ...values, minimum: '15.5' }, [])).toMatchObject({
            coupon: { conditions: { minimumCents: 1550 } },
        });
    });

    it('keep an erased address without showing its key', () => {
        const stored = inventStored(
            {},
            { allowedEmails: ['gast@example.test', ERASED] },
        );
        const values = valuesOf(stored);
        expect(values.allowedEmails).toBe('gast@example.test');
        expect(readForm(values, [ERASED])).toEqual({ coupon: stored });
    });

    it('never send a number of pieces with an amount for the order', () => {
        const values = {
            ...valuesOf(inventStored()),
            kind: 'fixed',
            maximumPieces: '3',
        } as const;
        expect(readForm(values, [])).toMatchObject({
            coupon: { conditions: { maximumPieces: null } },
        });
    });
});

describe('a wrong field', () => {
    it.each([
        ['code', { code: 'x' }],
        ['code', { code: 'points' }],
        ['amount', { amount: '' }],
        ['amount', { amount: '0' }],
        ['amount', { amount: '101' }],
        ['amount', { amount: '1.500' }],
        ['minimum', { minimum: '0' }],
        ['minimum', { minimum: 'tien' }],
        ['maximum', { maximum: '10' }],
        ['timesPerPerson', { timesPerPerson: '0' }],
        ['timesInTotal', { timesInTotal: '1,5' }],
        ['maximumPieces', { maximumPieces: '-1' }],
        ['allowedEmails', { allowedEmails: 'geen adres' }],
        ['endsOn', { endsOn: '2027-01-01', startsOn: '2027-01-02' }],
    ] as const)('is named: %s with %j', (name, changes) => {
        expect(faultsOf(changes)).toEqual([name]);
        expect(coupons.fields[name].fault).toBeTruthy();
    });

    it('is found by the name that the server gives', () => {
        const names = [
            'code',
            'discount',
            'endsOn',
            'isWelcome',
            'conditions.minimumCents',
            'conditions.onlyDishIds',
            'conditions.allowedEmails.0',
            'something.else',
        ].map((name) => fieldOf(name.split('.')));
        expect(names).toEqual([
            'code',
            'amount',
            'endsOn',
            'isWelcome',
            'minimum',
            'onlyDishIds',
            'allowedEmails',
            null,
        ]);
    });

    it('has a label for every field', () => {
        expect(Object.keys(coupons.fields).toSorted()).toEqual(
            Object.keys(valuesOf(null)).toSorted(),
        );
    });
});
