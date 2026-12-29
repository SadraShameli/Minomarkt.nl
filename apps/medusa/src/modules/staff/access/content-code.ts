import { createHash, randomBytes } from 'node:crypto';

import type { MedusaRequest } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ContentPlace } from '@minomarkt/shared/values/content-place';
import * as z from 'zod';

import { asError } from '~/lib/as-error';
import { isSameSecret } from '~/lib/same-secret';
import { throwUnauthorized } from '~/lib/session';

import { requireStaff } from './require-staff';

const SECRET_BYTES = 32;
const CODE_WORKS_FOR = 60;
const HANDLE_WORKS_FOR = 10 * 60 * 60;
const WAIT_SECONDS = 2;
const TAG = 'content-sign-in';

const Kind = { Code: 'content-code', Handle: 'content-handle' } as const;

type Kind = (typeof Kind)[keyof typeof Kind];

export const ContentState = z.string().regex(/^[\w-]{43}$/);

const Session = z.object({
    place: z.enum(ContentPlace).default(ContentPlace.Shop),
    sessionId: z.string(),
    userId: z.string(),
});

const KeptCode = Session.extend({ state: ContentState });

const StoredSession = z.object({
    auth_context: z.looseObject({
        actor_id: z.string(),
        actor_type: z.string(),
        app_metadata: z.record(z.string(), z.unknown()),
        auth_identity_id: z.string(),
        user_metadata: z.record(z.string(), z.unknown()),
    }),
});

type Session = z.infer<typeof Session>;

type FromBrowser = MedusaRequest & { readonly sessionID?: string };

type WithSessions = MedusaRequest & {
    readonly sessionStore?: {
        readonly get: (
            id: string,
            answer: (fault: unknown, session?: unknown) => void,
        ) => void;
    };
};

function newSecret(): string {
    return randomBytes(SECRET_BYTES).toString('base64url');
}

function keyOf(kind: Kind, secret: string): string {
    return `${kind}:${createHash('sha256').update(secret).digest('hex')}`;
}

function keep(
    scope: MedusaContainer,
    key: string,
    data: Session,
    ttl: number,
): Promise<void> {
    return scope.resolve(Modules.CACHING).set({ data, key, tags: [TAG], ttl });
}

function readSession(
    { sessionStore }: WithSessions,
    id: string,
): Promise<unknown> {
    return new Promise((resolve, reject) => {
        if (!sessionStore) {
            reject(new Error('Medusa keeps no sessions'));
            return;
        }
        sessionStore.get(id, (fault, session) =>
            fault ? reject(asError(fault)) : resolve(session),
        );
    });
}

async function personOf(
    request: MedusaRequest,
    { sessionId, userId }: Pick<Session, 'sessionId' | 'userId'>,
): Promise<StaffPerson> {
    const session = StoredSession.safeParse(
        await readSession(request, sessionId),
    );
    if (!session.success || session.data.auth_context.actor_id !== userId) {
        throwUnauthorized();
    }
    return requireStaff(request.scope, session.data.auth_context);
}

export async function makeContentCode(
    { scope, session, sessionID }: FromBrowser,
    { place, state }: Pick<z.infer<typeof KeptCode>, 'place' | 'state'>,
): Promise<string> {
    const signedIn = StoredSession.safeParse(session);
    if (!signedIn.success || !sessionID) {
        throwUnauthorized();
    }
    const code = newSecret();
    const kept: z.infer<typeof KeptCode> = {
        place,
        sessionId: sessionID,
        state,
        userId: signedIn.data.auth_context.actor_id,
    };
    await keep(scope, keyOf(Kind.Code, code), kept, CODE_WORKS_FOR);
    return code;
}

export async function exchangeContentCode(
    request: MedusaRequest,
    {
        code,
        place,
        state,
    }: { readonly code: string } & Pick<
        z.infer<typeof KeptCode>,
        'place' | 'state'
    >,
): Promise<string> {
    const { scope } = request;
    const cache = scope.resolve(Modules.CACHING);
    const key = keyOf(Kind.Code, code);
    const taken = await scope.resolve(Modules.LOCKING).execute(
        key,
        async () => {
            const kept = KeptCode.safeParse(await cache.get({ key }));
            await cache.clear({ key });
            return kept.data ?? null;
        },
        { timeout: WAIT_SECONDS },
    );
    if (taken?.place !== place || !isSameSecret(state, taken.state)) {
        throwUnauthorized();
    }
    await personOf(request, taken);
    const handle = newSecret();
    const { sessionId, userId } = taken;
    await keep(
        scope,
        keyOf(Kind.Handle, handle),
        { place, sessionId, userId },
        HANDLE_WORKS_FOR,
    );
    return handle;
}

export async function readContentPerson(
    request: MedusaRequest,
    { handle, place }: { readonly handle: string } & Pick<Session, 'place'>,
): Promise<StaffPerson> {
    const kept = Session.safeParse(
        await request.scope
            .resolve(Modules.CACHING)
            .get({ key: keyOf(Kind.Handle, handle) }),
    );
    return kept.data?.place === place
        ? personOf(request, kept.data)
        : throwUnauthorized();
}
