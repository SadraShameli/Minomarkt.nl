import type { MedusaContainer } from '@medusajs/framework/types';
import { MESSAGES } from '@minomarkt/emails';
import {
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';

import { readMessagesOfOrder } from '~/workflows/messages/message-overview';

import { readOrderFacts } from './order-facts';
import { sendableKinds, wayOf } from './sendable';
import type { OrderMessagesView } from './shapes';

export async function readOrderMessages(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderMessagesView> {
    const [{ order, refund, smsEnabled, usable }, sent] = await Promise.all([
        readOrderFacts(scope, orderId),
        readMessagesOfOrder(scope, orderId),
    ]);
    return {
        choices: sendableKinds(order, refund?.kind ?? null).map((kind) => ({
            kind,
            label: MESSAGES.find(kind).label,
            way: wayOf(kind, usable, smsEnabled),
        })),
        noteWay: wayOf(MessageKind.OrderNote, usable, smsEnabled),
        number: order.number,
        sent: sent.map((message) => ({
            at: (message.sentAt ?? message.queuedAt).toISOString(),
            channel: message.channel,
            hasAddress: message.result !== MessageResult.NoAddress,
            id: message.id,
            label: message.label,
            state: message.state,
        })),
    };
}
