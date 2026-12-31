import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    type AlertKind,
    type ChatTopic,
    MessageChannel,
    type MessageKind,
    type ReportKind,
} from '@minomarkt/shared/values/message-kinds';
import type { OrderState } from '@minomarkt/shared/values/order';
import type { ReactElement } from 'react';
import * as z from 'zod';

import type { ShopOrder } from './lib/values.ts';

export const MessageGroup = {
    Orders: 'Bestellingen',
    Account: 'Account',
    Sms: 'Sms',
    Shop: 'Meldingen aan de winkel',
} as const;

export type MessageGroup = (typeof MessageGroup)[keyof typeof MessageGroup];

export const ChatAudience = {
    Everyone: 'everyone',
    Owners: 'owners',
    Groups: 'groups',
} as const;

export type ChatAudience = (typeof ChatAudience)[keyof typeof ChatAudience];

export const ChatButtonStyle = {
    Primary: 'primary',
    Success: 'success',
} as const;

export type ChatButtonStyle =
    (typeof ChatButtonStyle)[keyof typeof ChatButtonStyle];

export type ChatButton = { text: string; style?: ChatButtonStyle } & (
    { data: string } | { url: string }
);

export type ChatButtons = readonly (readonly ChatButton[])[];

export type ChatKind = AlertKind | ReportKind | typeof MessageKind.StaffLog;

export type MailOrSmsKind = Exclude<MessageKind, typeof MessageKind.StaffLog>;

export const ShopDetails = z.object({
    name: z.string().min(1),
    logoUrl: z.url().nullable(),
    phone: z.string(),
    email: z.string(),
    kvk: z.string(),
    address: z.object({
        street: z.string(),
        postcode: z.string(),
        city: z.string(),
    }),
    siteUrl: z.url(),
    dashboardUrl: z.url(),
});

export type ShopDetails = z.infer<typeof ShopDetails>;

export interface PresentState {
    now: Date;
    order: { state: OrderState; pickupStartsAt: Date | null } | null;
}

type Write<Values, Result> = (
    values: Values,
    shop: ShopDetails,
    locale: Locale,
    staffOrder?: ShopOrder,
) => Result;

type WriteIn<Written> = (
    values: unknown,
    shop: ShopDetails,
    locale?: Locale,
    staffOrder?: ShopOrder,
) => Written;

interface About<Kind> {
    kind: Kind;
    label: string;
}

interface Checked<Schema extends z.ZodType> {
    values: Schema;
    isStillUseful: (values: z.output<Schema>, present: PresentState) => boolean;
}

interface MailInput<Schema extends z.ZodType>
    extends About<MailOrSmsKind>, Checked<Schema> {
    channel: typeof MessageChannel.Email;
    group: MessageGroup;
    subject: Write<z.output<Schema>, string>;
    body: Write<z.output<Schema>, ReactElement>;
    headers?: Write<z.output<Schema>, Record<string, string>>;
}

export interface FramedMail<Schema extends z.ZodType, Content>
    extends About<MailOrSmsKind>, Checked<Schema> {
    content: Write<z.output<Schema>, Content>;
}

export interface TitledMail<
    Schema extends z.ZodType,
    Content,
> extends FramedMail<Schema, Content> {
    subject: Write<z.output<Schema>, string>;
}

interface SmsInput<Schema extends z.ZodType>
    extends About<MailOrSmsKind>, Checked<Schema> {
    channel: typeof MessageChannel.Sms;
    group: MessageGroup;
    text: Write<z.output<Schema>, string>;
}

interface ChatInput<Schema extends z.ZodType>
    extends About<ChatKind>, Checked<Schema> {
    topic: ChatTopic;
    audience: ChatAudience;
    isSilent: boolean;
    isProtected: boolean;
    text: Write<z.output<Schema>, string>;
    buttons: Write<z.output<Schema>, ChatButtons>;
}

export interface WrittenMail {
    subject: string;
    body: ReactElement;
    headers: Record<string, string>;
}

export interface WrittenChatMessage {
    text: string;
    buttons: ChatButtons;
}

interface Defined<Kind, Written> extends About<Kind> {
    values: z.ZodType;
    write: WriteIn<Written>;
    isStillUseful: (values: unknown, present: PresentState) => boolean;
}

export interface MailMessage extends Defined<MailOrSmsKind, WrittenMail> {
    channel: typeof MessageChannel.Email;
    group: MessageGroup;
}

export interface SmsMessage extends Defined<MailOrSmsKind, string> {
    channel: typeof MessageChannel.Sms;
    group: MessageGroup;
}

export interface ChatMessage extends Defined<ChatKind, WrittenChatMessage> {
    channel: typeof MessageChannel.Telegram;
    topic: ChatTopic;
    audience: ChatAudience;
    isSilent: boolean;
    isProtected: boolean;
}

function checked<Schema extends z.ZodType>(input: Checked<Schema>) {
    return {
        values: input.values,
        isStillUseful: (values: unknown, present: PresentState) =>
            input.isStillUseful(input.values.parse(values), present),
    };
}

export function defineMessage<Schema extends z.ZodType>(
    input: MailInput<Schema>,
): MailMessage;
export function defineMessage<Schema extends z.ZodType>(
    input: SmsInput<Schema>,
): SmsMessage;
export function defineMessage<Schema extends z.ZodType>(
    input: MailInput<Schema> | SmsInput<Schema>,
): MailMessage | SmsMessage {
    const about = {
        kind: input.kind,
        group: input.group,
        label: input.label,
        ...checked(input),
    };

    if (input.channel === MessageChannel.Sms) {
        return {
            ...about,
            channel: input.channel,
            write: (values, shop, locale = DEFAULT_LOCALE) =>
                input.text(input.values.parse(values), shop, locale),
        };
    }

    return {
        ...about,
        channel: input.channel,
        write: (values, shop, locale = DEFAULT_LOCALE, staffOrder) => {
            const parsed = input.values.parse(values);

            return {
                subject: input.subject(parsed, shop, locale),
                body: input.body(parsed, shop, locale, staffOrder),
                headers: input.headers?.(parsed, shop, locale) ?? {},
            };
        },
    };
}

export function defineChatMessage<Schema extends z.ZodType>(
    input: ChatInput<Schema>,
): ChatMessage {
    return {
        kind: input.kind,
        channel: MessageChannel.Telegram,
        label: input.label,
        topic: input.topic,
        audience: input.audience,
        isSilent: input.isSilent,
        isProtected: input.isProtected,
        ...checked(input),
        write: (values, shop) => {
            const parsed = input.values.parse(values);

            return {
                text: input.text(parsed, shop, DEFAULT_LOCALE),
                buttons: input.buttons(parsed, shop, DEFAULT_LOCALE),
            };
        },
    };
}
