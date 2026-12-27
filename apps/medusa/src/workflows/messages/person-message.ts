import type { MedusaContainer } from '@medusajs/framework/types';
import type { MailMessage, ShopDetails, SmsMessage } from '@minomarkt/emails';
import type { MessagesWay } from '@minomarkt/shared/shapes/order';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageResult,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';

import { personKeys } from '~/lib/person-key';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import type { NewMessage } from '~/modules/system/service';
import { isSmsOn } from '~/modules/system/settings/services-on';

import { type Contact, type Usable, usableOf } from './channels';
import { peopleIn } from './people-in-content';
import { sealContent } from './saved-content';

export const SubjectType = {
    Customer: 'customer',
    Order: 'order',
} as const;

export type SubjectType = (typeof SubjectType)[keyof typeof SubjectType];

export interface Subject {
    readonly id: string;
    readonly type: string;
}

interface PersonMessage {
    readonly dueAt: Date;
    readonly key: string;
    readonly language?: Locale;
    readonly message: MailMessage | SmsMessage;
    readonly place: string | null;
    readonly receiver: string | null;
    readonly shop: ShopDetails;
    readonly sms: { phone: string | null; values: unknown } | null;
    readonly subject: Subject;
    readonly values: unknown;
}

export function subjectText({ id, type }: Subject): string {
    return `${type}:${id}`;
}

export function subjectOf(text: string): Subject {
    const [type = '', ...id] = text.split(':');
    return { id: id.join(':'), type };
}

export async function readUsable(
    scope: MedusaContainer,
    contact: Contact,
): Promise<Usable> {
    const { emailKey } = personKeys({ email: contact.email });
    const blocked = emailKey
        ? await scope
              .resolve<PeopleService>(PEOPLE_MODULE)
              .listBlockedAddresses(
                  { email_key: emailKey, released_by: null },
                  { select: ['id'], take: 1 },
              )
        : [];
    return usableOf(contact, blocked.length > 0);
}

export async function readMessagesWay(
    scope: MedusaContainer,
    contact: Contact,
): Promise<MessagesWay> {
    const { email, phone } = await readUsable(scope, contact);
    if (email !== null) {
        return MessageChannel.Email;
    }
    return phone !== null && (await isSmsOn()) ? MessageChannel.Sms : null;
}

function personOf(
    channel: MessageChannel,
    receiver: string | null,
): string | null {
    const { emailKey, phoneKey } = personKeys(
        channel === MessageChannel.Sms
            ? { phone: receiver }
            : { email: receiver },
    );
    return emailKey ?? phoneKey ?? null;
}

export function personMessage({
    dueAt,
    key,
    language,
    message: { channel, kind },
    place,
    receiver,
    shop,
    sms,
    subject,
    values,
}: PersonMessage): NewMessage {
    const message = {
        channel,
        dueAt,
        key,
        kind,
        person: personOf(channel, receiver),
        place,
        receiver,
        sentAt: null,
        subject: subjectText(subject),
    };
    return receiver === null
        ? {
              ...message,
              about: [],
              result: MessageResult.NoAddress,
              state: MessageState.NotNeeded,
              values: null,
          }
        : {
              ...message,
              about: peopleIn(values, sms),
              result: null,
              state: MessageState.Open,
              values: sealContent({ language, shop, sms, values }),
          };
}
