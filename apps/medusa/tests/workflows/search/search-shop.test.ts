import type { MedusaContainer } from '@medusajs/framework/types';
import { FoundKind } from '@minomarkt/shared/shapes/search';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { searchShop } from '~/workflows/search/search-shop';

const NOTHING = { dishIds: [], packageIds: [] };
const search =
    vi.fn<
        (question: {
            filters: unknown;
            search_options: { typo_tolerance?: boolean };
        }) => unknown
    >();
const scope = {
    resolve: () => ({ search }),
} as unknown as MedusaContainer;

function answer(...documents: { id: string; group: string }[]) {
    return { hits: documents.map((document) => ({ document })) };
}

function askedOptions() {
    return search.mock.calls.map(([{ search_options }]) => search_options);
}

beforeEach(() => {
    search.mockReset().mockResolvedValue(answer());
});

describe('our own search', () => {
    it('gives ids per kind, in the order of the answer', async () => {
        search.mockResolvedValue(
            answer(
                { id: 'dish_b', group: 'products' },
                { id: 'pack_c', group: 'bundles' },
                { id: 'dish_a', group: 'products' },
            ),
        );
        await expect(
            searchShop(scope, { word: 'kip', kind: null }),
        ).resolves.toEqual({
            dishIds: ['dish_b', 'dish_a'],
            packageIds: ['pack_c'],
        });
        expect(search).toHaveBeenCalledTimes(1);
        expect(search).toHaveBeenCalledWith(
            expect.objectContaining({
                entity: 'dishes',
                filters: { q: 'kip' },
            }),
        );
    });

    it('asks for one kind alone', async () => {
        await searchShop(scope, { word: 'kip', kind: FoundKind.Package });
        expect(search.mock.calls[0]?.[0].filters).toEqual({
            q: 'kip',
            group: 'bundles',
        });
    });

    it('asks all words, then other spelling, then any word', async () => {
        await searchShop(scope, { word: 'kapsaln', kind: null });
        expect(askedOptions()).toEqual([
            { match_strategy: 'last' },
            { match_strategy: 'last', typo_tolerance: true },
            { match_strategy: 'any' },
        ]);
    });

    it.each(['vegan', 'Veganistisch', 'halal', 'pizza halal'])(
        'never guesses the spelling of %s',
        async (word) => {
            await searchShop(scope, { word, kind: null });
            expect(
                askedOptions().some(({ typo_tolerance }) => typo_tolerance),
            ).toBe(false);
        },
    );

    it.each(['!?', '...', 'a'.repeat(31), `pizza ${'b'.repeat(31)}`])(
        'asks nothing for "%s"',
        async (word) => {
            await expect(
                searchShop(scope, { word, kind: null }),
            ).resolves.toEqual(NOTHING);
            expect(search).not.toHaveBeenCalled();
        },
    );
});
