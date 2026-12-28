import type { MailMessage, SmsMessage } from '@minomarkt/emails';
import { cleanPhone } from '@minomarkt/shared/phone';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { textOrNull } from '~/lib/text-or-null';

export type KindWithSms =
    | typeof MessageKind.OrderCancelled
    | typeof MessageKind.OrderConfirmed
    | typeof MessageKind.OrderNote
    | typeof MessageKind.OrderUnpaid;

export const SMS_WITHOUT_ADDRESS = {
    [MessageKind.OrderCancelled]: MessageKind.OrderCancelledSms,
    [MessageKind.OrderConfirmed]: MessageKind.OrderConfirmedSms,
    [MessageKind.OrderNote]: MessageKind.OrderNoteSms,
    [MessageKind.OrderUnpaid]: MessageKind.OrderCancelledSms,
} as const satisfies Readonly<Record<KindWithSms, MessageKind>>;

export interface Contact {
    readonly email?: string | null;
    readonly phone?: string | null;
}

export interface Usable {
    readonly email: string | null;
    readonly phone: string | null;
}

export interface Route<Message extends MailMessage | SmsMessage> {
    readonly message: Message;
    readonly receiver: string | null;
}

export function hasSmsKind(kind: string): kind is KindWithSms {
    return Object.hasOwn(SMS_WITHOUT_ADDRESS, kind);
}

export function usableOf(
    { email, phone }: Contact,
    isBlocked: boolean,
): Usable {
    return {
        email: isBlocked ? null : textOrNull(email?.trim()),
        phone: phone ? cleanPhone(phone) : null,
    };
}

export function chooseChannel(
    message: MailMessage | SmsMessage,
    smsWithoutAddress: SmsMessage | null,
    { email, phone }: Usable,
): Route<MailMessage | SmsMessage> {
    if (message.channel === MessageChannel.Sms) {
        return { message, receiver: phone };
    }
    return email === null && smsWithoutAddress !== null
        ? { message: smsWithoutAddress, receiver: phone }
        : { message, receiver: email };
}

export function keyForKind(key: string, from: string, to: string): string {
    return key
        .split(':')
        .map((part) => (part === from ? to : part))
        .join(':');
}
