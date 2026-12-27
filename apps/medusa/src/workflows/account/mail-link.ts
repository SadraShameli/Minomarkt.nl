import {
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import type { MailOrSmsKind } from '@minomarkt/emails';
import { ActorKind } from '@minomarkt/shared/values/people';

import type { NewLink } from '~/modules/people/service';

import type { KindWithSms } from '../messages/channels.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { type AccountLinkKind, makeOneTimeLink } from './one-time-links.ts';

interface LinkMail {
    readonly customerId: string | null;
    readonly kind: Exclude<MailOrSmsKind, KindWithSms>;
    readonly link: NewLink<AccountLinkKind>;
    readonly receiver?: string;
    readonly values?: object;
}

export function mailLink(
    mail: WorkflowData<LinkMail>,
    names = { link: 'make-one-time-link', mail: 'queue-message' },
): WorkflowData<string> {
    const link = makeOneTimeLink(mail.link).config({ name: names.link });
    queueMessage(
        transform({ link, mail }, ({ link: made, mail: given }) => ({
            key: `account:${given.kind}:${made.id}`,
            kind: given.kind,
            receiver: given.receiver,
            subject:
                given.customerId === null
                    ? { id: made.id, type: 'link' }
                    : { id: given.customerId, type: ActorKind.Customer },
            values: {
                ...given.values,
                address: made.address,
                expiresAt: made.expiresAt,
            },
        })),
    ).config({ name: names.mail });
    return link.id;
}
