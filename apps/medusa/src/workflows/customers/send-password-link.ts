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
import { LinkKind } from '@minomarkt/shared/values/people';

import { countAttempt, giveBackAttempt, isReached } from '~/api/limits/count';
import type { LimitAnswer } from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';

import { allowAccountMail } from '../account/allow-mail.ts';
import type { AccountContact } from '../account/contact.ts';
import { mailLink } from '../account/mail-link.ts';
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
    account: AccountContact | WorkflowData<AccountContact>,
    kind: PasswordLinkKind,
): void {
    countPasswordMail(account.customerId);
    allowAccountMail(kind);
    mailLink(
        transform({ account }, ({ account: given }) => ({
            customerId: given.customerId,
            kind,
            link: {
                kind: LinkKind.SetPassword,
                subject: given.customerId,
                target: given.email,
            },
            receiver: given.email,
            values: { firstName: given.firstName },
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
