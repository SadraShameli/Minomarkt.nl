import { DEFAULT_LOCALE, Locale } from '@minomarkt/shared/values/locale';
import { flattenAllFields } from 'payload';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { classic } from '~/content/designs/classic';
import { creme } from '~/content/designs/creme';
import { grillmenu } from '~/content/designs/grillmenu';
import { menucard } from '~/content/designs/menucard';
import { table } from '~/content/designs/table';
import { trifold } from '~/content/designs/trifold';
import {
    categories,
    designFields,
    image,
    products,
    readDesignValues,
    text,
    toggle,
} from '~/features/menu-designs';
import { DESIGN_SETTINGS } from '~/features/menu-designs/designs/design-settings';

const designs = [classic, creme, trifold, table, grillmenu, menucard];

const settings = {
    example_title: text('Titel', ({ freshDaily }) => freshDaily),
    example_note: text('Notitie'),
    example_dark: toggle('Donker', true),
    example_categories: categories('Categorieën'),
    example_products: products('Producten'),
    example_photo: image('Foto'),
} as const;

const known = {
    categoryIds: new Set(['pizza', 'grill']),
    dishIds: new Set(['kapsalon']),
};

function read(
    stored: Readonly<Record<string, unknown>>,
    locale: Locale = DEFAULT_LOCALE,
) {
    return readDesignValues(settings, stored, known, locale);
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the settings of a design', () => {
    it('gives every setting its field, in order', () => {
        expect(designFields(settings)).toMatchObject([
            {
                label: 'Titel',
                localized: true,
                name: 'example_title',
                type: 'text',
            },
            { localized: true, name: 'example_note', type: 'text' },
            { defaultValue: true, name: 'example_dark', type: 'checkbox' },
            {
                custom: { shopItems: 'category' },
                hasMany: true,
                name: 'example_categories',
            },
            {
                custom: { shopItems: 'dish' },
                hasMany: true,
                name: 'example_products',
            },
            { name: 'example_photo', relationTo: 'media', type: 'upload' },
        ]);
    });

    it('starts with the values of the list', () => {
        expect(read({})).toEqual({
            example_categories: [],
            example_dark: true,
            example_note: '',
            example_photo: null,
            example_products: [],
            example_title: 'Dagelijks vers',
        });
    });

    it('takes the start value for an empty text only', () => {
        expect(read({ example_title: '  ' }).example_title).toBe(
            'Dagelijks vers',
        );
        expect(read({ example_title: ' Warm ' }).example_title).toBe('Warm');
        expect(read({ example_dark: false }).example_dark).toBe(false);
        expect(read({ example_dark: null }).example_dark).toBe(true);
    });

    it('takes the start value in the language that is asked', () => {
        expect(read({}, Locale.German).example_title).toBe('Täglich frisch');
        expect(read({ example_title: null }, Locale.Persian)).toMatchObject({
            example_note: '',
            example_title: 'هر روز تازه',
        });
    });

    it('fills a new field in the language of the form', () => {
        expect(settings.example_title.start({ locale: Locale.Polish })).toBe(
            'Codziennie świeże',
        );
    });

    it('skips what is gone and keeps the order', () => {
        const values = read({
            example_categories: ['grill', 'weg', 'pizza'],
            example_products: ['weg'],
        });
        expect(values.example_categories).toEqual(['grill', 'pizza']);
        expect(values.example_products).toEqual([]);
    });

    it('reports a wrong value and goes on with the start value', () => {
        const report = vi
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);
        const values = read({ example_dark: 'ja', example_title: 7 });
        expect(values.example_dark).toBe(true);
        expect(values.example_title).toBe('Dagelijks vers');
        expect(report).toHaveBeenCalledTimes(2);
    });
});

describe('the settings of all six designs', () => {
    it('stand in the content admin in the same order, without a level', () => {
        const counts = designs.map(({ fields, slug }) => {
            const settings =
                DESIGN_SETTINGS[slug as keyof typeof DESIGN_SETTINGS];
            const names = flattenAllFields({ fields }).map(({ name }) => name);
            expect(names).toEqual(Object.keys(settings));
            return [slug, names.length];
        });
        expect(Object.fromEntries(counts)).toEqual({
            classic: 4,
            creme: 48,
            grillmenu: 10,
            menucard: 25,
            table: 14,
            trifold: 27,
        });
    });
});
