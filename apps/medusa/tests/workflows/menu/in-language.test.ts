import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { storedInLanguage } from '~/workflows/menu/in-language';
import type { StoredProduct } from '~/workflows/menu/stored-catalogue';

import { translatedScope } from './translated-scope';

const DISH: StoredProduct = {
    categories: [],
    description: null,
    dish_terms: [],
    handle: 'patat',
    id: 'dish_1',
    images: [
        {
            id: 'image_1',
            metadata: { alternativeText: 'Patat', width: 800 },
            rank: 0,
            url: '/photos/patat.webp',
        },
    ],
    subtitle: null,
    tags: [],
    title: 'Patat',
    updated_at: new Date('2027-01-09T12:00:00.000Z'),
    variants: [{ id: 'variant_1', sku: null }],
    weight: null,
};

const STORED = {
    choices: [],
    details: [],
    dishChoices: [],
    dishes: [],
    groups: [],
    packageItems: [],
    packages: [DISH],
    terms: [],
};

const scope = translatedScope(Locale.English, { dish_1: { title: 'Fries' } });

describe('a dish in another language', () => {
    it('has its name, and no Dutch text at its photo', async () => {
        const { packages } = await storedInLanguage(
            scope,
            Locale.English,
            STORED,
        );
        expect(packages[0]?.title).toBe('Fries');
        expect(packages[0]?.images[0]?.metadata).toEqual({
            alternativeText: '',
            width: 800,
        });
    });

    it('keeps the text of its photo in Dutch', async () => {
        const { packages } = await storedInLanguage(
            scope,
            Locale.Dutch,
            STORED,
        );
        expect(packages[0]?.images[0]?.metadata?.alternativeText).toBe('Patat');
    });
});
