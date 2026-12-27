import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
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
import { countAccountMail } from './allow-mail.ts';
import { noteConfirmedAddress } from './confirmed-address.ts';
import {
    type AccountContact,
    readContact,
    readContactOfLink,
} from './contact.ts';
import { endSessions, startSession } from './customer-token.ts';
import { cleanAddress, underAddressLocks } from './email-address.ts';
import {
    endOpenLinks,
    makeOneTimeLink,
    useOneTimeLink,
} from './one-time-links.ts';
import {
    dropLoosePasswordsStep,
    findPassword,
    requireNewPassword,
    savePassword,
} from './password-identity.ts';
import { dropWays } from './unproven-ways.ts';

interface NewPassword {
    readonly account: AccountContact;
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

const sendPasswordLink = createWorkflow(
    'ask-password-link',
    (account: WorkflowData<AccountContact>) => {
        countAccountMail(MessageKind.PasswordReset);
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
            kinds: [LinkKind.SetPassword],
            since: null,
            subjects: [account.customerId],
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
        dropLoosePasswordsStep(input.account.email);
        dropWays(input.account.email);
        noteConfirmedAddress(
            transform({ input }, ({ input: { account } }) => ({
                customerId: account.customerId,
                email: account.email,
            })),
        );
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
    const link = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .lookAtLink({ code });
    if (link.kind !== LinkKind.SetPassword) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    return underAddressLocks(scope, [cleanAddress(link.target)], async () => {
        const account = await readContactOfLink(scope, link);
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
    { customerId, email }: Pick<AccountContact, 'customerId' | 'email'>,
    typed: string,
): Promise<void> {
    const right = await findPassword(scope, email, typed);
    if (right?.customerId !== customerId) {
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
