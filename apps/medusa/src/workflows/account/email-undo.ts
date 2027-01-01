import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type EmailUndone,
    EmailUndoResult,
} from '@minomarkt/shared/shapes/sign-in';
import type { Locale } from '@minomarkt/shared/values/locale';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActorKind,
    LinkKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';

import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { queueMessage } from '~/workflows/messages/queue-message';
import { raiseAlert } from '~/workflows/messages/raise-alert';
import { sendMovedNewsletter } from '~/workflows/newsletter/move-newsletter';

import { confirmAddress } from './confirmed-address';
import { type AccountContact, readContact } from './contact';
import { endSessions } from './customer-token';
import { cleanAddress, underAddressLocks } from './email-address';
import { putOnAddress } from './email-change';
import { findCustomerId } from './finish-sign-in';
import { keepOnlyLinks } from './move-identities';
import {
    ACCOUNT_LINK_KINDS,
    endOpenLinks,
    makeOneTimeLink,
    useOneTimeLink,
} from './one-time-links';

interface UndoneChange {
    readonly language: Locale;
    readonly account: AccountContact;
    readonly code: string;
    readonly linkSubjects: string[];
    readonly oldEmail: string;
    readonly result: EmailUndoResult;
    readonly since: string;
}

const undoChange = createWorkflow(
    'undo-email-change',
    (input: WorkflowData<UndoneChange>) => {
        const { customerId } = input.account;
        const link = useOneTimeLink({
            code: input.code,
            kind: LinkKind.EmailUndo,
        });
        endOpenLinks({
            kinds: [...ACCOUNT_LINK_KINDS],
            since: input.since,
            subjects: input.linkSubjects,
        });
        endSessions(customerId);
        keepOnlyLinks(customerId);
        when(
            'the-old-address-comes-back',
            { input },
            (given) => given.input.result === EmailUndoResult.PutBack,
        ).then(() => {
            putOnAddress(
                transform({ input }, ({ input: given }) => ({
                    customerId: given.account.customerId,
                    language: given.language,
                    newEmail: given.oldEmail,
                    oldEmail: given.account.email,
                })),
            );
            confirmAddress({
                customerId,
                email: input.oldEmail,
                previousEmail: input.account.email,
            });
            queueMessage(
                transform({ input, link }, (given) => ({
                    key: `account:${MessageKind.EmailChanged}:${given.link.id}`,
                    kind: MessageKind.EmailChanged,
                    language: given.input.language,
                    receiver: given.input.oldEmail,
                    subject: {
                        id: given.input.account.customerId,
                        type: ActorKind.Customer,
                    },
                    values: { firstName: given.input.account.firstName },
                })),
            );
        });
        const passwordLink = when(
            'the-customer-chooses-a-password',
            { input },
            (given) => given.input.result !== EmailUndoResult.ByHand,
        ).then(() =>
            makeOneTimeLink({
                kind: LinkKind.SetPassword,
                subject: customerId,
                target: input.oldEmail,
            }),
        );
        when(
            'staff-put-it-back',
            { input },
            (given) => given.input.result === EmailUndoResult.ByHand,
        ).then(() => {
            const alert = transform({ input, link }, (given) => ({
                subject: {
                    event: given.link.id,
                    id: given.input.account.customerId,
                    type: ActorKind.Customer,
                },
                values: {
                    customerId: given.input.account.customerId,
                    name: given.input.account.name,
                    oldEmail: given.input.oldEmail,
                },
            }));
            raiseAlert(AlertKind.EmailByHand, alert.subject, alert.values);
        });
        return new WorkflowResponse(
            transform({ input, passwordLink }, (given): EmailUndone => ({
                passwordCode: given.passwordLink?.code ?? null,
                result: given.input.result,
            })),
        );
    },
);

async function resultOf(
    scope: MedusaContainer,
    { customerId, email }: AccountContact,
    oldEmail: string,
): Promise<EmailUndoResult> {
    if (email === oldEmail) {
        return EmailUndoResult.Cancelled;
    }
    const ownerId = await findCustomerId(scope, oldEmail);
    return ownerId === null || ownerId === customerId
        ? EmailUndoResult.PutBack
        : EmailUndoResult.ByHand;
}

export async function readLinkSubjects(
    scope: MedusaContainer,
    { customerId, email }: AccountContact,
): Promise<string[]> {
    const { emailKey } = personKeys({ email });
    const requests = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listPrivacyRequests(
            { email_key: emailKey ?? '', state: PrivacyState.Asked },
            { select: ['id'] },
        );
    return [customerId, ...requests.map(({ id }) => id)];
}

export async function undoEmailChange(
    scope: MedusaContainer,
    code: string,
    language: Locale,
): Promise<EmailUndone> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const { id, kind, subject, target } = await people.lookAtLink({ code });
    if (kind !== LinkKind.EmailUndo || subject === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    const oldEmail = cleanAddress(target);
    const { created_at } = await people.retrieveOneTimeLink(id);
    const { email } = await readContact(scope, subject);
    const undone = await underAddressLocks(
        scope,
        [email, oldEmail],
        async () => {
            const account = await readContact(scope, subject);
            if (account.email !== email) {
                throwProblem(ProblemCode.Busy, {});
            }
            const { result } = await undoChange(scope).run({
                input: {
                    account,
                    code,
                    language,
                    linkSubjects: await readLinkSubjects(scope, account),
                    oldEmail,
                    result: await resultOf(scope, account, oldEmail),
                    since: created_at.toISOString(),
                },
            });
            return result;
        },
    );
    if (undone.result === EmailUndoResult.PutBack) {
        await sendMovedNewsletter(scope, {
            customerId: subject,
            newEmail: oldEmail,
            oldEmail: email,
        });
    }
    return undone;
}
