import {
    createWorkflow,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    deleteAuthIdentityStep,
    updateCustomersWorkflow,
} from '@medusajs/medusa/core-flows';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';

import { changeProfile } from '../account/change-profile.ts';
import type { AccountContact } from '../account/contact.ts';
import { putOnAddress } from '../account/email-change.ts';
import { makeAccount } from '../account/finish-sign-in.ts';
import { ACCOUNT_LINK_KINDS, endOpenLinks } from '../account/one-time-links.ts';
import { findLinkIdentity } from '../account/use-sign-in-link.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { CorrectionWork } from './correction-input.ts';
import { type CorrectionBase, logCorrection } from './correction-line.ts';
import { mailPasswordLink } from './send-password-link.ts';

interface CorrectDetailsInput extends CorrectionBase {
    readonly fields: string[];
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
}

interface CorrectEmailInput extends CorrectionBase {
    readonly firstName: string;
    readonly linkSubjects: string[];
    readonly newEmail: string;
    readonly oldEmail: string;
}

interface MakeGuestAccountInput extends CorrectionBase {
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
}

interface DisconnectGoogleInput extends CorrectionBase {
    readonly account: AccountContact;
    readonly identityIds: string[];
    readonly withPasswordLink: boolean;
}

export const correctCustomer = createWorkflow(
    'correct-customer',
    (input: WorkflowData<CorrectDetailsInput>) => {
        updateCustomersWorkflow.runAsStep({
            input: transform({ input }, ({ input: given }) => ({
                selector: { id: given.customerId },
                update: {
                    first_name: given.firstName,
                    last_name: given.lastName,
                    phone: given.phone || null,
                },
            })),
        });
        logCorrection(
            input,
            CorrectionWork.Details,
            transform({ input }, ({ input: { fields } }) => ({ fields })),
        );
        return new WorkflowResponse(input.customerId);
    },
);

export const correctEmail = createWorkflow(
    'correct-customer-email',
    (input: WorkflowData<CorrectEmailInput>) => {
        const { customerId } = input;
        putOnAddress(
            transform({ input }, ({ input: given }) => ({
                customerId: given.customerId,
                newEmail: given.newEmail,
                oldEmail: given.oldEmail,
            })),
        );
        changeProfile({
            change: transform({}, () => ({
                confirmed_email: null,
                sessions_valid_after: new Date().toISOString(),
            })),
            customerId,
        });
        endOpenLinks({
            kinds: [...ACCOUNT_LINK_KINDS],
            since: null,
            subjects: input.linkSubjects,
        });
        queueMessage(
            transform({ input }, ({ input: given }) => ({
                key: `account:${MessageKind.EmailChanged}:${given.key}`,
                kind: MessageKind.EmailChanged,
                receiver: given.oldEmail,
                subject: { id: given.customerId, type: ActorKind.Customer },
                values: { firstName: given.firstName },
            })),
        );
        logCorrection(input, CorrectionWork.Email, { fields: ['email'] });
        return new WorkflowResponse(customerId);
    },
);

export const makeGuestAccount = createWorkflow(
    'make-account-for-guest',
    (input: WorkflowData<MakeGuestAccountInput>) => {
        const authIdentityId = findLinkIdentity(input.email);
        const customerId = makeAccount(
            transform({ authIdentityId, input }, (given) => ({
                authIdentityId: given.authIdentityId,
                email: given.input.email,
                firstName: given.input.firstName,
                lastName: given.input.lastName,
                phone: given.input.phone,
            })),
        );
        changeProfile({ change: {}, customerId });
        mailPasswordLink(
            transform({ customerId, input }, (given) => ({
                customerId: given.customerId,
                email: given.input.email,
                firstName: given.input.firstName,
                name: [given.input.firstName, given.input.lastName]
                    .filter(Boolean)
                    .join(' '),
            })),
            MessageKind.AccountCreatedSetPassword,
        );
        logCorrection(
            transform({ customerId, input }, (given): CorrectionBase => ({
                channel: given.input.channel,
                customerId: given.customerId,
                key: given.input.key,
                person: given.input.person,
            })),
            CorrectionWork.Account,
        );
        return new WorkflowResponse(customerId);
    },
);

export const disconnectGoogleByStaff = createWorkflow(
    'disconnect-google-by-staff',
    (input: WorkflowData<DisconnectGoogleInput>) => {
        when(
            'the-customer-gets-a-password-link',
            { input },
            (given) => given.input.withPasswordLink,
        ).then(() => {
            mailPasswordLink(input.account, MessageKind.PasswordReset);
        });
        deleteAuthIdentityStep({ id: input.identityIds });
        logCorrection(input, CorrectionWork.Google);
        return new WorkflowResponse(input.customerId);
    },
);
