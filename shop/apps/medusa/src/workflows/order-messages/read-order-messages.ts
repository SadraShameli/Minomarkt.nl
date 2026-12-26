import { MESSAGES } from '@minomarkt/emails';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';

import { readMessagesOfOrder } from '../messages/message-overview.ts';
import { readOrderFacts } from './order-facts.ts';
import { sendableKinds, wayOf } from './sendable.ts';
import type { OrderMessagesView } from './shapes.ts';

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
