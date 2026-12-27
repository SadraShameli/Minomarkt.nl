import { ActionKey } from '@minomarkt/shared/shapes/basics';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

const SENDABLE_KINDS = [
    MessageKind.PaymentLink,
    MessageKind.OrderUnpaid,
    MessageKind.OrderConfirmed,
    MessageKind.OrderReady,
    MessageKind.OrderCancelled,
    MessageKind.OrderDetails,
    MessageKind.OrderRefunded,
    MessageKind.OrderPartRefunded,
    MessageKind.Receipt,
    MessageKind.ReceiptRefunded,
    MessageKind.ReceiptPartRefunded,
] as const;

export type SendableKind = (typeof SENDABLE_KINDS)[number];

const key = ActionKey.regex(/^[\w-]+$/);

export const SendOrderMessageBody = z.union([
    z.strictObject({ key, kind: z.enum(SENDABLE_KINDS) }),
    z.strictObject({
        key,
        note: z.string().trim().min(1).max(LONGEST_NOTE),
    }),
]);

export type SendOrderMessageBody = z.infer<typeof SendOrderMessageBody>;

const Way = z.enum([MessageChannel.Email, MessageChannel.Sms]).nullable();

export type Way = z.infer<typeof Way>;

export const OrderMessagesView = z.object({
    choices: z.array(
        z.object({
            kind: z.enum(SENDABLE_KINDS),
            label: z.string(),
            way: Way,
        }),
    ),
    noteOpening: z.string(),
    noteWay: Way,
    sent: z.array(
        z.object({
            at: z.iso.datetime(),
            channel: z.enum(MessageChannel),
            hasAddress: z.boolean(),
            id: z.string(),
            label: z.string(),
            state: z.enum(MessageState),
        }),
    ),
});

export type OrderMessagesView = z.infer<typeof OrderMessagesView>;
