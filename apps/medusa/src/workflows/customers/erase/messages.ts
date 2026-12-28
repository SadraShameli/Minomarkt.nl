import { MESSAGES } from '@minomarkt/emails';
import { CHANNEL_NAMES } from '@minomarkt/emails/lib/names';
import { textsIn } from '@minomarkt/emails/texts/index';
import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { forgetReceiver } from '~/workflows/messages/forget-receiver';

import { keysOf } from './people';
import {
    done,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source';

const LABELS: ReadonlyMap<string, string> = new Map(
    MESSAGES.entries.map(({ kind, label }) => [kind, label]),
);

function titleOf(kind: string, locale: Locale): string {
    const titles: Readonly<Record<string, string>> =
        textsIn(locale).privacy.file.messages;
    return titles[kind] ?? LABELS.get(kind) ?? kind;
}

export const messages: PersonSource = {
    erase: async (scope, person) => {
        const { emails, orderIds, ownEmails, ownPhones, phones } = person;
        const receivers = [
            ...emails.map((email) => ({ email })),
            ...phones.map((phone) => ({ phone })),
            ...ownEmails
                .filter((email) => !emails.includes(email))
                .map((email) => ({ email, orderIds })),
            ...ownPhones
                .filter((phone) => !phones.includes(phone))
                .map((phone) => ({ orderIds, phone })),
        ];
        let erased = 0;
        for (const input of receivers) {
            const forgotten = await forgetReceiver(scope, input);
            erased += forgotten.messages + forgotten.notifications;
        }
        return done(erased);
    },
    export: async (scope, person, words) => {
        const { locale, t } = words;
        const { emails, phones } = person;
        const { emailKeys, phoneKeys } = keysOf(person);
        const found = await scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages(
                {
                    $or: [
                        { person: [...emailKeys, ...phoneKeys] },
                        { receiver: [...emails, ...phones] },
                    ],
                },
                { order: { created_at: 'DESC' }, take: null },
            );
        return part(
            t('file.titles.messages'),
            found.map(({ channel, due_at: dueAt, kind, sent_at: sentAt }) => ({
                lines: lines(words, {
                    sentOn: momentText(words, sentAt),
                    plannedOn:
                        sentAt === null ? momentText(words, dueAt) : null,
                    via:
                        channel === MessageChannel.Email ||
                        channel === MessageChannel.Sms
                            ? t(`file.channels.${channel}`)
                            : CHANNEL_NAMES[channel],
                }),
                title: titleOf(kind, locale),
            })),
        );
    },
    name: PersonSourceName.Messages,
    tables: ['message', 'notification'],
};
