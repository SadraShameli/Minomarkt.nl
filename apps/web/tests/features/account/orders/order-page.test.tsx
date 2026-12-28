import { Locale } from '@minomarkt/shared/values/locale';
import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { orderWordsIn } from '@minomarkt/web/tests/features/order/order-words-in';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OrderNotFound, OrderPage } from '~/features/account/orders/order-page';
import { type OrderButton, orderState } from '~/features/order/order-state';

vi.mock('~/features/order/order-buttons', () => ({
    OrderButtons: ({ buttons }: { buttons: readonly OrderButton[] }) =>
        buttons.map(({ label }) => (
            <button key={label} type="button">
                {label}
            </button>
        )),
}));
vi.mock('~/features/receipt', () => ({ ReceiptLinks: () => 'Bon' }));
vi.mock('~/features/account/server/actions', () => ({ endSession: vi.fn() }));

const around = {
    ...orderWordsIn(Locale.Dutch),
    isSignedIn: true,
    phone: '020 000 1042',
    pointsAreOn: true,
    ways: { confirmsByMail: true, confirmsBySms: false },
};

describe.each(ORDER_EXAMPLES)('$name', ({ view }) => {
    it('shows the title, text and buttons of the private page', () => {
        const { buttons, text, title } = orderState(view, around);
        render(<OrderPage around={around} order={view} showsPoints />);
        expect(
            screen.getByRole('heading', { level: 1, name: title }),
        ).toBeDefined();
        expect(screen.getAllByText(text).length).toBeGreaterThan(0);
        for (const { label } of buttons) {
            expect(
                screen.getAllByRole('button', { name: label }).length,
            ).toBeGreaterThan(0);
        }
    });
});

it('says the same for every order that is not yours', () => {
    render(<OrderNotFound showsPoints />);
    expect(
        screen.getByRole('heading', {
            level: 1,
            name: 'Bestelling niet gevonden',
        }),
    ).toBeDefined();
});
