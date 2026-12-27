import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { refundOfMail } from '~/workflows/documents/receipt-mail';
import {
    refundMessage,
    type SavedRefund,
} from '~/workflows/order-messages/refund-message';

const { readOrderMoney, readRefundsOfSale } = vi.hoisted(() => ({
    readOrderMoney: vi.fn(),
    readRefundsOfSale: vi.fn(),
}));

vi.mock('~/workflows/place/read-order-money', () => ({
    readOrderMoney,
}));
vi.mock('~/workflows/order-messages/queue-refund-message', () => ({
    readRefundsOfSale,
}));

const MONEY = { chargedBackCents: 0, paidCents: 1000 };

function refund(changes: Partial<SavedRefund> = {}): SavedRefund {
    return {
        amount_cents: 1000,
        id: 'refrec_1',
        purpose: RefundPurpose.Order,
        requested_at: new Date('2027-01-09T12:00:00.000Z'),
        state: RefundState.Done,
        ...changes,
    };
}

function refundFor(refunds: readonly SavedRefund[], refundId: string | null) {
    readOrderMoney.mockResolvedValue(MONEY);
    readRefundsOfSale.mockResolvedValue(refunds);
    return refundOfMail({} as MedusaContainer, {
        orderId: 'order_1',
        refundId,
    });
}

describe('the mail with a receipt', () => {
    it('is a normal receipt without a refund', async () => {
        expect(await refundFor([], null)).toEqual({
            changed: false,
            kind: MessageKind.Receipt,
            refundedEarlierCents: 0,
        });
    });

    it.each([
        ['done', refund(), MessageKind.ReceiptRefunded],
        [
            'at Mollie',
            refund({ state: RefundState.AtMollie }),
            MessageKind.ReceiptRefunded,
        ],
        [
            'a part',
            refund({ amount_cents: 400 }),
            MessageKind.ReceiptPartRefunded,
        ],
    ])(
        'calls a refund the same as its own mail: %s (S10)',
        async (_, saved, kind) => {
            expect((await refundFor([saved], saved.id)).kind).toBe(kind);
            expect(
                refundMessage([saved], saved.id, MONEY)?.kind ===
                    MessageKind.OrderRefunded,
            ).toBe(kind === MessageKind.ReceiptRefunded);
        },
    );

    it('says that the receipt is of a difference', async () => {
        const difference = refund({
            amount_cents: 600,
            id: 'refrec_2',
            purpose: RefundPurpose.Difference,
            requested_at: new Date('2027-01-09T13:00:00.000Z'),
        });
        expect(
            await refundFor(
                [refund({ amount_cents: 400 }), difference],
                difference.id,
            ),
        ).toEqual({
            changed: true,
            kind: MessageKind.ReceiptPartRefunded,
            refundedEarlierCents: 400,
        });
    });
});
