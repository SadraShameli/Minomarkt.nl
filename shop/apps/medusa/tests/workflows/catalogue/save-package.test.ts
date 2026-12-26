import { ProductStatus } from '@medusajs/framework/utils';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule, VersionSubject } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import {
    NewPackage,
    withPackageChange,
} from '../../../src/workflows/catalogue/save-package.ts';
import { PackageChange } from '../../../src/workflows/catalogue/schemas.ts';
import type { PackageVersion } from '../../../src/workflows/catalogue/write-version.ts';

const pack: PackageVersion = {
    description: null,
    details: {
        position: 3,
        price_rule: PriceRule.Percent,
        publish_at: null,
        search_description: null,
        search_title: null,
        square_photo: null,
        subtitle: 'Voor twee',
        value: 1000,
    },
    handle: 'verzonnen-pakket',
    items: [{ amount: 1, position: 0, product_id: 'prod_1' }],
    photos: [],
    shape: 1,
    status: ProductStatus.DRAFT,
    subject: VersionSubject.Package,
    subtitle: null,
    title: 'Verzonnen pakket',
};

describe('a change of a package', () => {
    it.each<[PackagePrice, number]>([
        [{ rule: PriceRule.Sum }, 0],
        [{ percentHundredths: 1250, rule: PriceRule.Percent }, 1250],
        [{ discountCents: 400, rule: PriceRule.FixedDiscount }, 400],
        [{ priceCents: 2250, rule: PriceRule.FixedPrice }, 2250],
    ])('keeps the rule %o with its value', (price, value) => {
        expect(withPackageChange(pack, { price }).details).toMatchObject({
            price_rule: price.rule,
            subtitle: 'Voor twee',
            value,
        });
    });

    it('gives the dishes the places in which they were sent', () => {
        const items = [
            { amount: 2, product_id: 'prod_2' },
            { amount: 1, product_id: 'prod_1' },
        ];
        expect(withPackageChange(pack, { items }).items).toEqual([
            { amount: 2, position: 0, product_id: 'prod_2' },
            { amount: 1, position: 1, product_id: 'prod_1' },
        ]);
    });

    it('leaves alone what was not sent', () => {
        expect(withPackageChange(pack, {})).toEqual(pack);
    });
});

describe('the input of a package', () => {
    const item = { amount: 1, product_id: 'prod_1' };

    it.each([
        ['no dish', { items: [] }],
        ['an amount of zero', { items: [{ ...item, amount: 0 }] }],
        ['half a dish', { items: [{ ...item, amount: 1.5 }] }],
        [
            'more than 100 percent',
            { price: { percentHundredths: 10_001, rule: 'percent' } },
        ],
        [
            'a percentage below zero',
            { price: { percentHundredths: -1, rule: 'percent' } },
        ],
        [
            'a price below zero',
            { price: { priceCents: -1, rule: 'fixed_price' } },
        ],
    ])('refuses %s', (_name, change) => {
        expect(PackageChange.safeParse(change).success).toBe(false);
    });

    it('needs a name and a dish for a new package, and no status', () => {
        const wanted = { items: [item], title: 'Verzonnen pakket' };
        expect(NewPackage.safeParse(wanted).success).toBe(true);
        expect(NewPackage.safeParse({ title: 'Leeg' }).success).toBe(false);
        expect(
            NewPackage.safeParse({ ...wanted, status: 'published' }).success,
        ).toBe(false);
    });
});
