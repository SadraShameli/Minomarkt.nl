import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    PayMethod,
    RefundPurpose,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    addMoney,
    type OrderMoneyFacts,
} from '../../../../src/workflows/reports/read/money-facts.ts';
import {
    OtherWay,
    readReportOrders,
    ReportDate,
} from '../../../../src/workflows/reports/read/order-facts.ts';
import {
    type PretendOrder,
    pretendShop,
    saleOf,
    tablesOf,
} from './pretend-shop.ts';

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readSettings: vi.fn(),
}));

const { Change, Chargeback, ChargebackReversed, Refund, RefundFailed } =
    AmountRowKind;
const { Reversed, Sale } = AmountRowKind;

async function factsOf(
    order: Omit<PretendOrder, 'number'>,
): Promise<OrderMoneyFacts> {
    const scope = pretendShop(tablesOf([{ ...order, number: 1 }]));
    const [orders = []] = await Array.fromAsync(
        readReportOrders(scope, {
            date: ReportDate.PickupDay,
            period: null,
            placedBefore: null,
        }),
    );
    const [found] = await addMoney(scope, orders);
    if (found === undefined) {
        throw new Error('The order was not found.');
    }
    return found.facts;
}

describe('the money of an order', () => {
    it('knows both payments of one that was paid in two ways', async () => {
        await expect(
            factsOf({
                state: OrderState.PickedUp,
                rows: [saleOf(1000), { kind: Change, cents: 234 }],
                online: [{ cents: 1000 }],
                cash: [{ cents: 234, at: '2027-01-09T16:00:00.000Z' }],
            }),
        ).resolves.toMatchObject({
            cashCents: 234,
            openCents: 0,
            paidCents: 1234,
            valueCents: 1234,
            way: PayMethod.Ideal,
        });
    });

    it('is open as long as cash was not given', async () => {
        await expect(
            factsOf({ way: WayToPay.Cash, rows: [saleOf(1234)] }),
        ).resolves.toMatchObject({
            cashCents: 0,
            openCents: 1234,
            paidCents: 0,
            way: OtherWay.Cash,
        });
    });

    it('takes a refund by hand off the cash', async () => {
        await expect(
            factsOf({
                way: WayToPay.Cash,
                state: OrderState.PickedUp,
                rows: [saleOf(1234), { kind: Refund, cents: -234 }],
                cash: [{ cents: 1234 }],
                refunds: [{ cents: 234, ofCash: true }],
            }),
        ).resolves.toMatchObject({
            cashCents: 1000,
            isRefunded: false,
            paidCents: 1234,
            refundedCents: 234,
            valueCents: 1234,
        });
    });

    it('takes a refund that failed off again', async () => {
        await expect(
            factsOf({
                rows: [
                    saleOf(1234),
                    { kind: Refund, cents: -1234 },
                    { kind: RefundFailed, cents: 1234 },
                ],
                online: [{ cents: 1234 }],
                refunds: [{ cents: 1234, state: RefundState.Failed }],
            }),
        ).resolves.toMatchObject({
            isRefunded: false,
            openCents: 0,
            refundedCents: 0,
        });
    });

    it('knows an order of which everything went back', async () => {
        await expect(
            factsOf({
                rows: [saleOf(1234), { kind: Refund, cents: -1234 }],
                online: [{ cents: 1234 }],
                refunds: [{ cents: 1234 }],
            }),
        ).resolves.toMatchObject({ isRefunded: true, refundedCents: 1234 });
    });

    it('keeps what the bank took back apart', async () => {
        const chargeback = { kind: Chargeback, cents: -1234 };
        await expect(
            factsOf({
                rows: [saleOf(1234), chargeback],
                online: [{ cents: 1234 }],
            }),
        ).resolves.toMatchObject({
            chargedBackCents: 1234,
            isRefunded: false,
            refundedCents: 0,
        });
        await expect(
            factsOf({
                rows: [
                    saleOf(1234),
                    chargeback,
                    { kind: ChargebackReversed, cents: 1234 },
                ],
                online: [{ cents: 1234 }],
            }),
        ).resolves.toMatchObject({ chargedBackCents: 0 });
    });

    it('does not count money that was sent back by itself', async () => {
        await expect(
            factsOf({
                rows: [saleOf(1234)],
                online: [
                    { cents: 1234 },
                    { cents: 1234, outcome: PaymentOutcome.PaidBack },
                ],
            }),
        ).resolves.toMatchObject({ openCents: 0, paidCents: 1234 });
    });

    it('is lower once after a change that made it cheaper', async () => {
        await expect(
            factsOf({
                rows: [saleOf(1234), { kind: Change, cents: -234 }],
                online: [{ cents: 1234 }],
                refunds: [
                    { cents: 234, purpose: RefundPurpose.Difference },
                ],
            }),
        ).resolves.toMatchObject({
            openCents: 0,
            refundedCents: 0,
            valueCents: 1000,
        });
    });
});

describe('an order counts once', () => {
    it('after a move to another tax day', async () => {
        await expect(
            factsOf({
                rows: [
                    saleOf(1234),
                    { kind: Reversed, cents: -1234, source: 'move' },
                    { kind: Sale, cents: 1234, source: 'move' },
                ],
                online: [{ cents: 1234 }],
            }),
        ).resolves.toMatchObject({ openCents: 0, valueCents: 1234 });
    });

    it('after a move that followed on a refund', async () => {
        await expect(
            factsOf({
                rows: [
                    saleOf(1234),
                    { kind: Refund, cents: -234 },
                    { kind: Reversed, cents: -1000, source: 'move' },
                    { kind: Sale, cents: 1000, source: 'move' },
                ],
                online: [{ cents: 1234 }],
                refunds: [{ cents: 234 }],
            }),
        ).resolves.toMatchObject({ refundedCents: 234, valueCents: 1234 });
    });

    it('when it is picked up after "not picked up"', async () => {
        await expect(
            factsOf({
                way: WayToPay.Cash,
                state: OrderState.PickedUp,
                rows: [
                    saleOf(1234),
                    { kind: Reversed, cents: -1234 },
                    saleOf(1234),
                ],
                cash: [{ cents: 1234 }],
            }),
        ).resolves.toMatchObject({
            cashCents: 1234,
            openCents: 0,
            valueCents: 1234,
        });
    });

    it('when its pickup was put back', async () => {
        await expect(
            factsOf({
                way: WayToPay.Cash,
                state: OrderState.Ready,
                rows: [saleOf(1234)],
                cash: [{ cents: 1234, takenBack: true }],
            }),
        ).resolves.toMatchObject({
            cashCents: 0,
            openCents: 1234,
            paidCents: 0,
            valueCents: 1234,
        });
    });

    it('with its value and nothing open when it was left behind', async () => {
        await expect(
            factsOf({
                way: WayToPay.Cash,
                state: OrderState.NotPickedUp,
                rows: [saleOf(1234), { kind: Reversed, cents: -1234 }],
            }),
        ).resolves.toMatchObject({ openCents: 0, valueCents: 1234 });
    });

    it('without rows that a workflow took back', async () => {
        await expect(
            factsOf({
                rows: [
                    { ...saleOf(1234), source: 'first' },
                    { ...saleOf(-1234), source: 'first:undone' },
                    { ...saleOf(1234), source: 'first:1' },
                ],
            }),
        ).resolves.toMatchObject({ valueCents: 1234 });
    });
});
