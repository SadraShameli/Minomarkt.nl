import type { CartView } from '@minomarkt/shared/shapes/cart';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CouponForm } from '~/features/cart/page/coupon-form';

const { change } = vi.hoisted(() => ({ change: vi.fn() }));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ isWaiting: false, cartClient: { change } }),
}));

const WITH_COUPON: CartView = {
    ...EXAMPLE_CART,
    coupons: [
        { code: 'zomer10', pieces: null, savingCents: 270, welcome: false },
    ],
};

const field = () =>
    screen.getByRole<HTMLInputElement>('textbox', { name: 'Kortingscode' });

const apply = () => screen.getByRole('button', { name: 'Toepassen' });

function type(code: string): void {
    fireEvent.change(field(), { target: { value: code } });
}

async function press(button: HTMLElement): Promise<void> {
    await act(async () => {
        fireEvent.click(button);
        await Promise.resolve();
    });
}

beforeEach(() => {
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
            addEventListener: vi.fn(),
            matches: true,
            removeEventListener: vi.fn(),
        })),
    );
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('CouponForm', () => {
    it('asks for a code when the field is empty', async () => {
        render(<CouponForm cart={EXAMPLE_CART} />);
        await press(apply());
        expect(screen.getByRole('alert').textContent).toBe(
            'Voer een kortingscode in.',
        );
        expect(document.activeElement).toBe(field());
        expect(change).not.toHaveBeenCalled();
    });

    it('keeps a refused code with its reason and the focus', async () => {
        change.mockResolvedValue({
            code: 'coupon_unknown',
            values: { code: 'Zomer10' },
        });
        render(<CouponForm cart={EXAMPLE_CART} />);
        type(' Zomer10 ');
        await press(apply());

        expect(change).toHaveBeenCalledWith({
            code: 'Zomer10',
            kind: 'add_coupon',
        });
        expect(screen.getByRole('alert').textContent).toBe(
            'Kortingscode "Zomer10" bestaat niet.',
        );
        expect(field().value).toBe(' Zomer10 ');
        expect(field().getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(field());
    });

    it('sends the code with Enter', async () => {
        change.mockResolvedValue(WITH_COUPON);
        render(<CouponForm cart={EXAMPLE_CART} />);
        type('Zomer10');
        await act(async () => {
            fireEvent.keyDown(field(), { key: 'Enter' });
            await Promise.resolve();
        });
        expect(change).toHaveBeenCalledOnce();
        expect(field().value).toBe('');
    });

    it('goes to the button that takes the coupon off', async () => {
        change.mockResolvedValue(WITH_COUPON);
        const { rerender } = render(<CouponForm cart={EXAMPLE_CART} />);
        type('Zomer10');
        rerender(<CouponForm cart={WITH_COUPON} />);
        await press(apply());
        expect(document.activeElement).toBe(
            screen.getByRole('button', {
                name: 'Verwijder Kortingscode ZOMER10',
            }),
        );
    });

    it('takes a coupon off', async () => {
        change.mockResolvedValue(EXAMPLE_CART);
        render(<CouponForm cart={WITH_COUPON} />);
        await press(
            screen.getByRole('button', {
                name: 'Verwijder Kortingscode ZOMER10',
            }),
        );
        expect(change).toHaveBeenCalledWith({
            code: 'zomer10',
            kind: 'remove_coupon',
        });
        expect(document.activeElement).toBe(apply());
    });

    it('takes the points off', async () => {
        change.mockResolvedValue(EXAMPLE_CART);
        const { amounts } = EXAMPLE_CART;
        render(
            <CouponForm
                cart={{
                    ...EXAMPLE_CART,
                    amounts: {
                        ...amounts,
                        total: { ...amounts.total, pointsCents: 400 },
                    },
                }}
            />,
        );
        await press(
            screen.getByRole('button', { name: 'Verwijder Mino Punten' }),
        );
        expect(change).toHaveBeenCalledWith({
            kind: 'set_points',
            points: 0,
        });
    });
});
