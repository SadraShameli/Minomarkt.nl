import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    categories,
    designFields,
    image,
    products,
    readDesignValues,
    text,
    toggle,
} from '~/features/menu-designs';

const settings = {
    example_title: text('Titel', 'Vers'),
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

function read(stored: Readonly<Record<string, unknown>>) {
    return readDesignValues(settings, stored, known);
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the settings of a design', () => {
    it('gives every setting its field, in order', () => {
        expect(designFields(settings)).toMatchObject([
            {
                defaultValue: 'Vers',
                label: 'Titel',
                name: 'example_title',
                type: 'text',
            },
            { name: 'example_note', type: 'text' },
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
            example_title: 'Vers',
        });
    });

    it('takes the start value for an empty text only', () => {
        expect(read({ example_title: '  ' }).example_title).toBe('Vers');
        expect(read({ example_title: ' Warm ' }).example_title).toBe('Warm');
        expect(read({ example_dark: false }).example_dark).toBe(false);
        expect(read({ example_dark: null }).example_dark).toBe(true);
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
        expect(values.example_title).toBe('Vers');
        expect(report).toHaveBeenCalledTimes(2);
    });
});
