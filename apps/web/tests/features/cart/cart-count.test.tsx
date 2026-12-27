import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CartCount } from '~/features/cart/cart-count';

const { cart } = vi.hoisted(() => ({
    cart: { changesDishes: false, count: 0 },
}));

vi.mock('~/features/cart/cart-provider', () => ({ useCart: () => cart }));

beforeEach(() => {
    cart.changesDishes = false;
});

describe('CartCount', () => {
    it('is not there at zero', () => {
        cart.count = 0;
        const { container } = render(<CartCount />);
        expect(container.textContent).toBe('');
    });

    it.each([
        [1, '1 product'],
        [3, '3 producten'],
    ])('reads %i out as %s', (count, text) => {
        cart.count = count;
        render(<CartCount />);
        expect(screen.getByText(text).className).toContain('sr-only');
    });

    it('shows three dots while a dish changes', () => {
        cart.count = 3;
        cart.changesDishes = true;
        const { container } = render(<CartCount />);
        expect(container.querySelectorAll('.bg-current')).toHaveLength(3);
    });
});
