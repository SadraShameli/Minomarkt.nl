import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import { ChoiceKind, PriceRule } from '@minomarkt/shared/values/catalogue';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { assert, describe, expect, it, vi } from 'vitest';

import {
    looksInRow,
    PackageCard,
    PackageTone,
} from '~/features/menu/package-card';
import {
    packageCardFacts,
    type PackedDish,
} from '~/features/menu/package-card-facts';

vi.mock('~/features/menu/order-button', () => ({
    OrderButton: ({ children }: { readonly children: ReactNode }) => (
        <button type="button">{children}</button>
    ),
}));

const SAUCE: Dish['choiceGroups'][number] = {
    choices: [],
    helpText: '',
    id: 'sauce',
    isSize: false,
    kind: ChoiceKind.Single,
    maximum: 1,
    minimum: 1,
    position: 1,
    required: true,
    shownWhen: null,
    title: 'Saus',
};

const DISHES: readonly PackedDish[] = [
    {
        address: 'kapsalon',
        choiceGroups: [],
        id: 'kapsalon',
        name: 'Kapsalon',
        photo: null,
    },
    {
        address: 'cola',
        choiceGroups: [],
        id: 'cola',
        name: 'Cola',
        photo: null,
    },
];

const OFFERED: Package = {
    address: 'samen',
    available: true,
    description: '',
    dishesCents: 2500,
    googleId: '900',
    id: 'package-1',
    items: [
        { dishId: 'cola', id: 'item-2', pieces: 1, position: 2 },
        { dishId: 'kapsalon', id: 'item-1', pieces: 2, position: 1 },
    ],
    name: 'Samen eten voor 2 personen',
    photo: null,
    position: 1,
    price: { rule: PriceRule.FixedPrice, priceCents: 2200 },
    priceCents: 2200,
    salesRank: null,
    requiredCents: 0,
    savingCents: 300,
    searchDescription: '',
    titleLanguages: [],
    searchTitle: '',
    updatedAt: '2027-01-04T09:00:00.000Z',
    squarePhoto: null,
    subtitle: '',
    unavailableDishIds: [],
};

function show(
    offered: Partial<Package> = {},
    dishes: readonly PackedDish[] = DISHES,
): string {
    const [look] = looksInRow(1);
    assert(look);
    const { container } = render(
        <PackageCard
            look={look}
            offered={packageCardFacts({ ...OFFERED, ...offered }, dishes)}
        />,
    );
    return container.textContent.replaceAll('\u00A0', ' ');
}

describe('PackageCard', () => {
    it('shows the dishes in their order with their number', () => {
        show();
        expect(
            screen
                .getAllByRole('listitem')
                .map((item) =>
                    item.querySelector('a')?.getAttribute('aria-label'),
                ),
        ).toEqual(['2× Kapsalon', '1× Cola']);
    });

    it('shows what the package saves', () => {
        const text = show();
        expect(text).toContain('Je bespaart €3,00');
        expect(text).toContain('€22,00');
        expect(text).toContain('Oorspronkelijke prijs: €25,00');
    });

    it('counts required choices that cost money in both prices', () => {
        const text = show({ requiredCents: 100 });
        expect(text).toContain('Je bespaart €3,00');
        expect(text).toContain('€23,00');
        expect(text).toContain('Oorspronkelijke prijs: €26,00');
    });

    it('shows no struck price without a saving', () => {
        const text = show({ savingCents: 0 });
        expect(text).not.toContain('Je bespaart');
        expect(text).not.toContain('€25,00');
    });

    it('asks to compose only when a dish has a required choice', () => {
        show();
        expect(screen.getByRole('button').textContent).toContain(
            'In winkelmandje',
        );
        show(
            {},
            DISHES.map((dish) => ({ ...dish, choiceGroups: [SAUCE] })),
        );
        expect(screen.getAllByRole('button')[1]?.textContent).toContain(
            'Stel samen',
        );
    });
});

describe('looks of packages', () => {
    it('makes one package in a row larger', () => {
        expect(looksInRow(1)).toMatchObject([{ isAlone: true, isWide: true }]);
        expect(
            looksInRow(3, [PackageTone.Sand]).map(({ isAlone, tone }) => [
                isAlone,
                tone,
            ]),
        ).toEqual([
            [false, 'sand'],
            [false, 'sand'],
            [false, 'sand'],
        ]);
    });
});
