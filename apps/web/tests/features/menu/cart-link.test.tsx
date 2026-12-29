import type { Locale } from '@minomarkt/shared/values/locale';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OrderBar } from '~/components/frame/order-bar';
import { CartLink, CartLinkAbove } from '~/features/menu/cart-link';
import { CartLinkBar } from '~/features/menu/cart-link-bar';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';

const DELIVERY = 'https://delivery.example.test/';

vi.mock('~/lib/i18n/navigation', async () => ({
    Link: (await import('@minomarkt/web/tests/pretend-link')).PretendLink,
    usePathname: () => '/contact/',
}));
vi.mock('~/components/frame/use-bar-room', () => ({ useBarRoom }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({ mayOrder: mayOrder() }),
}));
vi.mock('~/components/frame/chosen-pages', () => ({
    useChosenPages: () => ({ menu: '/menu/', order: '/producten/' }),
}));

const { mayOrder, useBarRoom } = vi.hoisted(() => ({
    mayOrder: vi.fn(() => true),
    useBarRoom: vi.fn(() => true),
}));

function cartWith(
    count: number,
    cents: number | null = null,
    isWaiting = false,
): OrderActions {
    return {
        addDish: vi.fn(),
        addDishWithoutScripts: vi.fn(),
        addPackage: vi.fn(),
        amountOf: () => 0,
        changeDish: vi.fn(),
        changePackage: vi.fn(),
        countOf: () => count,
        isBusy: () => false,
        piecesPerDish: () => new Map(),
        setAmount: vi.fn(),
        totalOf: () => ({ cents, isWaiting }),
    };
}

function show(
    children: React.ReactNode,
    actions: OrderActions,
    locale: Locale = 'nl',
) {
    return render(
        withMessages(
            locale,
            <OrderActionsContext value={stillActions(actions)}>
                {children}
            </OrderActionsContext>,
        ),
    );
}

function bar(isOrderingOn = true) {
    return <OrderBar deliveryUrl={DELIVERY} isOrderingOn={isOrderingOn} />;
}

function linkTexts(): (null | string)[] {
    return screen.getAllByRole('link').map(({ textContent }) => textContent);
}

describe('the link to the cart', () => {
    it('has the number of pieces and the total', () => {
        show(<CartLink />, cartWith(3, 3200));
        const link = screen.getByRole('link');
        expect(link.getAttribute('href')).toBe('/winkelmandje/');
        expect(link.textContent).toContain('Winkelmandje bekijken');
        expect(link.textContent).toContain('3 producten');
        expect(link.textContent).toContain('€32,00');
    });

    it('names no total before the cart was read', () => {
        show(<CartLink />, cartWith(3));
        expect(screen.getByRole('link').textContent).not.toContain('€');
    });

    it('stands above a bar only with something in the cart', () => {
        const { container } = show(<CartLinkAbove />, cartWith(0));
        expect(container.textContent).toBe('');
        show(<CartLinkAbove />, cartWith(1, 1250));
        expect(screen.getByRole('link').textContent).toContain('€12,50');
    });

    it('stands nowhere for a visitor who may not order', () => {
        mayOrder.mockReturnValue(false);
        const above = show(<CartLinkAbove />, cartWith(1, 1250));
        const bar = show(<CartLinkBar />, cartWith(1, 1250));
        expect(above.container.textContent).toBe('');
        expect(bar.container.textContent).toBe('');
        mayOrder.mockReturnValue(true);
    });
});

describe('the order bar', () => {
    it('leads to the dishes while the cart is empty', () => {
        show(bar(), cartWith(0));
        expect(linkTexts()[0]).toBe('Bestel online');
        expect(screen.getAllByRole('link')).toHaveLength(2);
        expect(useBarRoom).toHaveBeenLastCalledWith(expect.anything(), false);
    });

    it('holds only the cart when it is filled, and stays', () => {
        show(bar(), cartWith(2, 2500));
        expect(linkTexts()).toHaveLength(1);
        expect(linkTexts()[0]).toContain('Winkelmandje bekijken');
        expect(useBarRoom).toHaveBeenLastCalledWith(expect.anything(), true);
    });

    it('does not lead to a cart while ordering is off', () => {
        show(bar(false), cartWith(2, 2500));
        expect(linkTexts()).toEqual(['Thuisbezorgd']);
    });
});
