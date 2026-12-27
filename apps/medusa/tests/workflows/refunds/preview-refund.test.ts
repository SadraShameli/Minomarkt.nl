import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it, vi } from 'vitest';

import { messagesOfRefund } from '~/workflows/refunds/preview-refund';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));

const ALL_ON = {
    [MessageKind.OrderCancelled]: true,
    [MessageKind.OrderCancelledSms]: true,
    [MessageKind.OrderPartRefunded]: true,
    [MessageKind.OrderRefunded]: true,
};
const CANCEL = { cancelsOrder: true, hasOrderPart: true, isEverything: true };
const PART = { cancelsOrder: false, hasOrderPart: true, isEverything: false };

describe('the messages of a refund', () => {
    it('are the mails of the cancel and the money', () => {
        expect(messagesOfRefund('email', ALL_ON, CANCEL)).toEqual([
            MessageKind.OrderCancelled,
            MessageKind.OrderRefunded,
        ]);
        expect(messagesOfRefund('email', ALL_ON, PART)).toEqual([
            MessageKind.OrderPartRefunded,
        ]);
    });

    it('name the short mail when only that one is on', () => {
        const kinds = { [MessageKind.OrderCancelledShort]: true };
        expect(messagesOfRefund('email', kinds, CANCEL)).toEqual([
            MessageKind.OrderCancelledShort,
        ]);
    });

    it('are one SMS for a cancel, and none for a part', () => {
        expect(messagesOfRefund('sms', ALL_ON, CANCEL)).toEqual([
            MessageKind.OrderCancelledSms,
        ]);
        expect(messagesOfRefund('sms', ALL_ON, PART)).toEqual([]);
    });

    it('are none for a customer who cannot be reached', () => {
        expect(messagesOfRefund(null, ALL_ON, CANCEL)).toEqual([]);
    });
});
