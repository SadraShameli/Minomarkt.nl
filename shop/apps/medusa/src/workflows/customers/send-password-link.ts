import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, LinkKind } from '@minomarkt/shared/values/people';

import {
    countAttempt,
    giveBackAttempt,
    isReached,
} from '../../api/limits/count.ts';
import type { LimitAnswer } from '../../api/limits/count.ts';
import { throwProblem } from '../../lib/problem.ts';
import { allowAccountMail } from '../account/allow-mail.ts';
import type { AccountContact } from '../account/contact.ts';
import { makeOneTimeLink } from '../account/one-time-links.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { CorrectionWork } from './correction-input.ts';
import { type CorrectionBase, logCorrection } from './correction-line.ts';

type PasswordLinkKind =
    | typeof MessageKind.AccountCreatedSetPassword
    | typeof MessageKind.PasswordReset;

export interface SendPasswordLinkInput extends CorrectionBase {
    readonly account: AccountContact;
}

function requireAllowed({ allowed, waitSeconds }: LimitAnswer): void {
    if (!allowed) {
        throwProblem(ProblemCode.TooManyAttempts, {
            limit: LimitName.StaffPasswordMail,
            waitSeconds,
        });
    }
}

export async function requirePasswordMail(customerId: string): Promise<void> {
    requireAllowed(await isReached(LimitName.StaffPasswordMail, customerId));
}

const countPasswordMail = createStep(
    'count-password-mail-of-staff',
    async (customerId: string) => {
        requireAllowed(
            await countAttempt(LimitName.StaffPasswordMail, customerId),
        );
        return new StepResponse(undefined, customerId);
    },
    async (customerId) => {
        if (customerId) {
            await giveBackAttempt(LimitName.StaffPasswordMail, customerId);
        }
    },
);

export function mailPasswordLink(
    account: WorkflowData<AccountContact>,
    kind: PasswordLinkKind,
): void {
    countPasswordMail(account.customerId);
    allowAccountMail(kind);
    const link = makeOneTimeLink({
        kind: LinkKind.SetPassword,
        subject: account.customerId,
        target: account.email,
    });
    queueMessage(
        transform({ account, link }, ({ account: given, link: made }) => ({
            key: `account:${kind}:${made.id}`,
            kind,
            receiver: given.email,
            subject: { id: given.customerId, type: ActorKind.Customer },
            values: {
                address: made.address,
                expiresAt: made.expiresAt,
                firstName: given.firstName,
            },
        })),
    );
}

export const sendPasswordLink = createWorkflow(
    'send-password-link',
    (input: WorkflowData<SendPasswordLinkInput>) => {
        mailPasswordLink(input.account, MessageKind.PasswordReset);
        logCorrection(input, CorrectionWork.PasswordLink);
        return new WorkflowResponse(input.customerId);
    },
);
