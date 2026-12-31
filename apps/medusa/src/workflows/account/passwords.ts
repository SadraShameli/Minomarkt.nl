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
import type { Locale } from '@minomarkt/shared/values/locale';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, LinkKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { queueMessage } from '~/workflows/messages/queue-message';
import { raiseAlert } from '~/workflows/messages/raise-alert';

import { countAccountMail } from './allow-mail';
import { confirmAddress } from './confirmed-address';
import { type AccountContact, readContact, readContactOfLink } from './contact';
import { endSessions, startSession } from './customer-token';
import { cleanAddress, underAddressLocks } from './email-address';
import { mailLink } from './mail-link';
import { endOpenLinks, useOneTimeLink } from './one-time-links';
import {
    findPassword,
    requireNewPassword,
    savePassword,
} from './password-identity';

interface NewPassword {
    readonly language: Locale;
    readonly account: AccountContact;
    readonly password: string;
    readonly staySignedIn: boolean;
}

interface PasswordByLink extends Omit<NewPassword, 'staySignedIn'> {
    readonly code: string;
}

interface AskedChange extends ChangePasswordInput {
    readonly language: Locale;
    readonly customerId: string;
    readonly staySignedIn: boolean;
}

interface AskedPasswordLink extends AccountContact {
    readonly language: Locale;
}

const sendPasswordLink = createWorkflow(
    'ask-password-link',
    (account: WorkflowData<AskedPasswordLink>) => {
        countAccountMail(MessageKind.PasswordReset);
        return new WorkflowResponse(
            mailLink(
                transform({ account }, ({ account: given }) => ({
                    customerId: given.customerId,
                    kind: MessageKind.PasswordReset,
                    language: given.language,
                    link: {
                        kind: LinkKind.SetPassword,
                        subject: given.customerId,
                        target: given.email,
                    },
                    values: { firstName: given.firstName },
                })),
            ),
        );
    },
);

export async function askPasswordLink(
    scope: MedusaContainer,
    typed: string,
    language: Locale,
): Promise<void> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { email: cleanAddress(typed), has_account: true },
            { select: ['id'], take: 1 },
        );
    if (customer) {
        await sendPasswordLink(scope).run({
            input: { ...(await readContact(scope, customer.id)), language },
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
        transform({ input }, ({ input: { account, language } }) => ({
            language,
            key: `account:${MessageKind.PasswordChanged}:${crypto.randomUUID()}`,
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
        confirmAddress(
            transform({ input }, ({ input: { account } }) => ({
                customerId: account.customerId,
                email: account.email,
                previousEmail: null,
            })),
        );
        const session = replacePassword(
            transform({ input }, ({ input: given }) => ({
                account: given.account,
                language: given.language,
                password: given.password,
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
    language: Locale,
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
            input: { account, code, language, password },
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
    {
        currentPassword,
        customerId,
        language,
        password: typed,
        staySignedIn,
    }: AskedChange,
): Promise<Session> {
    const password = requireNewPassword(typed);
    const { email } = await readContact(scope, customerId);
    return underAddressLocks(scope, [email], async () => {
        const account = await readContact(scope, customerId);
        await requireOwnPassword(scope, account, currentPassword);
        const { result } = await changeOwnPassword(scope).run({
            input: { account, language, password, staySignedIn },
        });
        return result;
    });
}
