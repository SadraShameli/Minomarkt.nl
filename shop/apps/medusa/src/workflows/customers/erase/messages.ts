import { MESSAGES } from '@minomarkt/emails';
import { CHANNEL_NAMES } from '@minomarkt/emails/lib/names';

import { SYSTEM_MODULE } from '../../../modules/system/index.ts';
import type { SystemService } from '../../../modules/system/service.ts';
import { forgetReceiver } from '../../messages/forget-receiver.ts';
import { keysOf } from './people.ts';
import {
    done,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

const LABELS: ReadonlyMap<string, string> = new Map(
    Object.values(MESSAGES).map(({ kind, label }) => [kind, label]),
);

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
            const { result } = await forgetReceiver(scope).run({ input });
            erased += result.messages + result.notifications;
        }
        return done(erased);
    },
    export: async (scope, person) => {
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
            'Berichten aan jou',
            found.map(({ channel, due_at: dueAt, kind, sent_at: sentAt }) => ({
                lines: lines({
                    'Verstuurd op': momentText(sentAt),
                    'Gepland op': sentAt === null ? momentText(dueAt) : null,
                    Via: CHANNEL_NAMES[channel],
                }),
                title: LABELS.get(kind) ?? kind,
            })),
        );
    },
    name: PersonSourceName.Messages,
    tables: ['message', 'notification'],
};
