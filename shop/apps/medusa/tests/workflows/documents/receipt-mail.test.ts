import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { kindOf } from '../../../src/workflows/documents/receipt-mail.ts';
import {
    refundMessage,
    type SavedRefund,
} from '../../../src/workflows/order-messages/refund-message.ts';

const { readOrderMoney, readRefundsOfSale } = vi.hoisted(() => ({
    readOrderMoney: vi.fn(),
    readRefundsOfSale: vi.fn(),
}));

vi.mock('../../../src/workflows/place/read-order-money.ts', () => ({
    readOrderMoney,
}));
vi.mock(
    '../../../src/workflows/order-messages/queue-refund-message.ts',
    () => ({ readRefundsOfSale }),
);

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

function kindFor(refunds: readonly SavedRefund[], refundId: string | null) {
    readOrderMoney.mockResolvedValue(MONEY);
    readRefundsOfSale.mockResolvedValue(refunds);
    return kindOf({} as MedusaContainer, {
        orderId: 'order_1',
        refundId,
    });
}

describe('the mail with a receipt', () => {
    it('is a normal receipt without a refund', async () => {
        expect(await kindFor([], null)).toBe(MessageKind.Receipt);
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
    ])('calls a refund the same as its own mail: %s (S10)', async (
        _,
        saved,
        kind,
    ) => {
        expect(await kindFor([saved], saved.id)).toBe(kind);
        expect(
            refundMessage([saved], saved.id, MONEY)?.kind ===
                MessageKind.OrderRefunded,
        ).toBe(kind === MessageKind.ReceiptRefunded);
    });
});
