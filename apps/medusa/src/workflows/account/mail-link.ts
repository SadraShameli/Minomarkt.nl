import {
    createStep,
    StepResponse,
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import type { MailOrSmsKind } from '@minomarkt/emails';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ActorKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';
import type { NewLink } from '~/modules/people/service';
import type { KindWithSms } from '~/workflows/messages/channels';
import {
    NO_MAIL_ROOM,
    type QueueAnswer,
    queueMessage,
} from '~/workflows/messages/queue-message';

import { type AccountLinkKind, makeOneTimeLink } from './one-time-links';

interface LinkMail {
    readonly customerId: string | null;
    readonly kind: Exclude<MailOrSmsKind, KindWithSms>;
    readonly language?: Locale;
    readonly link: NewLink<AccountLinkKind>;
    readonly receiver?: string;
    readonly values?: object;
}

const STEP_NAMES = {
    link: 'make-one-time-link',
    mail: 'queue-message',
    room: 'require-room-for-mail',
};

const requireRoom = createStep(
    STEP_NAMES.room,
    async ({ answer }: { readonly answer: QueueAnswer }) =>
        answer === NO_MAIL_ROOM
            ? throwProblem(ProblemCode.MailLimit, {
                  period: MailLimitPeriod.Month,
              })
            : new StepResponse(undefined),
);

export function mailLink(
    mail: WorkflowData<LinkMail>,
    names = STEP_NAMES,
): WorkflowData<string> {
    const link = makeOneTimeLink(mail.link).config({ name: names.link });
    const answer = queueMessage(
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
    requireRoom({ answer }).config({ name: names.room });
    return transform({ link }, ({ link: made }) => made.id);
}
