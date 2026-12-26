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
import {
    AccountPlace,
    type LinkView,
    type SignedInByLink,
} from '@minomarkt/shared/shapes/sign-in';
import { LinkKind, SignInWay } from '@minomarkt/shared/values/people';
import { captureException } from '@sentry/bun';

import { throwProblem } from '../../lib/problem.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type {
    OpenLink,
    PeopleService,
} from '../../modules/people/service.ts';
import { SIGN_IN_LINK_PROVIDER } from '../../modules/sign-in-link/service.ts';
import { readTarget } from './ask-sign-in-link.ts';
import { claimOrders } from './claim-orders.ts';
import { startSession } from './customer-token.ts';
import { cleanAddress, underAddressLocks } from './email-address.ts';
import { findCustomerId, finishSignIn } from './finish-sign-in.ts';
import { useOneTimeLink } from './one-time-links.ts';

interface LinkToUse {
    readonly code: string;
    readonly visitor: string | null;
}

interface SignInByLink extends LinkToUse {
    readonly email: string;
}

interface ProvenAddress {
    readonly code: string;
    readonly customerId: string;
    readonly email: string;
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function readPrivacyKind(
    scope: MedusaContainer,
    requestId: string | null,
): Promise<LinkView['privacyKind']> {
    const [request] = await peopleOf(scope).listPrivacyRequests(
        { id: requestId ?? '' },
        { take: 1 },
    );
    return request?.kind ?? throwProblem(ProblemCode.LinkUnknown, {});
}

export async function lookAtAccountLink(
    scope: MedusaContainer,
    code: string,
): Promise<LinkView> {
    const { kind, subject, target } = await peopleOf(scope).lookAtLink({
        code,
    });
    const view: LinkView = {
        email: target,
        kind,
        newAccount: false,
        privacyKind: null,
    };
    switch (kind) {
        case LinkKind.SignIn: {
            const email =
                readTarget(target)?.email ??
                throwProblem(ProblemCode.LinkUnknown, {});
            const customerId = await findCustomerId(scope, email);
            return { ...view, email, newAccount: customerId === null };
        }
        case LinkKind.ClaimOrders:
        case LinkKind.EmailChange:
        case LinkKind.SetPassword:
            return view;
        case LinkKind.EmailUndo:
            return { ...view, email: null };
        case LinkKind.Privacy:
            return {
                ...view,
                email: null,
                privacyKind: await readPrivacyKind(scope, subject),
            };
        case LinkKind.Newsletter:
        case LinkKind.ShopMailbox:
        case LinkKind.StockAlert:
            return throwProblem(ProblemCode.LinkUnknown, {});
    }
}

export const findLinkIdentity = createStep(
    'find-identity-of-link',
    async (email: string, { container }) => {
        const { authIdentity } = await container
            .resolve(Modules.AUTH)
            .register(SIGN_IN_LINK_PROVIDER, { body: { email } });
        if (!authIdentity) {
            throw new Error('An address got no identity for its link.');
        }
        return new StepResponse(authIdentity.id);
    },
);

const signInByLink = createWorkflow(
    'use-sign-in-link',
    (input: WorkflowData<SignInByLink>) => {
        useOneTimeLink({ code: input.code, kind: LinkKind.SignIn });
        const authIdentityId = findLinkIdentity(input.email);
        const signedIn = finishSignIn.runAsStep({
            input: transform({ authIdentityId, input }, (given) => ({
                authIdentityId: given.authIdentityId,
                email: given.input.email,
                firstName: '',
                lastName: '',
                staySignedIn: false,
                visitor: given.input.visitor,
                way: SignInWay.Link,
            })),
        });
        return new WorkflowResponse(signedIn);
    },
);

const confirmAddressStep = createStep(
    'confirm-own-address',
    async ({ customerId, email }: ProvenAddress, { container }) => {
        const [customer] = await container
            .resolve(Modules.CUSTOMER)
            .listCustomers(
                { has_account: true, id: customerId },
                { select: ['id', 'email'], take: 1 },
            );
        if (!customer || cleanAddress(customer.email) !== email) {
            throwProblem(ProblemCode.LinkUnknown, {});
        }
        const before = await peopleOf(container).changeProfile(customerId, {
            confirmed_email: email,
        });
        return new StepResponse(undefined, {
            confirmedEmail: before.confirmed_email,
            customerId,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await peopleOf(container).changeProfile(undo.customerId, {
                confirmed_email: undo.confirmedEmail,
            });
        }
    },
);

const confirmByClaimLink = createWorkflow(
    'use-claim-link',
    (input: WorkflowData<ProvenAddress>) => {
        useOneTimeLink({ code: input.code, kind: LinkKind.ClaimOrders });
        confirmAddressStep(input);
        return new WorkflowResponse(
            startSession({ customerId: input.customerId, staySignedIn: false }),
        );
    },
);

async function useClaimLink(
    scope: MedusaContainer,
    code: string,
    { id, subject, target }: OpenLink,
): Promise<SignedInByLink> {
    const email = cleanAddress(target);
    const customerId = subject ?? throwProblem(ProblemCode.LinkUnknown, {});
    const { result } = await underAddressLocks(scope, [email], () =>
        confirmByClaimLink(scope).run({ input: { code, customerId, email } }),
    );
    try {
        await claimOrders(scope, { customerId, key: id });
    } catch (error) {
        captureException(error);
    }
    return { ...result, newAccount: false, returnTo: AccountPlace.Dashboard };
}

export async function useAccountLink(
    scope: MedusaContainer,
    { code, visitor }: LinkToUse,
): Promise<SignedInByLink> {
    const link = await peopleOf(scope).lookAtLink({ code });
    if (link.kind === LinkKind.ClaimOrders) {
        return useClaimLink(scope, code, link);
    }
    const target =
        link.kind === LinkKind.SignIn ? readTarget(link.target) : null;
    if (target === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    const { email, returnTo } = target;
    const { result } = await underAddressLocks(scope, [email], () =>
        signInByLink(scope).run({ input: { code, email, visitor } }),
    );
    return { ...result, returnTo };
}
