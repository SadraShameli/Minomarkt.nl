import type { MedusaContainer } from '@medusajs/framework/types';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '~/modules/dish/index';
import {
    storedInLanguage,
    withTranslationsOf,
} from '~/workflows/menu/in-language';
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
    choiceTermIds: new Map(),
    details: [],
    dishChoices: [],
    dishes: [],
    dishGroups: [],
    groups: [],
    packages: [DISH],
    priceRows: new Map(),
    prices: new Map(),
    stock: new Map(),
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

    it('keeps its Dutch name for Google', async () => {
        const { dutchNames } = await storedInLanguage<
            typeof STORED & {
                readonly dutchNames?: ReadonlyMap<string, string>;
            }
        >(scope, Locale.English, STORED);
        expect(dutchNames?.get('dish_1')).toBe('Patat');
    });

    it('has its own address beside the Dutch one', async () => {
        const listLocalAddresses = vi.fn(async () => [
            { address: 'fries', thing_id: 'dish_1' },
        ]);
        const { ownAddresses, packages } = await storedInLanguage<
            typeof STORED & {
                readonly ownAddresses?: ReadonlyMap<string, string>;
            }
        >(
            translatedScope(
                Locale.English,
                {},
                { [DISH_MODULE]: { listLocalAddresses } },
            ),
            Locale.English,
            STORED,
        );
        expect(listLocalAddresses).toHaveBeenCalledWith({
            locale: Locale.English,
        });
        expect(ownAddresses?.get('dish_1')).toBe('fries');
        expect(packages[0]?.handle).toBe('patat');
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

describe('the menu in many languages', () => {
    it('reads all words with one question', async () => {
        const graph = vi.fn(async () => ({
            data: [
                {
                    locale_code: 'en',
                    reference_id: 'dish_1',
                    translations: { title: 'Fries' },
                },
                {
                    locale_code: 'pl',
                    reference_id: 'dish_1',
                    translations: { title: 'Frytki' },
                },
                {
                    locale_code: 'de',
                    reference_id: 'dish_1',
                    translations: { title: ' ' },
                },
            ],
        }));
        const known = await withTranslationsOf(
            { resolve: () => ({ graph }) } as unknown as MedusaContainer,
            [Locale.English, Locale.Polish, Locale.German],
        );
        const titleIn = async (language: Locale) => {
            const { packages } = await storedInLanguage(
                known,
                language,
                STORED,
                new Map(),
            );
            return packages[0]?.title;
        };
        expect(await titleIn(Locale.English)).toBe('Fries');
        expect(await titleIn(Locale.Polish)).toBe('Frytki');
        expect(await titleIn(Locale.German)).toBe('Patat');
        expect(graph).toHaveBeenCalledOnce();
    });
});
