import {
    makeChoice,
    makeDish,
    makeGroup,
} from '@minomarkt/medusa/tests/workflows/menu/examples';
import { makeCategory } from '@minomarkt/medusa/tests/workflows/search/examples';
import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import type { MenuBookAnswer } from '@minomarkt/shared/shapes/menu-book';
import {
    CategoryPlace,
    DishAvailability,
    DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import {
    buildMenu,
    countItems,
    type GoogleMenu,
} from '~/workflows/google/build-menu';
import { readMenuFault } from '~/workflows/google/menu-fault';

type Chosen = Extract<MenuBookAnswer, { state: 'ready' }>['categories'];

const PIZZA = makeCategory('pizza', { name: 'Pizza', text: 'Uit de oven.' });
const DRINKS = makeCategory('drinks', { name: 'Dranken' });

function dishIn(
    categoryId: string,
    id: string,
    values: Partial<Dish> = {},
): Dish {
    return makeDish(id, { categoryIds: [categoryId], ...values });
}

function build(
    categories: readonly Category[],
    dishes: readonly Dish[],
    chosen: Chosen = [],
): GoogleMenu {
    return buildMenu({
        book: {
            address: '/menu/',
            categories: chosen,
            state: 'ready',
            title: 'Menukaart',
        },
        menu: {
            categories: [...categories],
            dishes: [...dishes],
            packages: [],
            offers: [],
            terms: [],
        },
        siteAddress: 'https://example.test',
    });
}

function namesIn({ sections }: GoogleMenu): Record<string, string[]> {
    return Object.fromEntries(
        sections.map(({ items, labels }) => [
            labels[0].displayName,
            items.map((item) => item.labels[0].displayName),
        ]),
    );
}

describe('the menu for Google', () => {
    it('names the page, its address and the text of a category', () => {
        const menu = build([PIZZA], [dishIn('pizza', 'a')]);
        expect(menu).toMatchObject({
            labels: [{ displayName: 'Menukaart', languageCode: 'nl' }],
            sections: [
                {
                    labels: [
                        {
                            description: 'Uit de oven.',
                            displayName: 'Pizza',
                        },
                    ],
                },
            ],
            sourceUrl: 'https://example.test/menu/',
        });
        expect(countItems(menu)).toBe(1);
    });

    it('follows the owner, then adds what is not in the list', () => {
        const dishes = [
            dishIn('pizza', 'a'),
            dishIn('pizza', 'b'),
            dishIn('pizza', 'c'),
            dishIn('drinks', 'cola'),
        ];
        const menu = build([PIZZA, DRINKS], dishes, [
            { categoryId: 'drinks', dishIds: [] },
            { categoryId: 'pizza', dishIds: ['c', 'a'] },
        ]);
        expect(Object.entries(namesIn(menu))).toEqual([
            ['Dranken', ['cola']],
            ['Pizza', ['c', 'a']],
        ]);
        expect(
            Object.keys(
                namesIn(
                    build([PIZZA, DRINKS], dishes, [
                        { categoryId: 'drinks', dishIds: [] },
                    ]),
                ),
            ),
        ).toEqual(['Dranken', 'Pizza']);
    });

    it('names a category after its parent, unless both are equal', () => {
        const oven = makeCategory('oven', { name: 'Oven' });
        const child = { ...PIZZA, parentId: 'oven' };
        const same = makeCategory('same', { name: 'Oven', parentId: 'oven' });
        const menu = build(
            [oven, child, same],
            [dishIn('pizza', 'a'), dishIn('same', 'b')],
        );
        expect(Object.keys(namesIn(menu))).toEqual(['Oven: Pizza', 'Oven']);
    });

    it('leaves out hidden and preorder dishes, and empty categories', () => {
        const hidden = makeCategory('hidden', {
            hiddenPlaces: [CategoryPlace.Menu],
        });
        const preorder = {
            day: '2027-01-09',
            orderUntil: '2027-01-08T10:00:00.000Z',
        };
        const menu = build(
            [PIZZA, DRINKS, hidden],
            [
                dishIn('pizza', 'shown'),
                dishIn('pizza', 'unlisted', { hiddenFromList: true }),
                dishIn('drinks', 'later', { preorder }),
                dishIn('hidden', 'secret'),
            ],
        );
        expect(namesIn(menu)).toEqual({ Pizza: ['shown'] });
    });

    it('keeps a dish that is switched off', () => {
        const availability = DishAvailability.SoldOut;
        const menu = build([PIZZA], [dishIn('pizza', 'off', { availability })]);
        expect(namesIn(menu)).toEqual({ Pizza: ['off'] });
    });

    it('sends the ingredients, diets and "pittig", also at a choice', () => {
        const diet = (address: string) => ({
            address,
            id: address,
            kind: TermKind.Diet,
            name: address,
            position: 0,
            text: '',
        });
        const size = makeGroup('size', {
            choices: [
                makeChoice('26 cm'),
                makeChoice('32 cm', { priceCents: 300 }),
            ],
            required: true,
        });
        const [section] = build(
            [PIZZA],
            [
                dishIn('pizza', 'Pizza', {
                    choiceGroups: [size],
                    labels: [DishLabel.Spicy],
                    terms: [diet('vegetarisch'), diet('keto'), diet('halal')],
                    text: 'kaas, tomaat',
                }),
            ],
        ).sections;
        const attributes = {
            dietaryRestriction: ['VEGETARIAN', 'HALAL'],
            spiciness: 'MEDIUM',
        };
        expect(section?.items).toMatchObject([
            {
                attributes: { ...attributes, price: { units: '10' } },
                labels: [
                    {
                        description: 'kaas, tomaat',
                        displayName: 'Pizza (26 cm)',
                    },
                ],
                options: [
                    {
                        attributes: { ...attributes, price: { units: '13' } },
                        labels: [{ displayName: 'Pizza (32 cm)' }],
                    },
                ],
            },
        ]);
    });

    it.each(['no_page', 'no_block', 'several_blocks'] as const)(
        'does not exist with %s',
        (state) => {
            expect(() =>
                buildMenu({
                    book: { state },
                    menu: {
                        categories: [],
                        dishes: [],
                        packages: [],
                        offers: [],
                        terms: [],
                    },
                    siteAddress: 'https://example.test',
                }),
            ).toThrow('page_wrong');
        },
    );

    it('does not exist without a dish', () => {
        try {
            build([PIZZA], []);
            expect.unreachable();
        } catch (error) {
            expect(readMenuFault(error)?.fault).toBe('page_wrong');
        }
    });
});
