import {
    AmountRowKind,
    CancelCause,
    OrderState,
} from '@minomarkt/shared/values/order';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import { describe, expect, it, vi } from 'vitest';

import {
    ledger,
    PATH_ORDER,
} from '../../../../../packages/money/tests/orders.ts';
import {
    NEVER_RECEIVED,
    orderCancelledAlert,
} from '../../../src/workflows/orders/alerts.ts';
import { unpaidKey } from '../../../src/workflows/orders/order-messages.ts';
import { mayCancel } from '../../../src/workflows/refunds/cancel-order.ts';
import {
    cancellationOf,
    CancelMessage,
    messageOfCancel,
    rowsToReverse,
} from '../../../src/workflows/refunds/finish-cancel.ts';

vi.mock('../../../src/workflows/orders/whole-order.ts', () => ({
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/queue-message.ts', () => ({
    MESSAGE_OFF: 'off',
    queueMessage: vi.fn(() => ({ config: vi.fn() })),
}));
vi.mock('../../../src/workflows/payments/close-attempt.ts', () => ({
    closeAttempt: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/read/read-order.ts', () => ({
    readOrder: vi.fn(),
}));

const STAFF = {
    kind: ActorKind.Staff,
    staffId: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff,
} as const;
const RECEIVED_AT = new Date('2027-01-09T12:00:00Z');

describe('mayCancel', () => {
    it.each([
        [OrderState.WaitingForPayment, true],
        [OrderState.PaymentExpired, true],
        [OrderState.Received, false],
        [OrderState.Preparing, false],
        [OrderState.Ready, false],
        [OrderState.NotPickedUp, false],
    ])('lets a customer cancel in %s: %s', (state, allowed) => {
        const customer = {
            kind: ActorKind.Customer,
            customerId: 'cus_invented',
        } as const;
        expect(mayCancel({ actor: customer }, state)).toBe(allowed);
        expect(mayCancel({ actor: { kind: ActorKind.Guest } }, state)).toBe(
            allowed,
        );
        expect(mayCancel({ actor: STAFF }, state)).toBe(true);
        expect(mayCancel({ actor: { kind: ActorKind.System } }, state)).toBe(
            true,
        );
    });
});

describe('messageOfCancel', () => {
    it('tells about the cancel of a received order', () => {
        expect(
            messageOfCancel(
                CancelCause.Staff,
                { received_at: RECEIVED_AT },
                { paidCents: 0 },
            ),
        ).toBe(CancelMessage.Cancelled);
    });

    it.each([CancelCause.Customer, CancelCause.Unpaid])(
        'says "not paid" for an order that was never received (%s)',
        (cause) => {
            expect(
                messageOfCancel(
                    cause,
                    { received_at: null },
                    { paidCents: 0 },
                ),
            ).toBe(CancelMessage.Unpaid);
        },
    );

    it('never says "not paid" when a payment came in meanwhile (28)', () => {
        expect(
            messageOfCancel(
                CancelCause.Customer,
                { received_at: null },
                { paidCents: 2500 },
            ),
        ).toBe(CancelMessage.Cancelled);
    });

    it('stays silent for an order that the customer changes (44)', () => {
        expect(
            messageOfCancel(
                CancelCause.Changed,
                { received_at: null },
                { paidCents: 0 },
            ),
        ).toBe(CancelMessage.None);
    });

    it('uses one key per attempt, so a second mail is never sent', () => {
        expect(unpaidKey('order_1', 'molpay_1')).toBe(
            'order:order_1:order_unpaid:molpay_1',
        );
        expect(unpaidKey('order_1', null)).toBe(
            'order:order_1:order_unpaid:none',
        );
    });
});

describe('the alert of a cancelled order', () => {
    const shop = {} as Parameters<typeof orderCancelledAlert>[0]['shop'];
    const eventOf = (cancellation: string) =>
        orderCancelledAlert({ orderId: 'order_1', shop }, cancellation).subject
            .event;

    it('is new when a paid order is cancelled after its hold had ended', () => {
        const cancelled = cancellationOf({
            message: CancelMessage.Cancelled,
            requestId: 'ordstate_1',
        });
        expect(eventOf(cancelled)).toBe('ordstate_1');
        expect(eventOf(cancelled)).not.toBe(eventOf(NEVER_RECEIVED));
    });

    it('is the one of the ended hold when nobody paid', () => {
        const cancelled = cancellationOf({
            message: CancelMessage.Unpaid,
            requestId: 'ordstate_1',
        });
        expect(eventOf(cancelled)).toBe(eventOf(NEVER_RECEIVED));
    });
});

describe('rowsToReverse', () => {
    const sale = ledger(AmountRowKind.Sale, 'order_1', PATH_ORDER.rates);

    it('takes the whole sale of a cash order back (31)', () => {
        expect(rowsToReverse(sale, 2500)).toMatchObject([
            { netCents: -2500, vatCents: -206 },
        ]);
    });

    it('writes nothing without a sale, or after a full refund', () => {
        expect(rowsToReverse([], 2500)).toEqual([]);
        const refund = ledger(
            AmountRowKind.Refund,
            'refrec_1',
            rowsToReverse(sale, 2500),
        );
        expect(rowsToReverse([...sale, ...refund], 0)).toEqual([]);
    });

    it('clears a cent of VAT that a partial chargeback left', () => {
        const [row] = PATH_ORDER.rates;
        if (!row) {
            throw new Error('The invented order has no amounts.');
        }
        const back = ledger(AmountRowKind.Chargeback, 'chargeb_1', [
            {
                part: row.part,
                vatRate: row.vatRate,
                grossCents: -2500,
                packageCents: 0,
                couponCents: 0,
                pointsCents: 0,
                netCents: -2500,
                baseCents: -2293,
                vatCents: -207,
            },
        ]);
        expect(rowsToReverse([...sale, ...back], 0)).toMatchObject([
            { netCents: 0, vatCents: 1 },
        ]);
    });
});
