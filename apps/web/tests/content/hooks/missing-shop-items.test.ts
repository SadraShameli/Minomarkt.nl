import type { Field, SanitizedConfig } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { link, LinkKind } from '~/content/fields/link';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';
import { findMissing } from '~/content/hooks/missing-shop-items';
import type { ShopItemNames } from '~/content/shop-item-names';

const DISHES = shopItems({
    kind: ShopItemKind.Dish,
    label: 'Gerechten',
    name: 'dishes',
});

vi.mock('~/content/lists/blocks', () => ({
    blocks: [
        {
            fields: [
                { custom: { shopItems: 'dish' }, name: 'dishes', type: 'text' },
            ],
            slug: 'selection',
        },
    ],
}));

const NAMES: ShopItemNames = {
    [ShopItemKind.Category]: new Map([['pizzas', "Pizza's"]]),
    [ShopItemKind.ChoiceGroup]: new Map(),
    [ShopItemKind.Dish]: new Map([['kebab', 'Kebab']]),
    [ShopItemKind.Package]: new Map(),
    [ShopItemKind.Tag]: new Map(),
    [ShopItemKind.Term]: new Map(),
};

function missingIn(fields: Field[], data: object): string[] {
    return findMissing(fields, data, {
        config: {} as SanitizedConfig,
        data,
        names: NAMES,
        user: null,
    });
}

describe('findMissing', () => {
    it('names what the shop does not know any more', () => {
        expect(missingIn([DISHES], { dishes: ['kebab', 'gone'] })).toEqual([
            'gone',
        ]);
    });

    it('is quiet without a choice', () => {
        expect(missingIn([DISHES], {})).toEqual([]);
        expect(missingIn([DISHES], { dishes: null })).toEqual([]);
    });

    it('looks in the rows of a list', () => {
        const rows: Field = { fields: [DISHES], name: 'rows', type: 'array' };
        expect(
            missingIn([rows], {
                rows: [{ dishes: ['gone'] }, { dishes: ['kebab'] }],
            }),
        ).toEqual(['gone']);
    });

    it('looks only at the target that a link really has', () => {
        const old = { category: 'gone', dish: 'also-gone' };
        expect(
            missingIn([link()], { link: { ...old, kind: LinkKind.Page } }),
        ).toEqual([]);
        expect(
            missingIn([link()], { link: { ...old, kind: LinkKind.Dish } }),
        ).toEqual(['also-gone']);
    });

    it('looks at blocks inside a text', () => {
        const text: Field = { name: 'text', type: 'richText' };
        const block = {
            fields: { blockType: 'selection', dishes: ['gone'] },
            type: 'block',
        };
        const root = { children: [{ children: [block], type: 'quote' }] };
        expect(missingIn([text], { text: { root } })).toEqual(['gone']);
    });
});
