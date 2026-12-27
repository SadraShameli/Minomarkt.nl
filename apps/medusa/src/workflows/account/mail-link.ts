import {
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import type { MailOrSmsKind } from '@minomarkt/emails';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ActorKind } from '@minomarkt/shared/values/people';

import type { NewLink } from '~/modules/people/service';
import type { KindWithSms } from '~/workflows/messages/channels';
import { queueMessage } from '~/workflows/messages/queue-message';

import { type AccountLinkKind, makeOneTimeLink } from './one-time-links';

interface LinkMail {
    readonly customerId: string | null;
    readonly kind: Exclude<MailOrSmsKind, KindWithSms>;
    readonly language?: Locale;
    readonly link: NewLink<AccountLinkKind>;
    readonly receiver?: string;
    readonly values?: object;
}

const STEP_NAMES = { link: 'make-one-time-link', mail: 'queue-message' };

export function mailLink(
    mail: WorkflowData<LinkMail>,
    names = STEP_NAMES,
): WorkflowData<string> {
    const link = makeOneTimeLink(mail.link).config({ name: names.link });
    queueMessage(
        transform({ link, mail }, ({ link: made, mail: given }) => ({
            key: `account:${given.kind}:${made.id}`,
            kind: given.kind,
            language: given.language,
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
    return transform({ link }, ({ link: made }) => made.id);
}
