import type {
    AuthIdentityDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    deleteAuthIdentityStep,
    setAuthAppMetadataStep,
    validateAuthCallbackWorkflow,
} from '@medusajs/medusa/core-flows';
import { captureError } from '@minomarkt/observability/logger';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type {
    GoogleFinished,
    GoogleFinishInput,
    GoogleStart,
    GoogleStartInput,
    SignedInWithProof,
} from '@minomarkt/shared/shapes/sign-in';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    AccountPlace,
    ActorKind,
    GooglePurpose,
    SignInWay,
} from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { throwUnauthorized } from '~/lib/session';

import { readContact } from './contact';
import { cleanAddress, underAddressLocks } from './email-address';
import { finishSignIn, type FinishSignInInput } from './finish-sign-in';
import { GOOGLE_PROVIDER } from './move-identities';
import {
    customerIdOf,
    isOfProvider,
    readIdentitiesOf,
} from './password-identity';

const STATE_COUNTS_SECONDS = 20 * 60;
const NOT_VERIFIED = 'Email not verified';

const KeptState = z.object({
    customerId: z.string().nullable(),
    language: StoredLocale,
    purpose: z.enum(GooglePurpose),
    returnTo: z.enum(AccountPlace),
});
type KeptState = z.infer<typeof KeptState>;

const GooglePerson = z.object({
    email: z.string().min(1),
    family_name: z.string().nullish(),
    given_name: z.string().nullish(),
});

interface StartOfGoogle extends GoogleStartInput {
    readonly customerId: string | null;
    readonly language: Locale;
}

interface ReturnOfGoogle extends GoogleFinishInput {
    readonly customerId: string | null;
    readonly visitor: string | null;
}

interface GoogleOfCustomer {
    readonly authIdentityId: string;
    readonly customerId: string;
    readonly otherIds: string[];
}

function keyOf(state: string): string {
    return `google-sign-in:${state}`;
}

function requireLeave(): void {
    if (!mayLeave(OutsideService.GoogleSignIn)) {
        throwProblem(ProblemCode.SignInFailed, {});
    }
}

export async function startGoogle(
    scope: MedusaContainer,
    { customerId, language, purpose, returnTo }: StartOfGoogle,
): Promise<GoogleStart> {
    if (purpose === GooglePurpose.Connect && customerId === null) {
        throwUnauthorized();
    }
    requireLeave();
    const { error, location } = await scope
        .resolve(Modules.AUTH)
        .authenticate(GOOGLE_PROVIDER, {});
    const state = location ? new URL(location).searchParams.get('state') : null;
    if (!location || !state) {
        captureError(
            new Error('Google sign-in did not start', { cause: error }),
        );
        return throwProblem(ProblemCode.SignInFailed, {});
    }
    const kept: KeptState = { customerId, language, purpose, returnTo };
    await scope.resolve(Modules.CACHING).set({
        data: kept,
        key: keyOf(state),
        tags: [],
        ttl: STATE_COUNTS_SECONDS,
    });
    return { address: location, state };
}

async function takeState(
    scope: MedusaContainer,
    state: string,
): Promise<KeptState> {
    const cache = scope.resolve(Modules.CACHING);
    const key = keyOf(state);
    const kept = KeptState.safeParse(await cache.get({ key }));
    if (!kept.success) {
        return throwProblem(ProblemCode.SignInFailed, {});
    }
    await cache.clear({ key });
    return kept.data;
}

async function readGoogleIdentity(
    scope: MedusaContainer,
    { code, state }: GoogleFinishInput,
): Promise<AuthIdentityDTO> {
    requireLeave();
    const { result } = await validateAuthCallbackWorkflow(scope).run({
        input: {
            actor_type: ActorKind.Customer,
            auth_data: { query: { code: encodeURIComponent(code), state } },
            auth_provider: GOOGLE_PROVIDER,
        },
    });
    const { authIdentity, error, success } = result;
    if (success && authIdentity) {
        return authIdentity;
    }
    if (error?.startsWith(NOT_VERIFIED)) {
        return throwProblem(ProblemCode.GoogleUnconfirmed, {});
    }
    captureError(new Error('Google sign-in did not finish'));
    return throwProblem(ProblemCode.SignInFailed, {});
}

const signIn = createWorkflow(
    'sign-in-with-google',
    (input: WorkflowData<FinishSignInInput>) =>
        new WorkflowResponse(finishSignIn.runAsStep({ input })),
);

async function forgetUnlinked(
    scope: MedusaContainer,
    id: string,
): Promise<void> {
    const auth = scope.resolve(Modules.AUTH);
    const { app_metadata } = await auth.retrieveAuthIdentity(id);
    if (!Object.values(app_metadata ?? {}).some(Boolean)) {
        await auth.deleteAuthIdentities([id]);
    }
}

export async function signInWithGoogle(
    scope: MedusaContainer,
    { app_metadata, id, provider_identities }: AuthIdentityDTO,
    visitor: string | null,
    language: Locale,
): Promise<SignedInWithProof> {
    const person = GooglePerson.safeParse(
        provider_identities?.find(
            ({ provider }) => provider === GOOGLE_PROVIDER,
        )?.user_metadata,
    );
    if (!person.success && customerIdOf(app_metadata) === null) {
        return throwProblem(ProblemCode.GoogleUnconfirmed, {});
    }
    const email = cleanAddress(person.data?.email);
    return underAddressLocks(scope, [email], async () => {
        try {
            const { result } = await signIn(scope).run({
                input: {
                    authIdentityId: id,
                    email,
                    firstName: person.data?.given_name ?? '',
                    language,
                    lastName: person.data?.family_name ?? '',
                    staySignedIn: false,
                    visitor,
                    way: SignInWay.Google,
                },
            });
            return result;
        } catch (error) {
            await forgetUnlinked(scope, id).catch(captureError);
            throw error;
        }
    });
}

const connect = createWorkflow(
    'connect-google',
    (input: WorkflowData<GoogleOfCustomer>) => {
        deleteAuthIdentityStep({ id: input.otherIds });
        setAuthAppMetadataStep({
            actorType: ActorKind.Customer,
            authIdentityId: input.authIdentityId,
            value: input.customerId,
        });
        return new WorkflowResponse(input.authIdentityId);
    },
);

const disconnect = createWorkflow(
    'disconnect-google',
    (input: WorkflowData<{ readonly ids: string[] }>) => {
        deleteAuthIdentityStep({ id: input.ids });
        return new WorkflowResponse(input.ids);
    },
);

async function readGoogleIds(
    scope: MedusaContainer,
    customerId: string,
): Promise<string[]> {
    return (await readIdentitiesOf(scope, customerId))
        .filter((identity) => isOfProvider(identity, GOOGLE_PROVIDER))
        .map(({ id }) => id);
}

export async function connectGoogle(
    scope: MedusaContainer,
    { app_metadata, id }: AuthIdentityDTO,
    customerId: string,
): Promise<void> {
    const linkedId = customerIdOf(app_metadata);
    if (linkedId === customerId) {
        return;
    }
    if (linkedId !== null) {
        throwProblem(ProblemCode.GoogleInUse, {});
    }
    const { email } = await readContact(scope, customerId);
    await underAddressLocks(scope, [email], async () => {
        const otherIds = await readGoogleIds(scope, customerId);
        await connect(scope).run({
            input: { authIdentityId: id, customerId, otherIds },
        });
    });
}

export async function disconnectGoogle(
    scope: MedusaContainer,
    customerId: string,
): Promise<void> {
    const { email } = await readContact(scope, customerId);
    await underAddressLocks(scope, [email], async () => {
        const ids = await readGoogleIds(scope, customerId);
        if (ids.length > 0) {
            await disconnect(scope).run({ input: { ids } });
        }
    });
}

export async function finishGoogle(
    scope: MedusaContainer,
    { customerId, visitor, ...returned }: ReturnOfGoogle,
): Promise<GoogleFinished> {
    const kept = await takeState(scope, returned.state);
    const { purpose, returnTo } = kept;
    if (purpose === GooglePurpose.SignIn) {
        const identity = await readGoogleIdentity(scope, returned);
        const signedIn = await signInWithGoogle(
            scope,
            identity,
            visitor,
            kept.language,
        );
        return { ...signedIn, purpose, returnTo };
    }
    if (customerId === null || customerId !== kept.customerId) {
        return throwProblem(ProblemCode.SignInFailed, {});
    }
    const identity = await readGoogleIdentity(scope, returned);
    await connectGoogle(scope, identity, customerId);
    return { purpose, returnTo };
}
