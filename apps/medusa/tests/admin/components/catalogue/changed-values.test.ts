import { describe, expect, it } from 'vitest';

import { changedValues } from '~/admin/components/catalogue/changed-values';

const before = {
    details: { hidden: false, unit: 'piece' },
    photos: [{ address: '/a.jpg', photo_id: '1' }],
    price: { priceCents: 900, rule: 'fixed_price' },
    term_ids: ['milk'],
    title: 'Soep',
};

describe('changedValues', () => {
    it('gives nothing when nothing changed', () => {
        expect(changedValues(before, structuredClone(before))).toEqual({});
    });

    it('gives only the changed fields, also of the details', () => {
        expect(
            changedValues(before, {
                ...before,
                details: { hidden: true, unit: 'piece' },
                title: 'Pizza',
            }),
        ).toEqual({ details: { hidden: true }, title: 'Pizza' });
    });

    it('gives a list or a price rule whole', () => {
        expect(
            changedValues(before, {
                ...before,
                price: { priceCents: 800, rule: 'fixed_price' },
                term_ids: ['milk', 'nuts'],
            }),
        ).toEqual({
            price: { priceCents: 800, rule: 'fixed_price' },
            term_ids: ['milk', 'nuts'],
        });
    });

    it('gives no list that was only copied', () => {
        expect(
            changedValues(before, {
                ...before,
                details: { hidden: true, unit: 'piece' },
                term_ids: [...before.term_ids],
            }),
        ).toEqual({ details: { hidden: true } });
    });

    it('sends an emptied field', () => {
        const typed = { number: null as number | null };
        expect(changedValues({ number: 3 }, typed)).toEqual({ number: null });
    });
});
