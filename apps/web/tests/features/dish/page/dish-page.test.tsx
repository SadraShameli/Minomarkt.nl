import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { sampleDish, samplePackage } from '@minomarkt/web/tests/sample-dish';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DishPage, packagesWith } from '~/features/dish/page/dish-page';

interface RowProps {
    readonly link: { readonly title: string; readonly url: string };
    readonly text?: string;
    readonly title: string;
}

vi.mock('~/features/menu/ask-menu-now', () => ({
    askItemsNow: () => Promise.reject(new Error('The shop is silent')),
    askMenuNow: () => Promise.reject(new Error('The shop is silent')),
}));
vi.mock('~/features/dish/page/dish-opening', () => ({
    DishOpening: () => null,
}));
vi.mock('~/features/menu/availability-badge', () => ({
    canBeOrdered: () => true,
}));
vi.mock('~/features/reviews', () => ({ DishReviews: () => <p>Reviews</p> }));
vi.mock('~/features/menu', () => {
    const Through = ({ children }: { readonly children: ReactNode }) =>
        children;
    const Row = ({ link, text, title }: RowProps) => (
        <div>
            <h2>{title}</h2>
            {text && <p>{text}</p>}
            <a href={link.url}>{link.title}</a>
        </div>
    );
    return {
        DishRow: Row,
        MeasureViewedDish: () => null,
        ItemsNowPlace: Through,
        MenuNowPlace: Through,
        PackageRow: Row,
        RowTitle: ({ children }: { readonly children: ReactNode }) => (
            <h2>{children}</h2>
        ),
        ShownDish: { parse: (dish: unknown) => dish },
    };
});

const settings = {
    messages: { stockAlertConfirm: false },
    ordering: { depositMode: DepositMode.Off },
    reviews: { googleUrl: '' },
} as SiteSettings;

function packageWith(id: string) {
    return samplePackage({
        id,
        items: [{ dishId: 'pizza', id: `${id}-item`, pieces: 1, position: 0 }],
    });
}

const PIZZAS = {
    address: 'pizza',
    bestSoldDishIds: [],
    hiddenPlaces: [],
    homePosition: null,
    id: 'pizzas',
    kind: CategoryKind.Pizza,
    name: 'Pizza',
    parentId: null,
    photo: null,
    position: 0,
    searchDescription: '',
    searchTitle: '',
    shortName: 'Pizza',
    text: '',
    titleLanguages: [],
    updatedAt: '2027-01-04T09:00:00.000Z',
};

const inPizzas = { categoryIds: [PIZZAS.id] };

function show(changes: Partial<Dish>, packageIds: string[] = []): string[] {
    const dish = sampleDish('pizza', { ...inPizzas, ...changes });
    render(
        <WithQuery>
            <DishPage
                dish={dish}
                menu={{
                    categories: [PIZZAS],
                    dishes: [dish, sampleDish('calzone', inPizzas)],
                    packages: packageIds.map(packageWith),
                    offers: [],
                    terms: [],
                }}
                orderUrl="/eten/"
                privacyUrl="/privacybeleid/"
                reviews={[]}
                settings={settings}
                trail={[]}
            />
        </WithQuery>,
    );
    return screen.getAllByRole('heading').map((title) => title.textContent);
}

afterEach(cleanup);

describe('the rest of the dish page', () => {
    it('leaves out what a dish does not have', () => {
        expect(show({})).toEqual(['Gerelateerde gerechten']);
        expect(
            screen
                .getByRole('link', { name: 'Bekijk alle gerechten' })
                .getAttribute('href'),
        ).toBe('/eten/');
    });

    it('shows usage, number and the own texts of the row', () => {
        expect(
            show({
                productNumber: 'A-12',
                relatedButton: {
                    address: '/categorie/dranken/',
                    opensNewTab: false,
                    text: 'Bekijk de dranken',
                },
                relatedText: 'Lekker erbij.',
                relatedTitle: 'Maak het compleet',
                usage: 'Verwarm 5 minuten.',
            }),
        ).toEqual(['Gebruiksaanwijzing', 'Maak het compleet']);
        expect(screen.getByText(/Productnummer: A-12/)).toBeDefined();
        expect(
            screen
                .getByRole('link', { name: 'Bekijk de dranken' })
                .getAttribute('href'),
        ).toBe('/categorie/dranken/');
        expect(screen.getByText('Lekker erbij.')).toBeDefined();
    });

    it.each([
        [['one'], 'Onderdeel van dit pakket'],
        [['one', 'two'], 'Onderdeel van deze pakketten'],
    ])('names the packages %s', (ids, title) => {
        expect(show({}, ids)).toContain(title);
    });
});

it('finds at most 6 packages with the dish', () => {
    const packages = Array.from({ length: 8 }, (_, index) =>
        packageWith(`package-${index}`),
    );
    expect(packagesWith({ id: 'pizza' }, packages)).toHaveLength(6);
    expect(packagesWith({ id: 'cola' }, packages)).toEqual([]);
});
