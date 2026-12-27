import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import type { TextNode } from '~/server/content-view';
import { linkDishNames } from '~/views/article/dish-links';

const DISHES = [
    ['Kapsalon', 'kapsalon'],
    ['Pizza Test', 'pizza-test'],
    ['Pizza Test Speciaal', 'pizza-test-speciaal'],
    ['Kapsalon kipdöner', 'kapsalon-kipdoner'],
    ['Kip & rijst', 'kip-rijst'],
    ['Box (groot)', 'box-groot'],
].map(([name = '', address = '']) => ({ address, name }));

function words(text: string, format = 0): TextNode {
    return { format, text, type: 'text' };
}

function list(tag: 'ol' | 'ul', ...children: TextNode[]): TextNode {
    return { children: [{ children, type: 'listitem' }], tag, type: 'list' };
}

function linkedIn(locale: Locale, ...children: TextNode[]): TextNode[] {
    const { root } = linkDishNames(
        { root: { children, type: 'root' } },
        DISHES,
        locale,
    );
    return root.children ?? [];
}

function linked(...children: TextNode[]): TextNode[] {
    return linkedIn(Locale.Dutch, ...children);
}

function linksIn(node: TextNode): string[] {
    if (node.type === 'link') {
        const { url } = node.fields as { url: string };
        return [`${node.children?.[0]?.text as string} > ${url}`];
    }
    return (node.children ?? []).flatMap(linksIn);
}

function linksInItem(text: string): string[] {
    return linked(list('ul', words(text))).flatMap(linksIn);
}

describe('names of dishes in an article', () => {
    it('lead to the dish in the language of the article', () => {
        const text = list('ul', words('Pizza Test'));
        expect(linkedIn(Locale.Turkish, text).flatMap(linksIn)).toEqual([
            'Pizza Test > /tr/yemek/pizza-test/',
        ]);
    });

    it.each([
        ['Een Pizza Test, graag', ['Pizza Test > /gerecht/pizza-test/']],
        ['PIZZA TEST', ['PIZZA TEST > /gerecht/pizza-test/']],
        [
            'Pizza Test Speciaal of Pizza Test',
            [
                'Pizza Test Speciaal > /gerecht/pizza-test-speciaal/',
                'Pizza Test > /gerecht/pizza-test/',
            ],
        ],
        [
            'Kapsalon Kipdöner.',
            ['Kapsalon Kipdöner > /gerecht/kapsalon-kipdoner/'],
        ],
        ['Onze kip & rijst!', ['kip & rijst > /gerecht/kip-rijst/']],
        ['Een box (groot)', ['box (groot) > /gerecht/box-groot/']],
        ['Alleen kapsalon', []],
        ['Minipizza test en Pizza Tests', []],
        ['Kapsalon kipdönerschotel', []],
        ['Pizza Test2', []],
    ])('are linked in a bullet list: %s', (text, links) => {
        expect(linksInItem(text)).toEqual(links);
    });

    it('keep the words and look around them', () => {
        const [item] =
            linked(list('ul', words('Neem Pizza Test nu', 1)))[0]?.children ??
            [];
        expect(item?.children).toEqual([
            words('Neem ', 1),
            {
                children: [words('Pizza Test', 1)],
                fields: {
                    linkType: 'custom',
                    newTab: false,
                    url: '/gerecht/pizza-test/',
                },
                type: 'link',
            },
            words(' nu', 1),
        ]);
    });

    it('stay as they are outside a bullet list and inside a link', () => {
        const others: TextNode[] = [
            { children: [words('Pizza Test')], type: 'paragraph' },
            { children: [words('Pizza Test')], tag: 'h2', type: 'heading' },
            list('ol', words('Pizza Test'), list('ul', words('Pizza Test'))),
            list('ul', {
                children: [words('Pizza Test')],
                fields: { url: '/menu/' },
                type: 'autolink',
            }),
        ];
        expect(linked(...others)).toEqual(others);
    });

    it('are linked in a list within a list', () => {
        const nested = list('ul', list('ul', words('Pizza Test')));
        expect(linked(nested).flatMap(linksIn)).toHaveLength(1);
    });

    it('need a dish with a name of more words', () => {
        const text = {
            root: { children: [list('ul', words('Kapsalon'))], type: 'root' },
        };
        expect(linkDishNames(text, [], Locale.Dutch)).toEqual(text);
        expect(
            linkDishNames(
                text,
                [{ address: 'kapsalon', name: 'Kapsalon' }],
                Locale.Dutch,
            ),
        ).toEqual(text);
    });
});
