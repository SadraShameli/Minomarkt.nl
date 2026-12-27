import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    AccountPlace,
    ActorKind,
    LinkKind,
} from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { queueMessage } from '~/workflows/messages/queue-message';
import { findStaff } from '~/workflows/staff-messages/find-staff';

import { countAccountMail, mayMailNewAddress } from './allow-mail';
import { cleanAddress } from './email-address';
import { findCustomerId } from './finish-sign-in';
import { mailLink } from './mail-link';

const BETWEEN = ':';

const Target = z.object({
    email: z.string().min(1),
    returnTo: z.enum(AccountPlace),
});
type Target = z.infer<typeof Target>;

interface SignInLinkMail extends Target {
    readonly customerId: string | null;
    readonly language: Locale;
}

interface AskedLink extends Target {
    readonly language: Locale;
    readonly visitor: string | null;
}

export function writeTarget({ email, returnTo }: Target): string {
    return `${returnTo}${BETWEEN}${email}`;
}

export function readTarget(target: string | null): Target | null {
    const [returnTo, ...email] = (target ?? '').split(BETWEEN);
    const read = Target.safeParse({ email: email.join(BETWEEN), returnTo });
    return read.success ? read.data : null;
}

const sendSignInLink = createWorkflow(
    'ask-sign-in-link',
    (input: WorkflowData<SignInLinkMail>) => {
        when(
            'the-address-has-an-account',
            { input },
            (given) => given.input.customerId !== null,
        ).then(() => {
            countAccountMail(MessageKind.SignInLink);
        });
        return new WorkflowResponse(
            mailLink(
                transform({ input }, ({ input: given }) => ({
                    customerId: given.customerId,
                    kind:
                        given.customerId === null
                            ? MessageKind.SignInLinkNew
                            : MessageKind.SignInLink,
                    language: given.language,
                    link: {
                        kind: LinkKind.SignIn,
                        subject: given.customerId,
                        target: writeTarget(given),
                    },
                    receiver: given.email,
                })),
            ),
        );
    },
);

const tellStaff = createWorkflow(
    'tell-staff-where-to-sign-in',
    (
        input: WorkflowData<{
            readonly asked: string;
            readonly email: string;
            readonly staffId: string;
        }>,
    ) => {
        countAccountMail(MessageKind.SignInLinkStaff);
        return new WorkflowResponse(
            queueMessage(
                transform({ input }, ({ input: given }) => ({
                    key: `account:${MessageKind.SignInLinkStaff}:${given.asked}`,
                    kind: MessageKind.SignInLinkStaff,
                    receiver: given.email,
                    subject: { id: given.staffId, type: ActorKind.Staff },
                    values: {},
                })),
            ),
        );
    },
);

export async function askSignInLink(
    scope: MedusaContainer,
    { email: typed, language, returnTo, visitor }: AskedLink,
): Promise<void> {
    const email = cleanAddress(typed);
    const customerId = await findCustomerId(scope, email);
    if (customerId === null) {
        const staff = await findStaff(scope, {
            provider_identities: { entity_id: email, provider: 'emailpass' },
        });
        if (staff) {
            await tellStaff(scope).run({
                input: { asked: randomUUID(), email, staffId: staff.id },
            });
            return;
        }
        if (visitor === null || !(await mayMailNewAddress(scope, visitor))) {
            return;
        }
    }
    await sendSignInLink(scope).run({
        input: { customerId, email, language, returnTo },
    });
}
