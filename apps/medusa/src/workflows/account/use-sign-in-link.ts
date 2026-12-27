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

import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { OpenLink, PeopleService } from '~/modules/people/service';

import { readTarget } from './ask-sign-in-link.ts';
import { claimOrders } from './claim-orders.ts';
import { codeForNewPassword, confirmAddress } from './confirmed-address.ts';
import { readContactOfLink } from './contact.ts';
import { startSession } from './customer-token.ts';
import { cleanAddress, underAddressLocks } from './email-address.ts';
import { findCustomerId, finishSignIn } from './finish-sign-in.ts';
import { SIGN_IN_LINK_PROVIDER } from './move-identities.ts';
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
        case LinkKind.SetPassword: {
            return view;
        }
        case LinkKind.EmailUndo: {
            return { ...view, email: null };
        }
        case LinkKind.Privacy: {
            return {
                ...view,
                email: null,
                privacyKind: await readPrivacyKind(scope, subject),
            };
        }
        case LinkKind.Newsletter:
        case LinkKind.ShopMailbox:
        case LinkKind.StockAlert: {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
    }
}

export const findLinkIdentity = createStep(
    'find-identity-of-link',
    async (email: string, { container }) => {
        const auth = container.resolve(Modules.AUTH);
        const way = {
            entity_id: cleanAddress(email),
            provider: SIGN_IN_LINK_PROVIDER,
        };
        const [known] = await auth.listAuthIdentities(
            { provider_identities: way },
            { take: 1 },
        );
        const { id } =
            known ??
            (await auth.createAuthIdentities({ provider_identities: [way] }));
        return new StepResponse(id, known ? null : id);
    },
    async (madeId, { container }) => {
        if (madeId) {
            await container
                .resolve(Modules.AUTH)
                .deleteAuthIdentities([madeId]);
        }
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

const confirmByClaimLink = createWorkflow(
    'use-claim-link',
    (input: WorkflowData<ProvenAddress>) => {
        useOneTimeLink({ code: input.code, kind: LinkKind.ClaimOrders });
        const { customerId, email } = input;
        const confirmed = confirmAddress({
            customerId,
            email,
            previousEmail: null,
        });
        const passwordCode = codeForNewPassword(
            { customerId, email },
            confirmed,
        );
        const session = startSession({
            customerId,
            staySignedIn: false,
        });
        return new WorkflowResponse({ passwordCode, session });
    },
);

async function countAddedOrders(
    scope: MedusaContainer,
    customerId: string,
    key: string,
): Promise<number> {
    try {
        const claimed = await claimOrders(scope, { customerId, key });
        return claimed.linkSent ? 0 : claimed.orders;
    } catch (error) {
        captureException(error);
        return 0;
    }
}

async function useClaimLink(
    scope: MedusaContainer,
    code: string,
    link: OpenLink,
): Promise<SignedInByLink> {
    const { customerId, result } = await underAddressLocks(
        scope,
        [cleanAddress(link.target)],
        async () => {
            const { customerId: ownerId, email } = await readContactOfLink(
                scope,
                link,
            );
            const { result: session } = await confirmByClaimLink(scope).run({
                input: { code, customerId: ownerId, email },
            });
            return { customerId: ownerId, result: session };
        },
    );
    return {
        ...result.session,
        addedOrders: await countAddedOrders(scope, customerId, link.id),
        newAccount: false,
        passwordCode: result.passwordCode,
        returnTo: AccountPlace.Dashboard,
    };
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
    return {
        ...result,
        addedOrders: 0,
        returnTo,
    };
}
