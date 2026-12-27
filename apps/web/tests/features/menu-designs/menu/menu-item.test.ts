import type { ChoiceGroup, Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { DepositMode } from '@minomarkt/shared/values/order';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
} from '@minomarkt/web/tests/sample-dish';
import { describe, expect, it } from 'vitest';

import { KnownGroup } from '~/features/menu-designs/menu/fact';
import {
    dearerSides,
    groupTitle,
    optionLabels,
    optionValues,
    priceForSize,
    sizeGroups,
    sizesOf,
    toMenuItem,
} from '~/features/menu-designs/menu/menu-item';

import { DUTCH_MENU, menuWordsIn } from '../words-in';
import { sampleItem, sizes } from './sample-item';

const SIZES = sampleGroup(
    'sizes',
    [
        sampleChoice('small', { label: '26 cm' }),
        sampleChoice('large', { label: '32 cm', priceCents: 400 }),
        sampleChoice('gone', { available: false, label: '40 cm' }),
    ],
    { title: 'Formaat' },
);
const SIDES = sampleGroup(
    'sides',
    [
        sampleChoice('fries', { label: 'Patat' }),
        sampleChoice('rice', { label: 'Rijst', priceCents: 150 }),
    ],
    { title: 'Patat of rijst' },
);

function ingredient(name: string): Term {
    return {
        address: name,
        id: name,
        kind: TermKind.Ingredient,
        name,
        position: 0,
        text: '',
    };
}

describe('a dish on a design', () => {
    it('has a price per size that is not off', () => {
        const item = toMenuItem(
            sampleDish('pizza', { choiceGroups: [SIZES], priceCents: 1600 }),
            DepositMode.Off,
            DUTCH_MENU,
        );
        expect(item.price).toEqual({ deposit: '', now: '€16,00', was: '' });
        expect(item.options).toEqual({
            Formaat: [
                { label: '26 cm', price: '€16,00', surcharge: '' },
                { label: '32 cm', price: '€20,00', surcharge: '€4' },
            ],
        });
        expect(priceForSize(item, '32 cm')).toBe('€20,00');
        expect(priceForSize(item, '40 cm')).toBe('');
    });

    it('keeps every size, side and glaze in another language', () => {
        const inPersian = (group: ChoiceGroup, title: string): ChoiceGroup => ({
            ...group,
            dutchTitle: group.title,
            title,
        });
        const glazes = sampleGroup('glazes', [sampleChoice('عسل')], {
            title: 'Glazuur',
        });
        const item = toMenuItem(
            sampleDish('پیتزا', {
                choiceGroups: [
                    inPersian({ ...SIZES, isSize: true }, 'اندازه'),
                    inPersian(SIDES, 'سیب‌زمینی یا برنج'),
                    inPersian(glazes, 'سس روکش'),
                ],
                depositCents: 15,
                priceCents: 1600,
            }),
            DepositMode.Included,
            menuWordsIn(Locale.Persian),
        );
        expect(sizesOf(item).map(({ label, price }) => [label, price])).toEqual(
            [
                ['26 cm', '\u2066€16.00\u2069'],
                ['32 cm', '\u2066€20.00\u2069'],
            ],
        );
        expect(dearerSides(item)).toHaveLength(1);
        expect(optionLabels([item], KnownGroup.Glaze)).toEqual(['عسل']);
        expect(groupTitle([item], KnownGroup.Glaze)).toBe('سس روکش');
        expect(item.price.deposit).not.toContain('statiegeld');
        expect(item.price.deposit).toContain('€0.15');
    });

    it('names the side that costs more, with its cents', () => {
        const item = toMenuItem(
            sampleDish('schotel', { choiceGroups: [SIDES] }),
            DepositMode.Off,
            DUTCH_MENU,
        );
        expect(dearerSides(item)).toMatchObject([
            { label: 'Rijst', surcharge: '€1,50' },
        ]);
    });

    it('never shows a price that nobody can pay', () => {
        const sauces = sampleGroup('sauces', [
            sampleChoice('Knoflook', { priceCents: 100 }),
            sampleChoice('Sambal', { priceCents: 150 }),
        ]);
        const sides = sampleGroup(
            'sides',
            [
                sampleChoice('Patat', { priceCents: 200 }),
                sampleChoice('Rijst', { priceCents: 350 }),
            ],
            { title: KnownGroup.Side },
        );
        const item = toMenuItem(
            sampleDish('schotel', {
                choiceGroups: [SIZES, sauces, sides],
                offer: { endsAt: null, priceCents: 1000, wasCents: 1200 },
            }),
            DepositMode.Off,
            DUTCH_MENU,
        );
        expect(item.price).toMatchObject({ now: '€13,00', was: '€15,00' });
        expect(sizesOf(item).map(({ price }) => price)).toEqual([
            '€13,00',
            '€17,00',
        ]);
        expect(dearerSides(item)).toMatchObject([
            { label: 'Rijst', surcharge: '€1,50' },
        ]);
    });

    it('keeps an offer and the deposit apart from the price', () => {
        const dish = sampleDish('cola', {
            depositCents: 15,
            offer: { endsAt: null, priceCents: 200, wasCents: 250 },
            priceCents: 250,
        });
        expect(
            toMenuItem(dish, DepositMode.Separate, DUTCH_MENU).price,
        ).toEqual({
            deposit: '+ €0,15 statiegeld',
            now: '€2,00',
            was: '€2,50',
        });
        expect(
            toMenuItem(dish, DepositMode.Included, DUTCH_MENU).price.deposit,
        ).toBe('incl. €0,15 statiegeld');
    });

    it('leaves out a text that only repeats the name', () => {
        const terms = [ingredient('Tonijn'), ingredient('Ui')];
        const textFor = (name: string) =>
            toMenuItem(
                sampleDish('pizza', { name, terms }),
                DepositMode.Off,
                DUTCH_MENU,
            ).description;
        expect(textFor('Pizza tonijn en ui')).toBe('');
        expect(textFor('Pizza tonijn')).toBe('Tonijn, Ui');
    });

    it('knows a repeated name in every language', () => {
        const dish = sampleDish('schotel', {
            googleName: 'Kipdönerschotel',
            name: 'Тарілка з донером із курки',
            terms: [{ ...ingredient('Донер із курки'), address: 'kipdoner' }],
        });
        expect(toMenuItem(dish, DepositMode.Off, DUTCH_MENU).description).toBe(
            '',
        );
    });

    it('keeps a number with the word behind it', () => {
        const dish = sampleDish('nuggets', { name: 'Kipnuggets 6 stuks' });
        expect(toMenuItem(dish, DepositMode.Off, DUTCH_MENU).title).toBe(
            'Kipnuggets 6\u00A0stuks',
        );
    });
});

describe('dishes together', () => {
    it('stand per set of sizes, in the order they come', () => {
        const items = [
            sampleItem('margherita', { options: sizes('26 cm', '32 cm') }),
            sampleItem('calzone'),
            sampleItem('tonno', { options: sizes('26 cm', '32 cm') }),
        ];
        expect(
            sizeGroups(items).map(({ columns, items: grouped }) => [
                columns,
                grouped.map(({ id }) => id),
            ]),
        ).toEqual([
            [
                ['26 cm', '32 cm'],
                ['margherita', 'tonno'],
            ],
            [[], ['calzone']],
        ]);
    });

    it('name each extra price of the same answer once', () => {
        const withStyle = (id: string, surcharge: string) =>
            sampleItem(id, {
                options: {
                    Stijl: [
                        { label: 'Italian', price: '€10,00', surcharge: '' },
                        { label: 'Chicago', price: '€11,00', surcharge },
                    ],
                },
            });
        expect(
            optionValues(
                [
                    sampleItem('cola'),
                    withStyle('one', '€1'),
                    withStyle('two', '€2'),
                    withStyle('three', '€1'),
                ],
                KnownGroup.Style,
                Locale.Dutch,
            ),
        ).toEqual([
            { label: 'Italian', surcharge: '' },
            { label: 'Chicago', surcharge: '€1 of €2' },
        ]);
    });
});
