import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { KnownGroup } from '~/features/menu-designs/menu/fact';
import {
    dearerSides,
    optionValues,
    priceForSize,
    sizeGroups,
    toMenuItem,
} from '~/features/menu-designs/menu/menu-item';

import {
    sampleChoice,
    sampleDish,
    sampleGroup,
} from '../../../sample-dish';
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
        drawing: null,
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

    it('names the side that costs more, with its cents', () => {
        const item = toMenuItem(
            sampleDish('schotel', { choiceGroups: [SIDES] }),
            DepositMode.Off,
        );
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
        expect(toMenuItem(dish, DepositMode.Separate).price).toEqual({
            deposit: '+ €0,15 statiegeld',
            now: '€2,00',
            was: '€2,50',
        });
        expect(toMenuItem(dish, DepositMode.Included).price.deposit).toBe(
            'incl. €0,15 statiegeld',
        );
    });

    it('leaves out a text that only repeats the name', () => {
        const terms = [ingredient('Tonijn'), ingredient('Ui')];
        const textFor = (name: string) =>
            toMenuItem(sampleDish('pizza', { name, terms }), DepositMode.Off)
                .description;
        expect(textFor('Pizza tonijn en ui')).toBe('');
        expect(textFor('Pizza tonijn')).toBe('Tonijn, Ui');
    });

    it('keeps a number with the word behind it', () => {
        const dish = sampleDish('nuggets', { name: 'Kipnuggets 6 stuks' });
        expect(toMenuItem(dish, DepositMode.Off).title).toBe(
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
            ),
        ).toEqual([
            { label: 'Italian', surcharge: '' },
            { label: 'Chicago', surcharge: '€1 of €2' },
        ]);
    });
});
