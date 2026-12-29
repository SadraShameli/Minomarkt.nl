import type { DishCard as DishCardShape } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability, DishUnit } from '@minomarkt/shared/values/catalogue';
import { ListName } from '@minomarkt/shared/values/measuring';
import { DepositMode } from '@minomarkt/shared/values/order';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DishCard } from '~/features/menu/dish-card';
import { LabelPlace } from '~/features/menu/dish-labels';
import {
    type OrderActions,
    OrderActionsContext,
    type OrderAnswer,
} from '~/features/menu/order-actions';

const { measureOpenedCard, visitor, watchCard } = vi.hoisted(() => ({
    measureOpenedCard: vi.fn(),
    visitor: { conflicts: [] as string[], mayOrder: true },
    watchCard: vi.fn(() => () => undefined),
}));

vi.mock('~/features/measuring', () => ({
    dishItem: ({ googleId }: DishCardShape) => ({ googleId }),
    measureOpenedCard,
    watchCard,
}));
vi.mock('~/features/menu/order-button', () => ({
    OrderButton: ({
        children,
        onClick,
    }: {
        readonly children: ReactNode;
        readonly onClick: () => void;
    }) => (
        <button onClick={onClick} type="button">
            {children}
        </button>
    ),
}));
vi.mock('~/features/menu/save-dish', () => ({ SaveDish: () => null }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({
        conflictsOf: () => visitor.conflicts,
        mayOrder: visitor.mayOrder,
    }),
}));

const DISH: DishCardShape = {
    address: 'kapsalon',
    availability: DishAvailability.Available,
    categoryIds: [],
    depositCents: 0,
    googleId: '101',
    hasChoices: false,
    hiddenFromList: false,
    id: 'dish-1',
    labels: [],
    name: 'Kapsalon',
    offer: null,
    onePerOrder: false,
    photo: null,
    position: 1,
    preorder: null,
    priceCents: 950,
    priceFrom: false,
    requiredCents: 0,
    rating: null,
    terms: [],
    text: 'Friet met vlees',
    unit: DishUnit.Piece,
};

const SEEN: unknown = expect.objectContaining({
    id: 'dish-1',
    isPriceOfNow: false,
    priceCents: 950,
});

let inCart = 0;
let answer: (value: OrderAnswer) => void = () => undefined;
const setAmount = vi.fn<OrderActions['setAmount']>();

const actions: OrderActions = {
    addDish: vi.fn(),
    addDishWithoutScripts: vi.fn(),
    addPackage: vi.fn(),
    amountOf: () => inCart,
    changeDish: vi.fn(),
    changePackage: vi.fn(),
    countOf: () => inCart,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
    setAmount,
    totalOf: () => ({ cents: null, isWaiting: false }),
};

function show(
    dish: Partial<DishCardShape> = {},
    place: LabelPlace = LabelPlace.OrderPage,
) {
    return render(
        <OrderActionsContext value={stillActions(actions)}>
            <DishCard
                depositMode={DepositMode.Off}
                dish={{ ...DISH, ...dish }}
                listName={ListName.Catalogue}
                place={place}
            />
        </OrderActionsContext>,
    );
}

const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
    inCart = 0;
    visitor.conflicts = [];
    visitor.mayOrder = true;
    setAmount.mockImplementation(() => {
        const { promise, resolve } = Promise.withResolvers<OrderAnswer>();
        answer = resolve;
        return promise;
    });
});

afterEach(() => {
    vi.clearAllMocks();
});

describe('DishCard', () => {
    it('links to the dish and is measured in its list', () => {
        show();
        const link = screen.getByRole('link', { name: 'Kapsalon' });

        expect(link.getAttribute('href')).toBe('/gerecht/kapsalon/');
        expect(watchCard).toHaveBeenCalledWith(expect.any(Element), {
            item: { googleId: '101' },
            listName: 'catalogue',
        });
        fireEvent.click(button('Bestellen Kapsalon'));
        expect(measureOpenedCard).toHaveBeenCalledTimes(1);
    });

    it('has a counter only for a dish without choices on the order page', () => {
        show({}, LabelPlace.Row);
        expect(
            screen.queryByRole('button', { name: 'Kapsalon bestellen' }),
        ).toBeNull();
    });

    it('says how many of a dish with choices are in the cart', () => {
        inCart = 2;
        show({ hasChoices: true });
        expect(
            screen.getByRole('button', {
                name: /^Bestellen Kapsalon ?, 2 in je winkelmandje$/,
            }),
        ).toBeTruthy();
    });

    it.each([
        [{ availability: DishAvailability.SoldOut }, 'Uitverkocht'],
        [{ availability: DishAvailability.NoPrice, priceCents: null }, ''],
    ])('has no button when it cannot be ordered', (dish, text) => {
        const { container } = show(dish);
        expect(screen.queryAllByRole('button')).toEqual([]);
        expect(container.textContent).toContain(text);
    });

    it('has no button while ordering is off', () => {
        visitor.mayOrder = false;
        show();
        expect(screen.queryAllByRole('button')).toEqual([]);
    });

    it('warns for an allergen to avoid', () => {
        visitor.conflicts = ['Gluten'];
        show();
        expect(screen.getByText('Bevat je allergenen')).toBeTruthy();
    });
});

describe('counter of a card', () => {
    it('shows the pressed amount at once and then follows the cart', async () => {
        show();
        fireEvent.click(button('Kapsalon bestellen'));

        const counter = screen.getByRole('group', { name: 'Aantal Kapsalon' });
        expect(counter.textContent).toContain('1');
        expect(document.activeElement).toBe(button('Verhogen'));
        expect(button('Verwijderen uit winkelmandje')).toBeTruthy();

        fireEvent.click(button('Verhogen'));
        expect(setAmount).toHaveBeenLastCalledWith(SEEN, 2);
        expect(button('Verlagen')).toBeTruthy();

        inCart = 2;
        await act(async () => answer({ code: 'busy', values: {} }));
        expect(button('Verlagen')).toBeTruthy();
    });

    it('goes back to the plus after the last one', () => {
        inCart = 1;
        show();
        fireEvent.click(button('Verwijderen uit winkelmandje'));

        expect(setAmount).toHaveBeenCalledWith(SEEN, 0);
        expect(document.activeElement).toBe(button('Kapsalon bestellen'));
    });
});
