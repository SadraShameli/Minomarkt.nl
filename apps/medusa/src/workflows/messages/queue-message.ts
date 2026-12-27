import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    CHAT_MESSAGES,
    type MailOrSmsKind,
    MessageGroup,
    MESSAGES,
} from '@minomarkt/emails';
import { SmsFault } from '@minomarkt/emails/lib/alerts';
import type { MessagesSettings } from '@minomarkt/shared/settings/messages';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
    MessageResult,
    type ReportKind,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { NewMessage, SystemService } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';
import { isSmsOn } from '~/modules/system/settings/services-on';

import {
    chooseChannel,
    type Contact,
    hasSmsKind,
    keyForKind,
    type KindWithSms,
    SMS_WITHOUT_ADDRESS,
} from './channels';
import { languageOfSubject } from './language-of';
import { isMessageOn } from './message-switches';
import { readOpenChats } from './open-chats';
import {
    personMessage,
    readUsable,
    type Subject,
    SubjectType,
} from './person-message';
import { chatMessage, prepareAlert } from './raise-alert';
import { saveMessages, undoMessages } from './save-messages';
import { readShopDetails } from './shop-details';
import { hasMonthRoom } from './tell-mail-limit';

export const MESSAGE_OFF = 'off';
export const NO_MAIL_ROOM = 'no_mail_room';

export type QueueAnswer =
    | typeof MESSAGE_OFF
    | typeof NO_MAIL_ROOM
    | typeof MessageResult.NoAddress
    | { readonly id: string };

interface AnyMessage {
    readonly dueAt?: Moment;
    readonly key: string;
    readonly subject: Subject;
    readonly values: object;
}

interface ToPerson extends AnyMessage {
    readonly byHand?: boolean;
    readonly language?: Locale;
    readonly place?: never;
    readonly receiver?: string | null;
}

interface WithSms extends ToPerson {
    readonly kind: KindWithSms;
    readonly smsValues: object;
}

interface WithoutSms extends ToPerson {
    readonly kind: Exclude<MailOrSmsKind, KindWithSms>;
    readonly smsValues?: never;
}

type ForPerson = WithoutSms | WithSms;

interface ForChat extends AnyMessage {
    readonly kind: ReportKind | typeof MessageKind.StaffLog;
    readonly place: string;
}

export type QueueMessageInput = ForChat | ForPerson;

const FoundContact = z.object({
    email: z.string().nullish(),
    phone: z.string().nullish(),
    shipping_address: z.object({ phone: z.string().nullish() }).nullish(),
});

const NumberedOrder = z.object({ number: z.string() });

const FIELDS_WITH_CONTACT = {
    [SubjectType.Customer]: ['email', 'phone'],
    [SubjectType.Order]: ['email', 'shipping_address.phone'],
} as const satisfies Readonly<Record<SubjectType, readonly string[]>>;

function hasContact(type: string): type is SubjectType {
    return Object.hasOwn(FIELDS_WITH_CONTACT, type);
}

async function readContact(
    scope: MedusaContainer,
    { id, type }: Subject,
): Promise<Contact> {
    if (!hasContact(type)) {
        throw new Error(`Name the receiver of a message about a ${type}`);
    }
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: type,
            fields: [...FIELDS_WITH_CONTACT[type]],
            filters: { id },
        },
        { throwIfKeyNotFound: true },
    );
    const found = FoundContact.parse(data[0]);
    return {
        email: found.email,
        phone: found.shipping_address?.phone ?? found.phone,
    };
}

async function contactFor(
    scope: MedusaContainer,
    {
        mailbox,
        receiver,
        subject,
    }: Pick<ForPerson, 'receiver' | 'subject'> & {
        readonly mailbox: string | null;
    },
): Promise<Contact> {
    if (receiver !== undefined) {
        return { email: receiver, phone: receiver };
    }
    return mailbox === null ? readContact(scope, subject) : { email: mailbox };
}

interface Prepared {
    readonly keys: readonly string[];
    readonly mail: MailOrSmsKind | null;
    readonly messages: readonly NewMessage[];
}

async function prepareForPerson(
    scope: MedusaContainer,
    {
        byHand,
        dueAt,
        key,
        kind,
        language,
        receiver,
        smsValues,
        subject,
        values,
    }: ForPerson,
    settings: MessagesSettings,
): Promise<Prepared | null> {
    const isOn = (wanted: MailOrSmsKind): boolean =>
        byHand === true || isMessageOn(settings, wanted);
    const message = MESSAGES.find(kind);
    const smsKind = hasSmsKind(kind) ? SMS_WITHOUT_ADDRESS[kind] : null;
    const maySms =
        (smsKind !== null || message.channel === MessageChannel.Sms) &&
        (await isSmsOn());
    const smsMessage = smsKind ? MESSAGES.find(smsKind) : null;
    const sms =
        smsMessage?.channel === MessageChannel.Sms &&
        maySms &&
        isOn(smsMessage.kind)
            ? smsMessage
            : null;
    if (
        (!isOn(kind) && sms === null) ||
        (message.channel === MessageChannel.Sms && !maySms)
    ) {
        return null;
    }
    const checked = message.values.parse(values);
    const checkedSms = smsMessage?.values.parse(smsValues);
    const isForShop = message.group === MessageGroup.Shop;
    const contact = await contactFor(scope, {
        mailbox: isForShop ? settings.shopMailbox : null,
        receiver,
        subject,
    });
    const usable = await readUsable(scope, contact);
    const route = chooseChannel(message, sms, usable);
    const isSmsInstead = route.message !== message;
    if (!isSmsInstead && !isOn(kind)) {
        return null;
    }
    const chosenKey = keyForKind(key, kind, route.message.kind);
    const chosenValues = isSmsInstead ? checkedSms : checked;
    const messages = [
        personMessage({
            dueAt: dueAt ? new Date(dueAt) : new Date(),
            key: chosenKey,
            language: isForShop
                ? DEFAULT_LOCALE
                : (language ?? (await languageOfSubject(scope, subject))),
            message: route.message,
            place: null,
            receiver: route.receiver,
            shop: await readShopDetails(),
            sms:
                sms && !isSmsInstead
                    ? { phone: usable.phone, values: checkedSms }
                    : null,
            subject,
            values: chosenValues,
        }),
    ];
    if (
        route.message.channel === MessageChannel.Sms &&
        route.receiver === null
    ) {
        messages.push(
            ...(await prepareAlert(scope, {
                kind: AlertKind.SmsFailed,
                subject: { ...subject, event: chosenKey },
                values: {
                    fault: SmsFault.NoNumber,
                    message: route.message.label,
                    number: NumberedOrder.parse(chosenValues).number,
                    orderId: subject.id,
                    phone: contact.phone ?? '',
                },
            })),
        );
    }
    return {
        keys: smsKind ? [key, keyForKind(key, kind, smsKind)] : [key],
        mail:
            route.message.channel === MessageChannel.Email &&
            route.receiver !== null
                ? route.message.kind
                : null,
        messages,
    };
}

async function isChatOn(scope: MedusaContainer, id: string): Promise<boolean> {
    return (await readOpenChats(scope)).some((chat) => chat.id === id);
}

async function prepareForChat(
    scope: MedusaContainer,
    { dueAt, key, kind, place, subject, values }: ForChat,
    settings: MessagesSettings,
): Promise<Prepared | null> {
    const isLogOn = settings.kinds[MessageKind.StaffLog];
    if (kind === MessageKind.StaffLog && !isLogOn) {
        return null;
    }
    if (!(await isChatOn(scope, place))) {
        return null;
    }
    const message = chatMessage({
        dueAt: dueAt ? new Date(dueAt) : new Date(),
        key,
        kind,
        place,
        shop: await readShopDetails(),
        subject,
        values: CHAT_MESSAGES.find(kind).values.parse(values),
    });
    return { keys: [key], mail: null, messages: [message] };
}

function isForChat(input: QueueMessageInput): input is ForChat {
    return input.place !== undefined;
}

async function readQueued(
    scope: MedusaContainer,
    keys: readonly string[],
): Promise<QueueAnswer | null> {
    const [queued] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            { key: [...keys] },
            { select: ['id', 'result'], take: 1 },
        );
    if (!queued) {
        return null;
    }
    return queued.result === MessageResult.NoAddress
        ? MessageResult.NoAddress
        : { id: queued.id };
}

export const queueMessage = createStep(
    'queue-message',
    async (input: QueueMessageInput, step) => {
        const { container } = step;
        const settings = await readSettings(SettingGroup.Messages);
        const prepared = isForChat(input)
            ? await prepareForChat(container, input, settings)
            : await prepareForPerson(container, input, settings);
        if (prepared === null) {
            return new StepResponse<QueueAnswer, string[]>(MESSAGE_OFF, []);
        }
        const queuedBefore = await readQueued(container, prepared.keys);
        if (queuedBefore !== null) {
            return new StepResponse<QueueAnswer, string[]>(queuedBefore, []);
        }
        if (
            prepared.mail !== null &&
            !(await hasMonthRoom(container, prepared.mail))
        ) {
            return new StepResponse<QueueAnswer, string[]>(NO_MAIL_ROOM, []);
        }
        const added = await saveMessages(step, prepared.messages);
        const answer = await readQueued(container, prepared.keys);
        if (answer === null) {
            throw new Error(`The message ${input.key} was not saved`);
        }
        return new StepResponse<QueueAnswer, string[]>(
            answer,
            added.map(({ id }) => id),
        );
    },
    async (ids, step) => {
        await undoMessages(step, ids);
    },
);
