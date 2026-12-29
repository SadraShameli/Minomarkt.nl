import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { PackagePage } from '~/features/dish/page/package-page';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';

vi.mock('~/features/menu/ask-menu-now', () => ({
    askItemsNow: () => Promise.reject(new Error('The shop is silent')),
    askMenuNow: () => Promise.reject(new Error('The shop is silent')),
}));

const { visitor } = vi.hoisted(() => ({
    visitor: {
        allergens: [],
        conflictsOf: (): string[] => [],
        isSignedIn: false,
        mayOrder: true,
        savedDishIds: [],
    },
}));

vi.mock('~/features/menu/visitor', () => ({ useVisitor: () => visitor }));
vi.mock('~/features/pickup-status/order-pass', () => ({
    readOrderingForVisitor: vi.fn(),
    startTestOrder: vi.fn(),
}));
vi.mock('~/components/frame/page-bar', () => ({
    PageBar: (props: ComponentProps<'div'>) => <div role="group" {...props} />,
}));

const actions: OrderActions = {
    addDish: vi.fn(),
    addDishWithoutScripts: vi.fn(),
    addPackage: vi.fn(),
    amountOf: () => 0,
    changeDish: vi.fn(),
    changePackage: vi.fn(),
    countOf: () => 0,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
    setAmount: vi.fn(),
};

const settings = {
    company: {
        address: {
            city: 'Voorbeeldstad',
            latitude: null,
            locality: 'winkelcentrum Voorbeeld',
            longitude: null,
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
    },
    ordering: { depositMode: 'off' },
    pickup: { daysAhead: 7, leadMinutes: 30, slotMinutes: 15 },
} as SiteSettings;

const MILK = {
    address: 'melk',
    id: 'milk',
    kind: TermKind.Allergen,
    name: 'Melk',
    position: 0,
    text: '',
};

const PIZZA = sampleDish('pizza', { name: 'Pizza', terms: [MILK] });
const COLA = sampleDish('cola', {
    name: 'Cola',
    priceCents: 250,
});

const OFFERED = samplePackage({
    description: 'Een pizza met cola. Voor een avond thuis.',
    dishesCents: 1500,
    items: [
        { dishId: 'pizza', id: 'a', pieces: 1, position: 1 },
        { dishId: 'cola', id: 'b', pieces: 2, position: 2 },
    ],
    name: 'Avond thuis',
    priceCents: 1300,
    requiredCents: 0,
    savingCents: 200,
    unavailableDishIds: ['cola'],
});

function show(dishes = [PIZZA, COLA], offered = OFFERED): void {
    render(
        <WithQuery>
            <OrderActionsContext value={stillActions(actions)}>
                <PackagePage
                    categories={[]}
                    dishes={dishes}
                    more={[]}
                    offered={offered}
                    orderUrl="/eten-bestellen/"
                    settings={settings}
                    trail={[{ title: 'Home', url: '/' }]}
                />
            </OrderActionsContext>
        </WithQuery>,
    );
}

function textOf(element: Element): string {
    return element.textContent.replaceAll('\u00A0', ' ');
}

afterEach(() => {
    cleanup();
    visitor.mayOrder = true;
});

it('shows the known allergens of every dish', () => {
    show();
    const dishOf = (name: RegExp): string =>
        textOf(
            screen.getByRole('heading', { level: 3, name }).closest('li') ??
                document.createElement('li'),
        );
    expect(dishOf(/Pizza/)).toContain('Allergenen: Melk');
    expect(dishOf(/Cola/)).not.toContain('Allergenen');
    expect(dishOf(/Cola/)).toContain('Uitverkocht');
    expect(dishOf(/Pizza/)).not.toContain('Uitverkocht');
});

it('shows the old price of a dish on offer, and that the meat is halal', () => {
    const halal = {
        address: 'halal',
        id: 'halal',
        kind: TermKind.Diet,
        name: 'Halal',
        position: 0,
        text: '',
    };
    const offer = { endsAt: null, priceCents: 900, wasCents: 1000 };
    show([{ ...PIZZA, offer, terms: [halal] }, COLA]);
    const row = screen
        .getByRole('heading', { level: 3, name: /Pizza/ })
        .closest('li');
    expect(row && textOf(row)).toContain('€10,00');
    expect(row && textOf(row)).toContain('Je bespaart €1,00');
    expect(screen.getAllByText('100% halal')).toHaveLength(2);
});

it('adds up the package as the shop does', () => {
    show();
    const receipt = textOf(
        screen.getByRole('complementary', { name: 'Prijsoverzicht' }),
    );
    expect(receipt).toContain('2× Cola€5,00');
    expect(receipt).toContain('Los besteld€15,00');
    expect(receipt).toContain('Pakketvoordeel−€2,00');
    expect(receipt).toContain('Pakketprijs€13,00');
});

it('adds up a package whose required choice costs money', () => {
    show([{ ...PIZZA, requiredCents: 100 }, COLA], {
        ...OFFERED,
        requiredCents: 100,
    });
    const receipt = textOf(
        screen.getByRole('complementary', { name: 'Prijsoverzicht' }),
    );
    expect(receipt).toContain('1× Pizza€11,00');
    expect(receipt).toContain('Los besteld€16,00');
    expect(receipt).toContain('Pakketvoordeel−€2,00');
    expect(receipt).toContain('Pakketprijs€14,00');
    expect(textOf(screen.getByRole('group', { name: OFFERED.name }))).toContain(
        '€14,00',
    );
});

it('starts pickup with choosing only when there is something to choose', () => {
    show();
    expect(screen.getByText('Bestel dit pakket')).toBeDefined();
    cleanup();
    show([
        {
            ...PIZZA,
            choiceGroups: [sampleGroup('size', [sampleChoice('large')])],
        },
        COLA,
    ]);
    expect(screen.getByText('Stel dit pakket samen')).toBeDefined();
});

it('leads to all dishes when nothing can be ordered', () => {
    visitor.mayOrder = false;
    show();
    const bar = screen.getByRole('group', { name: 'Avond thuis' });
    expect(
        within(bar)
            .getByRole('link', { name: 'Bekijk alle gerechten' })
            .getAttribute('href'),
    ).toBe('/producten/');
});
