import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { PackageTile } from '~/features/menu/packages/package-tile';
import { packagesBase } from '~/features/menu/packages/packages-base';
import { TileShape, TileTone } from '~/features/menu/packages/tile-plan';

import { makeCategory } from '../catalogue/examples';

vi.mock('~/features/menu/order-button', () => ({
    OrderButton: ({ children }: { readonly children: ReactNode }) => (
        <button type="button">{children}</button>
    ),
}));

const CATEGORIES = [
    makeCategory('pizza', 'Pizza’s', CategoryKind.Pizza),
    makeCategory('drinken', 'Drinken', CategoryKind.Drinks),
];
const PIZZA = sampleDish('pizza', { categoryIds: ['pizza'] });
const COLA = sampleDish('coca-cola', { categoryIds: ['drinken'] });
const OFFERED = samplePackage({
    dishesCents: 2200,
    items: [
        { dishId: 'pizza', id: 'a', pieces: 1, position: 1 },
        { dishId: 'coca-cola', id: 'b', pieces: 2, position: 2 },
    ],
    name: 'Avond thuis',
    priceCents: 1980,
    requiredCents: 0,
    savingCents: 220,
});

function show(pizza = PIZZA): string {
    const [offered] = packagesBase(
        {
            categories: CATEGORIES,
            dishes: [pizza, COLA],
            packages: [OFFERED],
            offers: [],
            terms: [],
        },
        {
            kinds: translatorIn('nl', 'dish.kinds'),
            locale: 'nl',
            t: translatorIn('nl', 'menu'),
        },
    ).packages;
    if (offered === undefined) {
        throw new Error('The package is missing');
    }
    const { container } = render(
        <PackageTile
            drawings={{}}
            isFirst={false}
            look={{ shape: TileShape.Wide, tone: TileTone.Sand }}
            offered={offered}
            pictures={{}}
        />,
    );
    return container.textContent.replaceAll('\u00A0', ' ');
}

afterEach(cleanup);

it('names what is inside, the price and the saving', () => {
    const text = show();
    expect(text).toContain('1 pizza en 2 cola');
    expect(text).toContain('€19,80');
    expect(text).toContain('Oorspronkelijke prijs: €22,00');
    expect(text).toContain('Je bespaart €2,20');
});

it('leads to the page of the package', () => {
    show();
    expect(
        screen.getByRole('link', { name: 'Avond thuis' }).getAttribute('href'),
    ).toMatch(/^\/pakketten\/[^/]+\/$/);
});

it('asks to compose only when something must be chosen', () => {
    show();
    expect(screen.getByRole('button').textContent).toBe(
        'In winkelmandje Avond thuis',
    );
    cleanup();
    show({
        ...PIZZA,
        choiceGroups: [sampleGroup('size', [sampleChoice('large')])],
    });
    expect(screen.getByRole('button').textContent).toBe(
        'Stel samen Avond thuis',
    );
});
