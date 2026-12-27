import { ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    missingForPublishing,
    requirePublishableDish,
} from '~/workflows/catalogue/may-publish';
import type { DishVersion } from '~/workflows/catalogue/write-version';

import { dish } from './examples';

const published = { ...dish, status: ProductStatus.PUBLISHED };

function refusedFields(before: DishVersion, after: DishVersion): string[] {
    try {
        requirePublishableDish(before, after);
        return [];
    } catch (error) {
        const problem = readProblem(error);
        return problem?.code === ProblemCode.DetailsMissing
            ? problem.values.fields.map(({ field }) => field)
            : ['another problem'];
    }
}

describe('publishing a dish', () => {
    it('needs a VAT rate, a price, a category and an address', () => {
        expect(missingForPublishing(dish)).toEqual([]);
        expect(
            missingForPublishing({
                category_ids: [],
                handle: '',
                price_cents: null,
                vat_class: null,
            }),
        ).toEqual(['vat_class', 'price_cents', 'category_ids', 'handle']);
    });

    it('is refused with every field that is missing', () => {
        const bare = { category_ids: [], vat_class: null };
        expect(refusedFields(dish, { ...published, ...bare })).toEqual([
            'vat_class',
            'category_ids',
        ]);
    });

    it('lets a draft be saved without them', () => {
        expect(refusedFields(dish, { ...dish, vat_class: null })).toEqual([]);
    });

    it('refuses to take one away from a published dish', () => {
        expect(
            refusedFields(published, { ...published, category_ids: [] }),
        ).toEqual(['category_ids']);
    });

    it('lets an old published dish without one be changed', () => {
        const old = { ...published, vat_class: null };
        expect(refusedFields(old, { ...old, title: 'Anders' })).toEqual([]);
    });
});
