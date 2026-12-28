import type { MedusaContainer } from '@medusajs/framework/types';
import { MESSAGES } from '@minomarkt/emails';
import { noteOpening } from '@minomarkt/emails/messages/sms';
import {
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';

import { languageOfSubject } from '~/workflows/messages/language-of';
import { readMessagesOfOrder } from '~/workflows/messages/message-overview';
import { SubjectType } from '~/workflows/messages/person-message';
import { readShopDetails } from '~/workflows/messages/shop-details';

import { readOrderFacts } from './order-facts';
import { sendableKinds, wayOf } from './sendable';
import type { OrderMessagesView } from './shapes';

export async function readOrderMessages(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderMessagesView> {
    const [facts, sent, language, shop] = await Promise.all([
        readOrderFacts(scope, orderId),
        readMessagesOfOrder(scope, orderId),
        languageOfSubject(scope, { id: orderId, type: SubjectType.Order }),
        readShopDetails(),
    ]);
    const { order, refund, smsEnabled, usable } = facts;
    return {
        choices: sendableKinds(order, refund?.kind ?? null).map((kind) => ({
            kind,
            label: MESSAGES.find(kind).label,
            way: wayOf(kind, usable, smsEnabled),
        })),
        noteOpening: noteOpening(order.number, shop, language),
        noteWay: wayOf(MessageKind.OrderNote, usable, smsEnabled),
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
