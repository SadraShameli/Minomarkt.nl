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
import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import type { StaffAct } from '~/modules/staff/access/log-fault';
import { logAction } from '~/workflows/access/log-action';
import { changeProfile } from '~/workflows/account/change-profile';
import type { AccountContact } from '~/workflows/account/contact';
import { endSessions } from '~/workflows/account/customer-token';
import { putOnAddress } from '~/workflows/account/email-change';
import { makeAccount } from '~/workflows/account/finish-sign-in';
import {
    ACCOUNT_LINK_KINDS,
    endOpenLinks,
} from '~/workflows/account/one-time-links';
import { findLinkIdentity } from '~/workflows/account/use-sign-in-link';
import { queueMessage } from '~/workflows/messages/queue-message';

import { CorrectionWork } from './correction-input';
import { mailPasswordLink } from './send-password-link';

export interface CorrectionBase extends StaffAct {
    readonly customerId: string;
    readonly key: string;
}

export interface CorrectionDetails {
    readonly addressId?: string;
    readonly fields?: string[];
}

export function logCorrection(
    input: WorkflowData<CorrectionBase>,
    work: CorrectionWork,
    details: CorrectionDetails | WorkflowData<CorrectionDetails> = {},
): void {
    logAction(
        transform({ details, input }, (given) => ({
            action: StaffAction.CustomerCorrect,
            channel: given.input.channel,
            details: { ...given.details, work },
            key: given.input.key,
            person: actorOf(given.input.person),
            result: ActionResult.Done,
            subject: given.input.customerId,
        })),
    );
}

interface CorrectDetailsInput extends CorrectionBase {
    readonly fields: string[];
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
}

interface CorrectEmailInput extends CorrectionBase {
    readonly language: Locale;
    readonly firstName: string;
    readonly linkSubjects: string[];
    readonly newEmail: string;
    readonly oldEmail: string;
}

interface MakeGuestAccountInput extends CorrectionBase {
    readonly email: string;
    readonly firstName: string;
    readonly language: Locale;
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
                language: given.language,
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
                language: given.language,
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
        changeProfile({ change: { language: input.language }, customerId });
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

interface SendPasswordLinkInput extends CorrectionBase {
    readonly account: AccountContact;
}

export const sendPasswordLink = createWorkflow(
    'send-password-link',
    (input: WorkflowData<SendPasswordLinkInput>) => {
        mailPasswordLink(input.account, MessageKind.PasswordReset);
        logCorrection(input, CorrectionWork.PasswordLink);
        return new WorkflowResponse(input.customerId);
    },
);

export const signOutEverywhere = createWorkflow(
    'sign-out-everywhere',
    (input: WorkflowData<CorrectionBase>) => {
        endSessions(input.customerId);
        logCorrection(input, CorrectionWork.SignOut);
        return new WorkflowResponse(input.customerId);
    },
);
