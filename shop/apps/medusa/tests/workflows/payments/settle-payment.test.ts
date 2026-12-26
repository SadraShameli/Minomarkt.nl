import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { AmountRowKind } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    ledger,
    PATH_ORDER,
} from '../../../../../packages/money/tests/orders.ts';
import { PaymentDecision } from '../../../src/workflows/payments/decide-payment.ts';
import { alertsOfSettle } from '../../../src/workflows/payments/settle-payment.ts';
import { rowsToSellAgain } from '../../../src/workflows/place/sell-again.ts';

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

const INPUT = { orderId: 'order_invented', paymentId: 'molpay_1' };
const PLAN = {
    amountCents: 2000,
    currency: 'EUR',
    decision: PaymentDecision.Book,
    expectedCents: 2500,
    hadCash: false,
    isBooked: true,
    number: '1001',
};

describe('alertsOfSettle', () => {
    it('shows an amount that is wrong, once per attempt (45)', () => {
        const [alert, ...others] = alertsOfSettle(INPUT, {
            ...PLAN,
            decision: PaymentDecision.Show,
            isBooked: false,
        });
        expect(others).toEqual([]);
        expect(alert).toMatchObject({
            kind: AlertKind.PaymentCheck,
            subject: { id: 'order_invented', event: 'molpay_1' },
            values: {
                expectedCents: 2500,
                received: { amountCents: 2000, currency: 'EUR' },
            },
        });
    });

    it('tells staff not to collect cash any more (10)', () => {
        expect(
            alertsOfSettle(INPUT, { ...PLAN, hadCash: true })[0]?.kind,
        ).toBe(AlertKind.PaidOnlineAfterAll);
        expect(alertsOfSettle(INPUT, PLAN)).toEqual([]);
        expect(
            alertsOfSettle(INPUT, { ...PLAN, hadCash: true, isBooked: false }),
        ).toEqual([]);
    });
});

describe('rowsToSellAgain', () => {
    const sale = ledger(AmountRowKind.Sale, 'order', PATH_ORDER.rates);
    const reversed = ledger(
        AmountRowKind.Reversed,
        'state_1',
        PATH_ORDER.rates.map((row) => ({
            ...row,
            grossCents: -row.grossCents,
            netCents: -row.netCents,
            baseCents: -row.baseCents,
            vatCents: -row.vatCents,
        })),
    );

    it('gives exactly what was reversed (34)', () => {
        expect(rowsToSellAgain([...sale, ...reversed])).toMatchObject([
            { netCents: 2500, vatCents: 206 },
        ]);
    });

    it('gives nothing when it was sold again already', () => {
        const again = ledger(AmountRowKind.Sale, 'molpay_1', PATH_ORDER.rates);
        expect(rowsToSellAgain(sale)).toEqual([]);
        expect(rowsToSellAgain([...sale, ...reversed, ...again])).toEqual([]);
    });
});
