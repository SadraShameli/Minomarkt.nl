import type { Field } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { button } from '~/content/fields/button';
import { photo } from '~/content/fields/photo';
import { shopItems, ShopItemKind } from '~/content/fields/shop-items';
import type { Finder } from '~/content/start-data/finder';
import { fill } from '~/content/start-data/values';

vi.mock('~/content/start-data/tools', () => ({
    textOf: (...paragraphs: string[]) => ({ paragraphs }),
}));

const finder: Finder = {
    record: (collection, key) =>
        Promise.resolve(`${collection}/${key}`.length),
    shopItem: (kind, key) => `${kind}:${key}`,
};

const TITLE: Field = { name: 'title', type: 'text' };

describe('the values of a block', () => {
    it('follow the kind of each field', async () => {
        const fields: Field[] = [
            TITLE,
            { name: 'text', type: 'richText' },
            photo(),
            button(),
            shopItems({
                kind: ShopItemKind.Dish,
                label: 'Gerechten',
                name: 'dishes',
            }),
            {
                hasMany: true,
                name: 'questions',
                relationTo: 'questions',
                type: 'relationship',
            },
        ];
        const { left, values } = await fill(
            fields,
            {
                button: {
                    look: 'arrow',
                    text: 'Bestel',
                    to: { category: 'pizzas', kind: 'category' },
                },
                dishes: ['kebab'],
                photo: 'zaak',
                questions: ['a', 'bb'],
                text: 'Hoi',
                title: 'Kop',
            },
            finder,
        );
        expect(left).toEqual([]);
        expect(values).toEqual({
            button: {
                category: 'category:pizzas',
                kind: 'category',
                look: 'link',
                text: 'Bestel',
            },
            dishes: ['dish:kebab'],
            photo: 'media/zaak'.length,
            questions: ['questions/a'.length, 'questions/bb'.length],
            text: { paragraphs: ['Hoi'] },
            title: 'Kop',
        });
    });

    it('fill rows of words, of buttons and of parts', async () => {
        const fields: Field[] = [
            { fields: [TITLE], name: 'benefits', type: 'array' },
            { fields: [button()], name: 'buttons', type: 'array' },
            { fields: [TITLE, photo()], name: 'parts', type: 'array' },
        ];
        const call = {
            text: 'Bel',
            to: { address: 'tel:+31600000000', kind: 'address' },
        };
        const { values } = await fill(
            fields,
            {
                benefits: ['Snel'],
                buttons: [call],
                parts: [{ photo: null, title: 'Een' }],
            },
            finder,
        );
        expect(values).toMatchObject({
            benefits: [{ title: 'Snel' }],
            buttons: [{ button: { text: 'Bel', url: 'tel:+31600000000' } }],
            parts: [{ title: 'Een' }],
        });
    });

    it('tell what has no field inside a row', async () => {
        const fields: Field[] = [
            { fields: [TITLE], name: 'parts', type: 'array' },
        ];
        const parts = [{ title: 'Een', word: 'a' }, { word: 'b' }];
        await expect(fill(fields, { parts }, finder)).resolves.toMatchObject({
            left: ['parts.word'],
        });
    });

    it('know other names and tell what has no field', async () => {
        const fields: Field[] = [{ name: 'showMap', type: 'checkbox' }];
        await expect(
            fill(fields, { figures: [1], quiet: '', showsMap: false }, finder),
        ).resolves.toEqual({ left: ['figures'], values: { showMap: false } });
    });
});
