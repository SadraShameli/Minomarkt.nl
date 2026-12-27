import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { updateCustomersWorkflow } from '@medusajs/medusa/core-flows';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { EmailChanged } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActorKind,
    LinkKind,
    RefusalKind,
} from '@minomarkt/shared/values/people';

import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { OLD_PASSWORD_PROVIDER } from '~/modules/old-password/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { queueMessage } from '../messages/queue-message.ts';
import {
    moveNewsletter,
    sendMovedNewsletter,
} from '../newsletter/move-newsletter.ts';
import { allowAccountMail } from './allow-mail.ts';
import { codeForNewPassword, confirmAddress } from './confirmed-address.ts';
import { readContact } from './contact.ts';
import { cleanAddress, underAddressLocks } from './email-address.ts';
import { findCustomerId } from './finish-sign-in.ts';
import { moveIdentities } from './move-identities.ts';
import {
    endOpenLinks,
    makeOneTimeLink,
    useOneTimeLink,
} from './one-time-links.ts';
import {
    isOfProvider,
    PASSWORD_PROVIDER,
    readIdentitiesOf,
} from './password-identity.ts';
import { requireOwnPassword } from './passwords.ts';

interface AskedEmail {
    readonly currentPassword: string | null;
    readonly customerId: string;
    readonly email: string;
}

export interface AddressChange {
    readonly customerId: string;
    readonly newEmail: string;
    readonly oldEmail: string;
}

interface ConfirmedChange extends AddressChange {
    readonly code: string;
}

const askChange = createWorkflow(
    'ask-email-change',
    (input: WorkflowData<AddressChange>) => {
        allowAccountMail(MessageKind.EmailChangeNotice);
        allowAccountMail(MessageKind.EmailChangeConfirm).config({
            name: 'allow-mail-to-new-address',
        });
        endOpenLinks({
            kinds: [LinkKind.EmailChange],
            since: null,
            subjects: [input.customerId],
        });
        const undoLink = makeOneTimeLink({
            kind: LinkKind.EmailUndo,
            subject: input.customerId,
            target: input.oldEmail,
        });
        const confirmLink = makeOneTimeLink({
            kind: LinkKind.EmailChange,
            subject: input.customerId,
            target: input.newEmail,
        }).config({ name: 'make-link-to-confirm' });
        queueMessage(
            transform(
                { input, undoLink },
                ({ input: given, undoLink: made }) => ({
                    key: `account:${MessageKind.EmailChangeNotice}:${made.id}`,
                    kind: MessageKind.EmailChangeNotice,
                    subject: { id: given.customerId, type: ActorKind.Customer },
                    values: {
                        address: made.address,
                        expiresAt: made.expiresAt,
                        newEmail: given.newEmail,
                    },
                }),
            ),
        );
        queueMessage(
            transform(
                { confirmLink, input },
                ({ confirmLink: made, input: given }) => ({
                    key: `account:${MessageKind.EmailChangeConfirm}:${made.id}`,
                    kind: MessageKind.EmailChangeConfirm,
                    receiver: given.newEmail,
                    subject: { id: given.customerId, type: ActorKind.Customer },
                    values: {
                        address: made.address,
                        expiresAt: made.expiresAt,
                    },
                }),
            ),
        ).config({ name: 'queue-mail-to-new-address' });
        return new WorkflowResponse(confirmLink.id);
    },
);

async function requirePasswordIfAny(
    scope: MedusaContainer,
    { currentPassword, customerId }: AskedEmail,
    email: string,
): Promise<void> {
    const identities = await readIdentitiesOf(scope, customerId);
    const hasPassword = identities.some(
        (identity) =>
            isOfProvider(identity, PASSWORD_PROVIDER) ||
            isOfProvider(identity, OLD_PASSWORD_PROVIDER),
    );
    if (!hasPassword) {
        return;
    }
    if (currentPassword === null) {
        return throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Required, field: 'currentPassword' }],
        });
    }
    await requireOwnPassword(scope, { customerId, email }, currentPassword);
}

export async function askEmailChange(
    scope: MedusaContainer,
    asked: AskedEmail,
): Promise<void> {
    const { customerId } = asked;
    const newEmail = cleanAddress(asked.email);
    const { email: oldEmail } = await readContact(scope, customerId);
    if (newEmail === oldEmail) {
        throwProblem(ProblemCode.InvalidEmail, {});
    }
    await requirePasswordIfAny(scope, asked, oldEmail);
    await underAddressLocks(scope, [oldEmail], () =>
        askChange(scope).run({ input: { customerId, newEmail, oldEmail } }),
    );
}

const copyRefusals = createStep(
    'copy-refusals-to-address',
    async ({ newEmail, oldEmail }: AddressChange, { container }) => {
        const { emailKey: from } = personKeys({ email: oldEmail });
        const { emailKey: to } = personKeys({ email: newEmail });
        if (!from || !to) {
            throw new Error('A change of address needs two addresses.');
        }
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const kind = [RefusalKind.Reminder, RefusalKind.Review];
        const [before, known] = await Promise.all([
            people.listMessageRefusals({ email_key: from, kind }),
            people.listMessageRefusals({ email_key: to, kind }),
        ]);
        const missing = new Set(
            before.map((refusal) => refusal.kind),
        ).difference(new Set(known.map((refusal) => refusal.kind)));
        const added = await people.createMessageRefusals(
            [...missing].map((refused) => ({
                email_key: to,
                kind: refused,
                time: new Date(),
            })),
        );
        return new StepResponse(
            undefined,
            added.map(({ id }) => id),
        );
    },
    async (ids, { container }) => {
        if (ids) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deleteMessageRefusals(ids);
        }
    },
);

export function putOnAddress(change: WorkflowData<AddressChange>): void {
    updateCustomersWorkflow.runAsStep({
        input: transform({ change }, ({ change: given }) => ({
            selector: { id: given.customerId },
            update: { email: given.newEmail },
        })),
    });
    moveIdentities(
        transform({ change }, ({ change: given }) => ({
            customerId: given.customerId,
            from: given.oldEmail,
            to: given.newEmail,
        })),
    );
    copyRefusals(change);
    moveNewsletter(change);
}

const confirmChange = createWorkflow(
    'confirm-email-change',
    (input: WorkflowData<ConfirmedChange>) => {
        useOneTimeLink({ code: input.code, kind: LinkKind.EmailChange });
        putOnAddress(input);
        const { customerId, newEmail: email, oldEmail } = input;
        const confirmed = confirmAddress({
            customerId,
            email,
            previousEmail: oldEmail,
        });
        return new WorkflowResponse({
            passwordCode: codeForNewPassword({ customerId, email }, confirmed),
        });
    },
);

export async function confirmEmailChange(
    scope: MedusaContainer,
    code: string,
): Promise<EmailChanged> {
    const { kind, subject, target } = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .lookAtLink({ code });
    if (kind !== LinkKind.EmailChange || subject === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    const newEmail = cleanAddress(target);
    const { email: oldEmail } = await readContact(scope, subject);
    const addresses = [oldEmail, newEmail];
    const changed = await underAddressLocks(scope, addresses, async () => {
        const { email } = await readContact(scope, subject);
        if (email !== oldEmail) {
            throwProblem(ProblemCode.Busy, {});
        }
        if ((await findCustomerId(scope, newEmail)) !== null) {
            throwProblem(ProblemCode.AddressInUse, {});
        }
        const { result } = await confirmChange(scope).run({
            input: { code, customerId: subject, newEmail, oldEmail },
        });
        return result;
    });
    await sendMovedNewsletter(scope, {
        customerId: subject,
        newEmail,
        oldEmail,
    });
    return changed;
}
