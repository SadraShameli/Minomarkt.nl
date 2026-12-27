import { amountText } from '@minomarkt/shared/amounts';
import type { CartLine } from '@minomarkt/shared/shapes/cart';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import type * as AmountFields from '~/features/menu/amount-field';
import type * as OrderLines from '~/features/order/order-lines';
import { DishLine } from '~/features/cart/page/dish-line';

import { sampleLine } from '../sample-cart';

const { openWindow, wantLine } = vi.hoisted(() => ({
    openWindow: vi.fn<(asked: { readonly opener: unknown }) => void>(),
    wantLine: vi.fn(),
}));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({
        busyIds: [],
        store: { wantLine },
        wishedPieces: new Map(),
    }),
}));
vi.mock('~/features/dish', () => ({
    openWindow,
    WindowKind: { Dish: 'dish' },
}));
vi.mock('~/features/menu', async () => ({
    AmountField: (
        await vi.importActual<typeof AmountFields>(
            '~/features/menu/amount-field',
        )
    ).AmountField,
    DishPhoto: () => null,
    SaveDish: () => null,
}));
vi.mock('~/features/order', async () => {
    const lines = await vi.importActual<typeof OrderLines>(
        '~/features/order/order-lines',
    );
    return { DishChoices: lines.DishChoices, unitOf: lines.unitOf };
});

const dish = { id: 'kapsalon', name: 'Kapsalon' };
const group = { id: 'sauce', name: 'Saus' };
const SAUCE = {
    choiceId: 'garlic',
    groupId: 'sauce',
    groupTitle: 'Saus',
    label: 'Knoflooksaus',
    priceCents: 50,
};
const LOST: CartLine['problems'][number] = {
    code: 'choice_off',
    values: { choice: { id: 'garlic', name: 'Knoflooksaus' }, dish, group },
};

const onRemove = vi.fn();

function show(changes: Partial<CartLine> = {}): HTMLElement {
    return render(
        <DishLine
            isFirst={false}
            line={sampleLine('one', changes)}
            onRemove={onRemove}
        />,
    ).container;
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('DishLine', () => {
    it('shows the dish with its price, choices and total', () => {
        const { textContent } = show({
            choices: [SAUCE],
            pieceCents: 1050,
            pieces: 2,
            totalCents: 2100,
        });
        expect(textContent).toContain(`${amountText(1050)} per stuk`);
        expect(textContent).toContain(`Knoflooksaus +${amountText(50)}`);
        expect(textContent).toContain(amountText(2100));
        expect(
            screen.getByRole('link', { name: 'Kapsalon' }).getAttribute('href'),
        ).toBe('/product/kapsalon/');
    });

    it('changes the amount and removes the line', () => {
        show({ pieces: 2 });
        fireEvent.click(screen.getByRole('button', { name: 'Verhogen' }));
        expect(wantLine).toHaveBeenCalledWith('one', 3);
        fireEvent.click(
            screen.getByRole('button', { name: 'Verwijder Kapsalon' }),
        );
        expect(onRemove).toHaveBeenCalledOnce();
    });

    it('opens the window filled in', () => {
        show({ hasChoices: true });
        const button = screen.getByRole('button', {
            name: 'Wijzigen: Kapsalon',
        });
        fireEvent.click(button);
        const [wish] = openWindow.mock.lastCall ?? [];
        assert(wish);
        const { opener, ...asked } = wish;
        expect(asked).toMatchObject({
            address: 'kapsalon',
            change: { id: 'one' },
            kind: 'dish',
        });
        expect(opener).toBe(button);
    });

    it('has nothing to change without choices', () => {
        show();
        expect(
            screen.queryByRole('button', { name: 'Wijzigen: Kapsalon' }),
        ).toBeNull();
    });

    it('names the pickup day of a dish that is ordered ahead', () => {
        expect(
            show({
                preorder: {
                    day: '2027-01-09',
                    orderUntil: '2027-01-08T11:00:00.000Z',
                },
            }).textContent,
        ).toContain('Afhalen op zaterdag 9 januari');
    });

    it('asks for another choice when one is lost', () => {
        const { textContent } = show({ problems: [LOST] });
        expect(textContent).toContain(
            'Je keuze bij Saus is niet meer beschikbaar. Kies iets anders.',
        );
        expect(
            screen.getByRole('button', { name: 'Wijzigen: Kapsalon' }),
        ).toBeDefined();
    });

    it('keeps the warnings of two groups apart', () => {
        const fault = vi
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);
        const { textContent } = show({
            problems: [
                { code: 'choice_required', values: { dish, group } },
                {
                    code: 'choice_required',
                    values: { dish, group: { id: 'bread', name: 'Brood' } },
                },
            ],
        });
        expect(textContent).toContain('Saus');
        expect(textContent).toContain('Brood');
        expect(fault).not.toHaveBeenCalled();
        fault.mockRestore();
    });

    it.each<[CartLine['problems'][number], string]>([
        [{ code: 'dish_off', values: { dish } }, 'Niet op voorraad'],
        [
            { code: 'not_enough_stock', values: { item: dish, left: 1 } },
            'Niet op voorraad',
        ],
        [
            {
                code: 'has_your_allergen',
                values: {
                    allergens: [{ id: 'gluten', name: 'Gluten' }],
                    choice: null,
                    dish,
                },
            },
            'Bevat je allergenen',
        ],
    ])('warns: %o', (problem, text) => {
        expect(show({ problems: [problem] }).textContent).toContain(text);
    });

    it('does not link to a dish that is gone', () => {
        show({
            hasChoices: true,
            problems: [{ code: 'dish_gone', values: { dish } }],
        });
        expect(screen.queryByRole('link')).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'Wijzigen: Kapsalon' }),
        ).toBeNull();
    });
});
