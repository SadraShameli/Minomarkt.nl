import type { MedusaContainer } from '@medusajs/framework/types';
import type { MailMessage, ShopDetails, SmsMessage } from '@minomarkt/emails';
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
    readonly checkMailLimit?: boolean;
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

export async function isBlockedAddress(
    scope: MedusaContainer,
    email: string | null | undefined,
): Promise<boolean> {
    const { emailKey } = personKeys({ email });
    const blocked = emailKey
        ? await scope
              .resolve<PeopleService>(PEOPLE_MODULE)
              .listBlockedAddresses(
                  { email_key: emailKey, released_by: null },
                  { select: ['id'], take: 1 },
              )
        : [];
    return blocked.length > 0;
}

export async function readUsable(
    scope: MedusaContainer,
    contact: Contact,
): Promise<Usable> {
    return usableOf(contact, await isBlockedAddress(scope, contact.email));
}

export async function readUsableOfAll(
    scope: MedusaContainer,
    contacts: readonly Contact[],
): Promise<Usable[]> {
    const people = contacts.map((contact) => ({
        contact,
        key: personKeys({ email: contact.email }).emailKey ?? '',
    }));
    const keys = new Set(people.flatMap(({ key }) => key || []));
    const rows =
        keys.size === 0
            ? []
            : await scope
                  .resolve<PeopleService>(PEOPLE_MODULE)
                  .listBlockedAddresses(
                      { email_key: [...keys], released_by: null },
                      { select: ['id', 'email_key'] },
                  );
    const blocked = new Set(rows.map(({ email_key }) => email_key));
    return people.map(({ contact, key }) =>
        usableOf(contact, blocked.has(key)),
    );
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
    checkMailLimit = false,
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
              values: sealContent({
                  checkMailLimit,
                  language,
                  shop,
                  sms,
                  values,
              }),
          };
}
