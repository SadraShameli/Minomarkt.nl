import { amountText } from '@minomarkt/shared/amounts';
import type { CartLine, CartView } from '@minomarkt/shared/shapes/cart';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Summary } from '~/features/checkout/summary';

import { EXAMPLE_CART } from './example-cart';

vi.mock('~/features/cart', () => ({
    AmountLines: ({ cart }: { cart: CartView }) => (
        <p>Totaal {amountText(cart.amounts.total.netCents)}</p>
    ),
    CouponForm: () => null,
    GuestPoints: () => null,
    MemberPoints: () => null,
}));

const DISH: CartLine = {
    address: 'kapsalon',
    choices: [
        {
            choiceId: 'garlic',
            groupId: 'sauce',
            groupTitle: 'Saus',
            label: 'Knoflooksaus',
            priceCents: 50,
        },
    ],
    depositCents: 0,
    dishId: 'dish_1',
    googleId: 'dish_1',
    id: 'line_1',
    maximumPieces: 99,
    name: 'Kapsalon',
    photo: null,
    pieceCents: 1050,
    pieces: 2,
    position: 1,
    problems: [],
    totalCents: 2100,
    hasChoices: true,
    preorder: null,
    unit: DishUnit.Piece,
    wasPieceCents: null,
};

const CART: CartView = {
    ...EXAMPLE_CART,
    count: 3,
    lines: [DISH],
    packages: [
        {
            address: 'familiepakket',
            dishesCents: 3000,
            googleId: 'package_1',
            key: 'package_line_1',
            lines: [
                {
                    ...DISH,
                    choices: [],
                    id: 'line_2',
                    itemId: 'item_1',
                    name: 'Pizza',
                },
            ],
            maximumPieces: 99,
            name: 'Familiepakket',
            packageId: 'package_1',
            photo: null,
            pieces: 1,
            position: 0,
            problems: [],
            hasChoices: false,
            savingCents: 300,
            totalCents: 2700,
        },
    ],
};

describe('Summary', () => {
    it('shows every dish and package with the amounts of the cart', () => {
        const { container } = render(<Summary cart={CART} faults={[]} />);
        const text = container.textContent;
        expect(text).toContain('3 producten');
        expect(text).toContain('2× Kapsalon');
        expect(text).toContain(amountText(2100));
        expect(text).toContain(`${amountText(1050)} per stuk`);
        expect(text).toContain(`Knoflooksaus +${amountText(50)}`);
        expect(text).toContain('1× Familiepakket');
        expect(text.indexOf('Familiepakket')).toBeLessThan(
            text.indexOf('Kapsalon'),
        );
        expect(text).toContain(amountText(2700));
        expect(text).toContain(`Je bespaart ${amountText(300)}`);
    });

    it('changes together with the cart', () => {
        const { container, rerender } = render(
            <Summary cart={CART} faults={[]} />,
        );
        rerender(
            <Summary
                cart={{
                    ...CART,
                    count: 1,
                    lines: [{ ...DISH, pieces: 1, totalCents: 1050 }],
                    packages: [],
                }}
                faults={['Kapsalon is niet beschikbaar.']}
            />,
        );
        expect(container.textContent).toContain('1 product');
        expect(container.textContent).toContain('1× Kapsalon');
        expect(container.textContent).not.toContain('Familiepakket');
        expect(container.textContent).toContain(
            'Kapsalon is niet beschikbaar.',
        );
    });

    it('folds the dishes open and closed', () => {
        render(<Summary cart={CART} faults={[]} />);
        const button = screen.getByRole('button', {
            name: 'Producten bekijken',
        });
        fireEvent.click(button);
        expect(button.textContent).toBe('Producten verbergen');
        expect(button.getAttribute('aria-expanded')).toBe('true');
    });
});
