import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    ChangePasswordInput,
    Session,
    SetPasswordInput,
} from '@minomarkt/shared/shapes/sign-in';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, LinkKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../lib/problem.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { raiseAlert } from '../messages/raise-alert.ts';
import { endSessions, startSession } from './customer-token.ts';
import { cleanAddress, underAddressLocks } from './email-address.ts';
import {
    endOpenLinks,
    makeOneTimeLink,
    useOneTimeLink,
} from './one-time-links.ts';
import {
    requireNewPassword,
    requirePassword,
    savePassword,
} from './password-identity.ts';

interface Account {
    readonly customerId: string;
    readonly email: string;
    readonly firstName: string;
    readonly name: string;
}

interface NewPassword {
    readonly account: Account;
    readonly password: string;
    readonly staySignedIn: boolean;
}

interface PasswordByLink extends Omit<NewPassword, 'staySignedIn'> {
    readonly code: string;
}

interface AskedChange extends ChangePasswordInput {
    readonly customerId: string;
    readonly staySignedIn: boolean;
}

export async function readContact(
    scope: MedusaContainer,
    customerId: string,
): Promise<Account> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ has_account: true, id: customerId }, { take: 1 });
    if (!customer) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { email, first_name, last_name } = customer;
    return {
        customerId,
        email: cleanAddress(email),
        firstName: first_name ?? '',
        name: [first_name, last_name].filter(Boolean).join(' '),
    };
}

const sendPasswordLink = createWorkflow(
    'ask-password-link',
    (account: WorkflowData<Account>) => {
        const link = makeOneTimeLink({
            kind: LinkKind.SetPassword,
            subject: account.customerId,
            target: account.email,
        });
        queueMessage(
            transform({ account, link }, ({ account: given, link: made }) => ({
                key: `account:${MessageKind.PasswordReset}:${made.id}`,
                kind: MessageKind.PasswordReset,
                subject: { id: given.customerId, type: ActorKind.Customer },
                values: {
                    address: made.address,
                    expiresAt: made.expiresAt,
                    firstName: given.firstName,
                },
            })),
        );
        return new WorkflowResponse(link.id);
    },
);

export async function askPasswordLink(
    scope: MedusaContainer,
    typed: string,
): Promise<void> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { email: cleanAddress(typed), has_account: true },
            { select: ['id'], take: 1 },
        );
    if (customer) {
        await sendPasswordLink(scope).run({
            input: await readContact(scope, customer.id),
        });
    }
}

const confirmByPasswordLink = createStep(
    'confirm-address-by-password-link',
    async ({ customerId, email }: Account, { container }) => {
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { confirmed_email: email });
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

function replacePassword(
    input: WorkflowData<NewPassword>,
): WorkflowData<Session> {
    savePassword(
        transform({ input }, ({ input: { account, password } }) => ({
            customerId: account.customerId,
            email: account.email,
            password,
        })),
    );
    endOpenLinks(
        transform({ input }, ({ input: { account } }) => ({
            customerId: account.customerId,
            kinds: [LinkKind.SetPassword],
            since: null,
        })),
    );
    endSessions(input.account.customerId);
    queueMessage(
        transform({ input }, ({ input: { account } }) => ({
            key: `account:${MessageKind.PasswordChanged}:${randomUUID()}`,
            kind: MessageKind.PasswordChanged,
            subject: { id: account.customerId, type: ActorKind.Customer },
            values: { firstName: account.firstName },
        })),
    );
    return startSession({
        customerId: input.account.customerId,
        staySignedIn: input.staySignedIn,
    });
}

const setByLink = createWorkflow(
    'set-password',
    (input: WorkflowData<PasswordByLink>) => {
        const link = useOneTimeLink({
            code: input.code,
            kind: LinkKind.SetPassword,
        });
        confirmByPasswordLink(input.account);
        const session = replacePassword(
            transform({ input }, ({ input: { account, password } }) => ({
                account,
                password,
                staySignedIn: false,
            })),
        );
        const alert = transform(
            { input, link },
            ({ input: { account }, link: { id } }) => ({
                subject: {
                    event: id,
                    id: account.customerId,
                    type: ActorKind.Customer,
                },
                values: {
                    account: ActorKind.Customer,
                    accountId: account.customerId,
                    changedAt: new Date().toISOString(),
                    email: account.email,
                    name: account.name,
                },
            }),
        );
        raiseAlert(AlertKind.PasswordChanged, alert.subject, alert.values);
        return new WorkflowResponse(session);
    },
);

export async function setPassword(
    scope: MedusaContainer,
    { code, password: typed }: SetPasswordInput,
): Promise<Session> {
    const password = requireNewPassword(typed);
    const { kind, subject, target } = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .lookAtLink({ code });
    if (kind !== LinkKind.SetPassword || subject === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    return underAddressLocks(scope, [cleanAddress(target)], async () => {
        const account = await readContact(scope, subject);
        if (account.email !== cleanAddress(target)) {
            throwProblem(ProblemCode.LinkUnknown, {});
        }
        const { result } = await setByLink(scope).run({
            input: { account, code, password },
        });
        return result;
    });
}

const changeOwnPassword = createWorkflow(
    'change-password',
    (input: WorkflowData<NewPassword>) =>
        new WorkflowResponse(replacePassword(input)),
);

export async function requireOwnPassword(
    scope: MedusaContainer,
    { customerId, email }: Pick<Account, 'customerId' | 'email'>,
    typed: string,
): Promise<void> {
    const right = await requirePassword(scope, email, typed);
    if (right.customerId !== customerId) {
        throwProblem(ProblemCode.WrongPassword, {});
    }
}

export async function changePassword(
    scope: MedusaContainer,
    { currentPassword, customerId, password: typed, staySignedIn }: AskedChange,
): Promise<Session> {
    const password = requireNewPassword(typed);
    const { email } = await readContact(scope, customerId);
    return underAddressLocks(scope, [email], async () => {
        const account = await readContact(scope, customerId);
        await requireOwnPassword(scope, account, currentPassword);
        const { result } = await changeOwnPassword(scope).run({
            input: { account, password, staySignedIn },
        });
        return result;
    });
}
