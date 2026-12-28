import { Locale } from '@minomarkt/shared/values/locale';
import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { orderWordsIn } from '@minomarkt/web/tests/features/order/order-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { OrderCard } from '~/features/account/orders/order-card';
import { showOrder } from '~/features/account/orders/show-order';
import { OrderRow } from '~/features/order/order-kinds';

vi.mock('~/features/order-again', () => ({
    OrderAgainButton: ({ children }: { children: ReactNode }) => (
        <button type="button">{children}</button>
    ),
}));

const around = {
    ...orderWordsIn(Locale.Dutch),
    isSignedIn: true,
    phone: '020 000 1042',
    pointsAreOn: true,
    ways: { confirmsByMail: true, confirmsBySms: false },
};

function show(row: OrderRow, name?: string): void {
    const example = ORDER_EXAMPLES.find(
        (one) => one.row === row && (name === undefined || one.name === name),
    );
    if (example === undefined) {
        throw new Error(`No example of row ${row}`);
    }
    render(
        <ul>
            <OrderCard
                order={showOrder(
                    translatorIn(Locale.Dutch, 'account'),
                    example.view,
                    around,
                )}
                pickupLabel="Afhalen"
            />
        </ul>,
    );
}

it('follows an order that is being made', () => {
    show(OrderRow.Preparing);
    expect(screen.getByText('In voorbereiding')).toBeDefined();
    expect(
        screen
            .getByRole('link', { name: /Volg bestelling/ })
            .getAttribute('href'),
    ).toBe('/account/bestelgegevens/1042/');
});

it('names what is still open after a change', () => {
    show(OrderRow.ReceivedPaid, 'Verschil na een wijziging');
    expect(screen.getByText(/Nog te betalen: €5,50/)).toBeDefined();
});

it('orders an ended one again', () => {
    show(OrderRow.PickedUp);
    expect(screen.getByRole('button', { name: /Opnieuw/ })).toBeDefined();
    expect(screen.queryByText('In voorbereiding')).toBeNull();
    expect(screen.queryByText(/Nog te betalen/)).toBeNull();
});

it('pays an order that failed', () => {
    show(OrderRow.PaymentFailed);
    expect(
        screen.getByRole('link', { name: /Nu betalen/ }).getAttribute('href'),
    ).toBe('/afrekenen/betalen/1042/');
});
