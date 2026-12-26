import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, LinkKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { isReached } from '../../api/limits/count.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { findStaff } from '../staff-messages/find-staff.ts';
import { countAccountMail } from './allow-mail.ts';
import { cleanAddress } from './email-address.ts';
import { findCustomerId } from './finish-sign-in.ts';
import { makeOneTimeLink } from './one-time-links.ts';

const BETWEEN = ':';

const Target = z.object({
    email: z.string().min(1),
    returnTo: z.enum(AccountPlace),
});
type Target = z.infer<typeof Target>;

interface SignInLinkMail extends Target {
    readonly customerId: string | null;
}

interface AskedLink extends Target {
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

export const sendSignInLink = createWorkflow(
    'ask-sign-in-link',
    (input: WorkflowData<SignInLinkMail>) => {
        countAccountMail(MessageKind.SignInLink);
        const link = makeOneTimeLink(
            transform({ input }, ({ input: given }) => ({
                kind: LinkKind.SignIn,
                subject: given.customerId,
                target: writeTarget(given),
            })),
        );
        queueMessage(
            transform({ input, link }, ({ input: given, link: made }) => {
                const kind =
                    given.customerId === null
                        ? MessageKind.SignInLinkNew
                        : MessageKind.SignInLink;
                return {
                    key: `account:${kind}:${made.id}`,
                    kind,
                    receiver: given.email,
                    subject:
                        given.customerId === null
                            ? { id: made.id, type: 'link' }
                            : {
                                  id: given.customerId,
                                  type: ActorKind.Customer,
                              },
                    values: {
                        address: made.address,
                        expiresAt: made.expiresAt,
                    },
                };
            }),
        );
        return new WorkflowResponse(link.id);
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
    { email: typed, returnTo, visitor }: AskedLink,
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
        if (
            visitor === null ||
            !(await isReached(LimitName.RegisterIp, visitor)).allowed
        ) {
            return;
        }
    }
    await sendSignInLink(scope).run({ input: { customerId, email, returnTo } });
}
