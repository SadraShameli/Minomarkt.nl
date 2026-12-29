import type { OrderingForSite } from '@minomarkt/shared/shapes/site-settings';
import { Locale } from '@minomarkt/shared/values/locale';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PaymentAnswer, SentPayment } from '~/features/order/actions';
import { OrderRow } from '~/features/order/order-kinds';
import { payScreen } from '~/features/order/pay-screen';

import { EXAMPLE_PAGES, EXAMPLE_SETTINGS } from './example-settings';
import { ORDER_EXAMPLES } from './order-examples';
import { orderWordsIn } from './order-words-in';

const ORDER = { key: 'invented-key-1', number: '1001' };
const PRIVATE_PAGE =
    '/afrekenen/bestelling-ontvangen/1001/?code=invented-key-1';

const { submitPayment } = vi.hoisted(() => ({
    submitPayment: vi.fn<(sent: SentPayment) => Promise<PaymentAnswer>>(),
}));

vi.mock('~/features/order/actions', () => ({
    cancelWithoutScripts: vi.fn(),
    changeWithoutScripts: vi.fn(),
    submitCancel: vi.fn(),
    submitChange: vi.fn(),
    submitPayment,
}));
vi.mock('~/features/order-again', () => ({ OrderAgainButton: () => null }));
vi.mock('~/server/shop', () => ({ readSettings: vi.fn() }));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/checkout/checkout-parts', () => ({
    CheckoutSection: ({
        children,
        title,
    }: PropsWithChildren<{ title: string }>) => (
        <section aria-label={title}>{children}</section>
    ),
}));
vi.mock('~/features/order/pay/card-settings', () => ({
    cardSettingsOf: () => null,
}));

const ORDERING: Pick<OrderingForSite, 'payMethods' | 'waysToPay'> = {
    payMethods: [PayMethod.Ideal, PayMethod.Bancontact],
    waysToPay: [WayToPay.Online, WayToPay.Cash],
};

function screenOf(row: OrderRow) {
    const example = ORDER_EXAMPLES.find((one) => one.row === row);
    if (example === undefined) {
        throw new Error(`No example of row ${row}`);
    }
    return payScreen({
        order: ORDER,
        pages: EXAMPLE_PAGES,
        settings: {
            ...EXAMPLE_SETTINGS,
            ordering: { ...EXAMPLE_SETTINGS.ordering, ...ORDERING },
        },
        view: example.view,
        words: orderWordsIn(Locale.Dutch),
    });
}

function show(row: OrderRow): void {
    render(screenOf(row), { wrapper: WithQuery });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('the pay page', () => {
    it('gives the ways to pay, the order and the last button', () => {
        show(OrderRow.PaymentFailed);
        expect(
            screen.getByRole('heading', { name: 'Betaling afronden' }),
        ).toBeDefined();
        expect(
            screen.getByRole('heading', { name: 'Jouw bestelling' }),
        ).toBeDefined();
        expect(
            screen.getByRole('button', { name: 'Nu betalen' }),
        ).toBeDefined();
        fireEvent.click(
            screen.getByRole('radio', { name: 'Contant bij afhalen' }),
        );
        expect(
            screen.getByRole('button', { name: 'Bestelling bevestigen' }),
        ).toBeDefined();
    });

    it('puts the order before the ways to pay, and nothing after the button', () => {
        const { container } = render(screenOf(OrderRow.PaymentFailed), {
            wrapper: WithQuery,
        });
        const summary = screen.getByRole('complementary', {
            name: 'Jouw bestelling',
        });
        const form = screen.getByRole('form', { name: 'Betaling afronden' });
        expect(
            summary.compareDocumentPosition(form) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).not.toBe(0);
        expect([...container.querySelectorAll('button')].at(-1)).toBe(
            screen.getByRole('button', { name: 'Nu betalen' }),
        );
        expect(form.textContent).toMatch(/Nu betalen$/);
    });

    it.each([
        OrderRow.ExpiredTimeOver,
        OrderRow.ExpiredTimeGone,
        OrderRow.ExpiredPartsGone,
        OrderRow.ExpiredBankChecks,
    ])('is closed in row %i, with the reason and a way on', (row) => {
        show(row);
        expect(screen.queryByRole('radio')).toBeNull();
        expect(screen.getByRole('status').textContent).not.toBe('');
        expect(screen.getByRole('link', { name: 'Contact' })).toBeDefined();
        expect(
            screen.getByRole('button', { name: 'Opnieuw bestellen' }),
        ).toBeDefined();
    });

    it('is not there when nothing is to be paid', () => {
        expect(screenOf(OrderRow.PickedUp)).toBeNull();
        expect(screenOf(OrderRow.CancelledUnpaid)).toBeNull();
    });

    it('goes on after the answer, and sends once', async () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockImplementation(() => undefined);
        submitPayment.mockResolvedValue({ next: PRIVATE_PAGE });
        show(OrderRow.PaymentFailed);
        const form = screen.getByRole('form', { name: 'Betaling afronden' });
        fireEvent.submit(form);
        fireEvent.submit(form);
        await waitFor(() => {
            expect(assign).toHaveBeenCalledExactlyOnceWith(PRIVATE_PAGE);
        });
        expect(submitPayment).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ order: ORDER }),
        );
    });

    it('uses the same key again when no answer came', async () => {
        submitPayment.mockRejectedValue(new Error('no network'));
        vi.useFakeTimers();
        show(OrderRow.PaymentFailed);
        const form = screen.getByRole('form', { name: 'Betaling afronden' });
        for (const press of [1, 2]) {
            fireEvent.submit(form);
            await act(async () => {
                await vi.runAllTimersAsync();
            });
            expect(submitPayment).toHaveBeenCalledTimes(2 * press);
        }
        vi.useRealTimers();
        const keys = submitPayment.mock.calls.map(([sent]) => sent.key);
        expect(new Set(keys).size).toBe(1);
    });
});
