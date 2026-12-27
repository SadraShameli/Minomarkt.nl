import type { CartView } from '@minomarkt/shared/shapes/cart';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CartNotices } from '~/features/cart/page/cart-notices';
import type * as AvailabilityBadge from '~/features/menu/availability-badge';

vi.mock('~/features/menu', async () => ({
    ...(await vi.importActual<typeof AvailabilityBadge>(
        '~/features/menu/availability-badge',
    )),
}));

const LOST_COUPON: CartView['changes'][number] = {
    name: 'zomer10',
    problem: {
        code: 'coupon_expired',
        values: { code: 'ZOMER10', moment: 'after' },
    },
    subject: 'coupon',
};
const GONE: CartView['changes'][number] = {
    name: 'Kapsalon',
    problem: {
        code: 'dish_gone',
        values: { dish: { id: 'kapsalon', name: 'Kapsalon' } },
    },
    subject: 'dish',
};

function text(
    changes: Partial<CartView>,
    toldCoupons: readonly string[] = [],
): string {
    const { container } = render(
        <CartNotices
            cart={{ ...EXAMPLE_CART, ...changes }}
            toldCoupons={toldCoupons}
        />,
    );
    return container.textContent.replaceAll('\u00A0', ' ');
}

describe('CartNotices', () => {
    it('says nothing without news', () => {
        expect(text({})).toBe('');
    });

    it('names the day and the end of a preorder', () => {
        const shown = text({
            preorder: {
                day: '2027-01-09',
                orderUntil: '2027-01-08T11:00:00.000Z',
            },
        });
        expect(shown).toContain('Voorbestelling voor zaterdag 9 januari');
        expect(shown).toContain('Bestel tot vrijdag 8 januari 12:00');
    });

    it('leads to an order that is not paid', () => {
        const address = '/afrekenen/bestelling-ontvangen/1042/?code=test';
        expect(text({ openOrder: { address, heldUntil: null } })).toContain(
            'Je hebt deze bestelling nog niet betaald.',
        );
        expect(
            screen
                .getByRole('link', { name: 'Verder met betalen' })
                .getAttribute('href'),
        ).toBe('/afrekenen/bestelling-ontvangen/1042/?code=test');
    });

    it('says that the points did not come along', () => {
        const lost: CartView['changes'][number] = {
            name: 'points',
            problem: { code: 'points_too_few', values: { balance: 20 } },
            subject: 'points',
        };
        expect(text({ changes: [lost] })).toBe(
            'Je Mino Punten-saldo is gewijzigd. Controleer je korting.',
        );
    });

    it('says which coupon went away since last time', () => {
        expect(text({ changes: [LOST_COUPON] })).toContain(
            'Kortingscode "ZOMER10" is uit je winkelmandje gehaald',
        );
    });

    it('does not repeat what was told at signing in, and tells the rest', () => {
        const later = { ...LOST_COUPON, name: 'later5' };
        const shown = text({ changes: [LOST_COUPON, later] }, ['zomer10']);
        expect(shown).not.toContain('ZOMER10" is uit');
        expect(shown).toContain('Kortingscode "LATER5" is uit');
    });

    it('leaves a dish that is gone to its own line', () => {
        expect(text({ changes: [GONE] })).toBe('');
    });

    it('leaves a coupon that falls away now to the messages', () => {
        const { container, rerender } = render(
            <CartNotices cart={EXAMPLE_CART} toldCoupons={[]} />,
        );
        rerender(
            <CartNotices
                cart={{ ...EXAMPLE_CART, changes: [LOST_COUPON] }}
                toldCoupons={[]}
            />,
        );
        expect(container.textContent).toBe('');
    });
});
