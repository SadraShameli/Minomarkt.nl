import {
    createStep,
    StepResponse,
    transform,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { countAttempt, giveBackAttempt, isReached } from '~/api/limits/count';
import type { LimitAnswer } from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { allowAccountMail } from '~/workflows/account/allow-mail';
import type { AccountContact } from '~/workflows/account/contact';
import { mailLink } from '~/workflows/account/mail-link';

type PasswordLinkKind =
    | typeof MessageKind.AccountCreatedSetPassword
    | typeof MessageKind.PasswordReset;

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
