import { inventTerm } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { AttentionKind, OrderState } from '@minomarkt/shared/values/order';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import OrderAmounts from '~/admin/widgets/order-amounts';
import OrderCustomer from '~/admin/widgets/order-customer';
import OrderHistory from '~/admin/widgets/order-history';
import OrderNotes from '~/admin/widgets/order-notes';
import OrderPayments from '~/admin/widgets/order-payments';
import OrderStatus from '~/admin/widgets/order-status';

import { showOrder } from './show-order';

vi.mock('react-i18next', () => {
    const t = (key: string, values: Record<string, unknown> = {}) =>
        [key, ...Object.values(values)].join(' ');
    return { useTranslation: () => ({ t }) };
});

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => ({
        isOwner: false,
        isPending: false,
        person: { role: 'staff' },
    }),
}));

const TEXTS = {
    [AttentionKind.CallCustomer]: /Bel de klant/,
    [AttentionKind.Chargeback]: /teruggehaald door de bank/,
    [AttentionKind.LatePayment]: /Te laat betaald/,
    [AttentionKind.MoneyBack]: /kwam terug van de bank/,
    [AttentionKind.OverTheLimit]: /volle afhaaltijd/,
    [AttentionKind.PaidOnlineAfterAll]: /Online betaald/,
    [AttentionKind.PaymentNotBooked]: /past niet vanzelf/,
    [AttentionKind.PointsShort]: /12 punten tekort/,
    [AttentionKind.RefundFailed]: /terugbetalen is mislukt/,
    [AttentionKind.RefundWaiting]: /terugbetalen loopt nog/,
    [AttentionKind.StockShort]: /te weinig voorraad/,
    [AttentionKind.WelcomeTwice]: /order\.welcomeTwice/,
} as const satisfies Readonly<Record<AttentionKind, RegExp>>;

describe('the customer of an order', () => {
    const NOBODY = 'order.noMessages';

    it('who gets no messages must be called, while it is open', async () => {
        showOrder([OrderCustomer], { messagesBy: null });
        expect(await screen.findByText(NOBODY)).toBeTruthy();
    });

    it.each<[string, Partial<OrderForStaff>]>([
        ['gets messages', { messagesBy: 'email' }],
        [
            'has a finished order',
            { endedAt: '2027-01-09T18:00:00.000Z', messagesBy: null },
        ],
    ])('says nothing about it when somebody %s', async (_, changes) => {
        showOrder([OrderCustomer], changes);
        expect(await screen.findByText('order.guest')).toBeTruthy();
        expect(screen.queryByText(NOBODY)).toBeNull();
    });
});

describe('the status of an order', () => {
    it.each(Object.values(AttentionKind))('tells about %s', async (kind) => {
        showOrder([OrderStatus], {
            attention: [{ amountCents: 545, kind, points: 12 }],
        });
        expect(await screen.findByText(TEXTS[kind])).toBeTruthy();
    });

    it('says what to collect at the pickup, and only then', async () => {
        showOrder([OrderStatus], {
            state: OrderState.Ready,
            toCollectCents: 1370,
        });
        expect(
            await screen.findByText(/order\.toCollect .*13,70/),
        ).toBeTruthy();
    });

    it('names no amount when nothing is open', async () => {
        showOrder([OrderStatus], {
            state: OrderState.Ready,
            toCollectCents: 0,
        });
        await screen.findByText(/order\.orderedOn/);
        expect(screen.queryByText(/order\.toCollect/)).toBeNull();
    });

    it('says until when a time is held', async () => {
        showOrder([OrderStatus], {
            heldUntil: '2027-01-09T10:15:00.000Z',
            state: OrderState.WaitingForPayment,
        });
        expect(
            await screen.findByText(/order\.heldUntil .*11:15/),
        ).toBeTruthy();
    });
});

describe('the sections together', () => {
    it('ask the server once', async () => {
        const ask = showOrder([
            OrderStatus,
            OrderAmounts,
            OrderPayments,
            OrderCustomer,
            OrderNotes,
            OrderHistory,
        ]);
        await screen.findByText('Anna Voorbeeld');
        expect(ask).toHaveBeenCalledExactlyOnceWith(
            '/admin/shop/orders/order_invented',
            expect.anything(),
        );
    });

    it('show what the customer avoids, and mark the dish', async () => {
        showOrder([OrderAmounts], {
            allergensToAvoid: [inventTerm('Noten')],
            linesToAvoid: ['line_soup'],
        });
        expect(await screen.findByText('order.avoids Noten')).toBeTruthy();
        expect(screen.getByText('order.hasAvoided')).toBeTruthy();
    });

    it('show the history with person, or the system', async () => {
        showOrder([OrderHistory], {
            history: [
                {
                    at: '2027-01-09T17:42:00.000Z',
                    channel: 'dashboard',
                    from: OrderState.PickedUp,
                    kind: 'state',
                    person: { id: 'staff_noor', name: 'Noor' },
                    reason: 'Verkeerde bestelling',
                    to: OrderState.Ready,
                },
                {
                    at: '2027-01-09T17:40:00.000Z',
                    channel: 'system',
                    code: 'PROEF10',
                    givenBack: false,
                    kind: 'coupon',
                    person: null,
                },
            ],
        });
        expect(await screen.findByText('Verkeerde bestelling')).toBeTruthy();
        expect(screen.getByText('Klaar voor afhalen')).toBeTruthy();
        expect(screen.getByText(/· Noor$/)).toBeTruthy();
        expect(screen.getByText(/· order\.system$/)).toBeTruthy();
    });
});
