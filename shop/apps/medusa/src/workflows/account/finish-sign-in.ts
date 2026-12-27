import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    createCustomerAccountWorkflow,
    setAuthAppMetadataStep,
} from '@medusajs/medusa/core-flows';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, SignInWay } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import {
    answerWithoutCounter,
    countAttempt,
    giveBackAttempt,
} from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { findMember } from '~/modules/staff/access/staff-person';
import { queueMessage } from '../messages/queue-message.ts';
import { raiseAlert } from '../messages/raise-alert.ts';
import { startSession } from './customer-token.ts';
import { cleanAddress, isConfirmed, isUsable } from './email-address.ts';

const OfCustomer = z.object({ customer_id: z.string().min(1) });
const OfStaff = z.object({ user_id: z.string().min(1) });

export interface NewAccount {
    readonly authIdentityId: string;
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
}

export interface FinishSignInInput extends Omit<NewAccount, 'phone'> {
    readonly staySignedIn: boolean;
    readonly visitor: string | null;
    readonly way: SignInWay;
}

interface FoundAccount {
    readonly customerId: string | null;
    readonly isLinked: boolean;
}

export function customerIdOf(
    metadata: Record<string, unknown> | null | undefined,
): string | null {
    return OfCustomer.safeParse(metadata).data?.customer_id ?? null;
}

export async function findCustomerId(
    scope: MedusaContainer,
    email: string,
): Promise<string | null> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { email, has_account: true },
            { select: ['id'], take: 1 },
        );
    return customer?.id ?? null;
}

async function requireAccount(
    scope: MedusaContainer,
    customerId: string,
): Promise<void> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { has_account: true, id: customerId },
            { select: ['id'], take: 1 },
        );
    if (!customer) {
        throwProblem(ProblemCode.SignInFailed, {});
    }
}

async function requireConfirmed(
    scope: MedusaContainer,
    customerId: string,
    { email, way }: FinishSignInInput,
): Promise<void> {
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles({ customer_id: customerId }, { take: 1 });
    if (!isConfirmed(email, profile?.confirmed_email)) {
        throwProblem(
            way === SignInWay.Google
                ? ProblemCode.AddressInUse
                : ProblemCode.SignInFailed,
            {},
        );
    }
}

async function requireStaffAddress(
    scope: MedusaContainer,
    metadata: Record<string, unknown> | null | undefined,
    email: string,
): Promise<void> {
    const staff = OfStaff.safeParse(metadata);
    const member = staff.success ? await findMember(scope, staff.data) : null;
    if (member === null || cleanAddress(member.email) !== email) {
        throwProblem(ProblemCode.SignInFailed, {});
    }
}

export async function findAccount(
    scope: MedusaContainer,
    input: FinishSignInInput,
): Promise<FoundAccount> {
    const { authIdentityId, email, way } = input;
    const identity = await scope
        .resolve(Modules.AUTH)
        .retrieveAuthIdentity(authIdentityId);
    const linkedId = customerIdOf(identity.app_metadata);
    if (linkedId !== null) {
        await requireAccount(scope, linkedId);
        return { customerId: linkedId, isLinked: true };
    }
    if (!isUsable(email)) {
        return throwProblem(ProblemCode.InvalidEmail, {});
    }
    if (way === SignInWay.Password) {
        await requireStaffAddress(scope, identity.app_metadata, email);
    }
    const customerId = await findCustomerId(scope, email);
    if (customerId !== null && way !== SignInWay.Link) {
        await requireConfirmed(scope, customerId, input);
    }
    return customerId === null && way === SignInWay.Password
        ? throwProblem(ProblemCode.SignInFailed, {})
        : { customerId, isLinked: false };
}

const findAccountStep = createStep(
    'find-account-of-sign-in',
    async (input: FinishSignInInput, { container }) =>
        new StepResponse(await findAccount(container, input)),
);

const countNewAccount = createStep(
    'count-new-account',
    async ({ visitor }: { readonly visitor: string | null }) => {
        const limit = LimitName.RegisterIp;
        const { allowed, waitSeconds } =
            visitor === null
                ? answerWithoutCounter(limit, 'No subject')
                : await countAttempt(limit, visitor);
        return allowed
            ? new StepResponse(undefined, visitor)
            : throwProblem(ProblemCode.TooManyAttempts, {
                  limit,
                  waitSeconds,
              });
    },
    async (visitor) => {
        if (visitor) {
            await giveBackAttempt(LimitName.RegisterIp, visitor);
        }
    },
);

export const keepProfile = createStep(
    'keep-profile-of-sign-in',
    async (
        {
            customerId,
            email,
            isProven,
        }: {
            readonly customerId: string;
            readonly email: string;
            readonly isProven: boolean;
        },
        { container },
    ) => {
        const customer = await container
            .resolve(Modules.CUSTOMER)
            .retrieveCustomer(customerId, { select: ['id', 'email'] });
        const proves = isProven && cleanAddress(customer.email) === email;
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, proves ? { confirmed_email: email } : {});
        return new StepResponse(undefined, {
            confirmedEmail: before.confirmed_email,
            customerId,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(undo.customerId, {
                    confirmed_email: undo.confirmedEmail,
                });
        }
    },
);

const noteSignInStep = createStep(
    'note-sign-in-of-customer',
    async (customerId: string, { container }) => {
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { last_sign_in_at: new Date() });
        return new StepResponse(undefined, {
            customerId,
            lastSignInAt: before.last_sign_in_at?.toISOString() ?? null,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(undo.customerId, {
                    last_sign_in_at:
                        undo.lastSignInAt === null
                            ? null
                            : new Date(undo.lastSignInAt),
                });
        }
    },
);

export function makeAccount(
    account: WorkflowData<NewAccount>,
): WorkflowData<string> {
    const customer = createCustomerAccountWorkflow.runAsStep({
        input: transform({ account }, ({ account: given }) => ({
            authIdentityId: given.authIdentityId,
            customerData: {
                email: given.email,
                first_name: given.firstName || undefined,
                last_name: given.lastName || undefined,
                phone: given.phone || undefined,
            },
        })),
    });
    const alert = transform({ account, customer }, (given) => ({
        subject: { id: given.customer.id, type: ActorKind.Customer },
        values: {
            customerId: given.customer.id,
            email: given.account.email,
            name: [given.account.firstName, given.account.lastName]
                .filter(Boolean)
                .join(' '),
            registeredAt: new Date().toISOString(),
        },
    }));
    raiseAlert(AlertKind.AccountNew, alert.subject, alert.values);
    return transform({ customer }, (given) => given.customer.id);
}

export const finishSignIn = createWorkflow(
    'finish-sign-in',
    (input: WorkflowData<FinishSignInInput>) => {
        const found = findAccountStep(input);
        when(
            'the-account-is-not-linked-yet',
            { found },
            (given) => given.found.customerId !== null && !given.found.isLinked,
        ).then(() => {
            setAuthAppMetadataStep(
                transform({ found, input }, (given) => ({
                    actorType: ActorKind.Customer,
                    authIdentityId: given.input.authIdentityId,
                    value: given.found.customerId,
                })),
            );
        });
        const newId = when(
            'there-is-no-account',
            { found },
            (given) => given.found.customerId === null,
        ).then(() => {
            countNewAccount({ visitor: input.visitor });
            return makeAccount(
                transform({ input }, ({ input: given }) => ({
                    ...given,
                    phone: '',
                })),
            );
        });
        const customerId = transform(
            { found, newId },
            (given) => given.found.customerId ?? given.newId ?? '',
        );
        keepProfile(
            transform({ customerId, input }, (given) => ({
                customerId: given.customerId,
                email: given.input.email,
                isProven: given.input.way !== SignInWay.Password,
            })),
        );
        when(
            'the-account-is-new',
            { newId },
            (given) => given.newId !== undefined,
        ).then(() => {
            queueMessage(
                transform({ customerId, input }, (given) => ({
                    key: `account:${MessageKind.AccountCreated}:${given.customerId}`,
                    kind: MessageKind.AccountCreated,
                    subject: {
                        id: given.customerId,
                        type: ActorKind.Customer,
                    },
                    values: { firstName: given.input.firstName },
                })),
            );
        });
        noteSignInStep(customerId);
        const session = startSession({
            customerId,
            staySignedIn: input.staySignedIn,
        });
        return new WorkflowResponse(
            transform({ newId, session }, (given) => ({
                ...given.session,
                newAccount: given.newId !== undefined,
            })),
        );
    },
);
