import type { FlattenedField } from 'payload';
import { describe, expect, it } from 'vitest';

import { mayBeFound, pageRecord } from '~/features/search/content/page-records';

const FIELDS: Readonly<Record<string, readonly unknown[]>> = {
    accordion: [
        { name: 'title', type: 'text' },
        { name: 'anchor', type: 'text' },
        { hidden: true, name: 'secret', type: 'text' },
        { custom: { shopItems: 'dish' }, name: 'dish', type: 'text' },
        { name: 'look', type: 'select' },
        {
            custom: { view: 'link' },
            flattenedFields: [{ name: 'url', type: 'text' }],
            name: 'button',
            type: 'group',
        },
        {
            flattenedFields: [{ name: 'line', type: 'textarea' }],
            name: 'rows',
            type: 'array',
        },
        {
            hasMany: true,
            name: 'questions',
            relationTo: 'questions',
            type: 'relationship',
        },
    ],
    contact: [
        {
            flattenedFields: [
                { name: 'isShown', type: 'checkbox' },
                { name: 'text', type: 'textarea' },
            ],
            name: 'form',
            type: 'group',
        },
    ],
    'menu-book': [{ name: 'title', type: 'text' }],
};

function fieldsOf(slug: string) {
    return FIELDS[slug] as readonly FlattenedField[] | undefined;
}

function textOf(...children: object[]) {
    return { root: { children, type: 'root' } };
}

function line(...texts: string[]) {
    return {
        children: texts.map((text) => ({ text, type: 'text' })),
        type: 'paragraph',
    };
}

const PAGE = {
    _status: 'published',
    address: 'over-ons',
    id: 3,
    title: 'Over ons',
};

describe('the record of a page', () => {
    it('holds its own words and no settings', () => {
        const record = pageRecord(
            'pages',
            {
                ...PAGE,
                blocks: [
                    {
                        anchor: 'plek',
                        blockType: 'accordion',
                        button: { text: 'Bel ons', url: '/contact/' },
                        dish: 'prod_1',
                        look: 'wide',
                        questions: [
                            {
                                _status: 'published',
                                answer: textOf(line('Ja, alles.')),
                                question: 'Is het halal?',
                            },
                            {
                                _status: 'draft',
                                answer: null,
                                question: 'Nog niet',
                            },
                        ],
                        rows: [{ line: 'Eerste' }, { line: 'Tweede' }],
                        secret: 'geheim',
                        title: 'Vragen',
                    },
                    { blockType: 'menu-book', title: 'Alle gerechten' },
                    { blockType: 'gone', title: 'Weg' },
                ],
                meta: { description: 'Wie wij zijn' },
                photo: { url: '/api/media/file/zaak.webp' },
                text: textOf(line('Wel', 'kom.'), line('Tot zo.')),
            },
            fieldsOf,
        );
        expect(record).toEqual({
            address: '/over-ons/',
            group: 'pages',
            id: 'pages-3',
            image: '/api/media/file/zaak.webp',
            summary: 'Wie wij zijn',
            text: 'Welkom. Tot zo. Vragen Bel ons Eerste Tweede Is het halal? Ja, alles.',
            title: 'Over ons',
            topics: [],
        });
    });

    it.each([
        [true, 'Schrijf ons.'],
        [false, ''],
    ])('holds a part of a page only when it is shown: %s', (isShown, text) => {
        const form = { isShown, text: 'Schrijf ons.' };
        const blocks = [{ blockType: 'contact', form }];
        expect(pageRecord('pages', { ...PAGE, blocks }, fieldsOf).text).toBe(
            text,
        );
    });

    it('holds the summary and topic of an article', () => {
        expect(
            pageRecord(
                'articles',
                {
                    ...PAGE,
                    address: 'hummus',
                    meta: { description: 'Voor Google' },
                    photo: null,
                    summary: 'Kort',
                    text: textOf(line('Lang.')),
                    topic: { id: 1, name: 'Bewaren' },
                },
                fieldsOf,
            ),
        ).toMatchObject({
            address: '/kennisbank/hummus/',
            group: 'articles',
            id: 'articles-3',
            image: null,
            summary: 'Kort',
            topics: ['Bewaren'],
        });
    });
});

describe('a page that may be found', () => {
    it.each([
        ['an open page', { blocks: [{ blockType: 'accordion' }] }, true],
        ['a page with a password', { password: 'sesam' }, false],
        ['the cart', { blocks: [{ blockType: 'cart' }] }, false],
        ['the checkout', { blocks: [{ blockType: 'checkout' }] }, false],
        [
            'the account',
            { blocks: [{ blockType: 'account-dashboard' }] },
            false,
        ],
    ])('knows %s', (_name, values, isFound) => {
        expect(mayBeFound({ ...PAGE, ...values })).toBe(isFound);
    });
});
