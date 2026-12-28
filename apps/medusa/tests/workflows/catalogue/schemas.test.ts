import { describe, expect, it } from 'vitest';

import {
    confirmedOr,
    DishChange,
    NewDish,
    PackageInput,
} from '~/workflows/catalogue/schemas';

const pack = {
    description: null,
    handle: 'verzonnen-pakket',
    items: [{ amount: 1, product_id: 'prod_invented' }],
    photos: [],
    position: 0,
    price: { rule: 'percent', percentHundredths: 1000 },
    publish_at: null,
    search_description: null,
    search_title: null,
    square_photo: null,
    status: 'draft',
    subtitle: null,
    title: 'Verzonnen pakket',
};

describe('a change of a dish', () => {
    it('may hold only one field', () => {
        expect(DishChange.parse({ price_cents: 950 })).toEqual({
            price_cents: 950,
        });
        expect(DishChange.parse({ details: { hidden: true } })).toEqual({
            details: { hidden: true },
        });
    });

    it('reads an empty text as no text', () => {
        expect(DishChange.parse({ subtitle: '  ' })).toEqual({
            subtitle: null,
        });
    });

    it('keeps a link once', () => {
        expect(DishChange.parse({ term_ids: ['one', 'one'] })).toEqual({
            term_ids: ['one'],
        });
    });

    it('writes a moment as the versions do', () => {
        expect(
            DishChange.parse({
                details: { publish_at: '2027-01-09T10:00:00Z' },
            }),
        ).toEqual({ details: { publish_at: '2027-01-09T10:00:00.000Z' } });
    });

    it.each([
        { price_cents: 0 },
        { title: ' ' },
        { handle: 'Met Hoofdletters' },
        { vat_class: null },
        { details: { deposit_cents: 20 } },
        { details: { related_address: 'javascript:alert(1)' } },
        { details: { preorder_day: 'morgen' } },
        { details: { available: false } },
        { stock: 3 },
    ])('refuses %j', (wrong) => {
        expect(DishChange.safeParse(wrong).success).toBe(false);
    });

    it('asks a name for a new dish', () => {
        expect(NewDish.safeParse({ price_cents: 950 }).success).toBe(false);
        expect(NewDish.safeParse({ title: 'Verzonnen' }).success).toBe(true);
    });
});

describe('a body that may be a confirmation', () => {
    const pathsOf = (body: unknown) =>
        confirmedOr(DishChange, body)
            .safeParse(body)
            .error?.issues.map(({ path }) => path.join('.'));

    it('names the field that was emptied', () => {
        expect(pathsOf({ title: null })).toEqual(['title']);
        expect(pathsOf({ price_cents: null })).toEqual(['price_cents']);
    });

    it('takes a confirmation only by itself', () => {
        expect(pathsOf({ confirmation: 'code' })).toBeUndefined();
        expect(pathsOf({ confirmation: 'code', title: 'Soep' })).toHaveLength(
            1,
        );
    });
});

describe('a package', () => {
    it('is whole', () => {
        expect(PackageInput.parse(pack)).toEqual(pack);
    });

    it.each([
        { items: [] },
        { items: [{ amount: 0, product_id: 'prod_invented' }] },
        { price: { rule: 'percent', percentHundredths: 10_001 } },
        { price: { rule: 'percent', percentHundredths: -1 } },
        { price: { rule: 'fixed_price' } },
    ])('refuses %j', (wrong) => {
        expect(PackageInput.safeParse({ ...pack, ...wrong }).success).toBe(
            false,
        );
    });
});
