import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { OrderCard } from '~/features/account/orders/order-card';
import { ORDER_EXAMPLES } from '~/features/order/order-examples';
import { OrderRow } from '~/features/order/order-state';

vi.mock('~/features/order-again', () => ({
    OrderAgainButton: ({ children }: { children: ReactNode }) => (
        <button type="button">{children}</button>
    ),
}));

const around = { isSignedIn: true, phone: '020 000 1042', pointsAreOn: true };

function show(row: OrderRow): void {
    const example = ORDER_EXAMPLES.find((one) => one.row === row);
    if (example === undefined) {
        throw new Error(`No example of row ${row}`);
    }
    render(
        <ul>
            <OrderCard around={around} order={example.view} />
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

it('orders an ended one again', () => {
    show(OrderRow.PickedUp);
    expect(screen.getByRole('button', { name: /Opnieuw/ })).toBeDefined();
    expect(screen.queryByText('In voorbereiding')).toBeNull();
});

it('pays an order that failed', () => {
    show(OrderRow.PaymentFailed);
    expect(
        screen.getByRole('link', { name: /Nu betalen/ }).getAttribute('href'),
    ).toBe('/afrekenen/order-pay/1042/');
});
