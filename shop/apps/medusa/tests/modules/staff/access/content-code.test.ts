import type { AuthContext, MedusaRequest } from '@medusajs/framework/http';
import { MedusaError, Modules } from '@medusajs/framework/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    exchangeContentCode,
    makeContentCode,
    readContentPerson,
} from '~/modules/staff/access/content-code';

const { requireStaff } = vi.hoisted(() => ({ requireStaff: vi.fn() }));

vi.mock('~/modules/staff/access/require-staff', () => ({
    requireStaff,
}));

const STATE = 's'.repeat(43);
const SESSION = 'session-of-this-browser';
const UNAUTHORIZED = { type: MedusaError.Types.UNAUTHORIZED };
const OWNER: AuthContext = {
    actor_id: 'user_owner',
    actor_type: 'user',
    app_metadata: {},
    auth_identity_id: 'authid_owner',
    iat: 1_800_000_000,
    user_metadata: {},
};

const kept = new Map<string, { data: object; until: number }>();
const sessions = new Map<string, { auth_context: AuthContext }>();
let line: Promise<unknown> = Promise.resolve();

const services: Readonly<Record<string, object>> = {
    [Modules.CACHING]: {
        clear: async ({ key }: { key: string }) => void kept.delete(key),
        get: async ({ key }: { key: string }) => {
            const found = kept.get(key);
            return found && found.until > Date.now() ? found.data : null;
        },
        set: async (entry: { data: object; key: string; ttl: number }) =>
            void kept.set(entry.key, {
                data: entry.data,
                until: Date.now() + entry.ttl * 1000,
            }),
    },
    [Modules.LOCKING]: {
        execute: (_key: string, work: () => Promise<unknown>) => {
            line = line.then(work);
            return line;
        },
    },
};

function requestOf(sessionID = SESSION): MedusaRequest {
    return {
        scope: { resolve: (name: string) => services[name] },
        session: sessions.get(sessionID),
        sessionID,
        sessionStore: {
            get: (id: string, answer: (fault: null, found: unknown) => void) =>
                answer(null, sessions.get(id) ?? null),
        },
    } as unknown as MedusaRequest;
}

function exchange(code: string, state = STATE): Promise<string> {
    return exchangeContentCode(requestOf('of-the-site'), { code, state });
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    kept.clear();
    sessions.clear();
    sessions.set(SESSION, { auth_context: OWNER });
    requireStaff
        .mockReset()
        .mockImplementation(
            async (_scope: unknown, { actor_id }: AuthContext) => ({
                userId: actor_id,
            }),
        );
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a code for the content admin', () => {
    it('gives a handle that names the person', async () => {
        const handle = await exchange(
            await makeContentCode(requestOf(), STATE),
        );
        expect(handle).toMatch(/^[\w-]{43}$/);
        expect(await readContentPerson(requestOf('x'), handle)).toEqual({
            userId: 'user_owner',
        });
    });

    it('works once, also for ten tries at the same moment', async () => {
        const code = await makeContentCode(requestOf(), STATE);
        const tries = await Promise.allSettled(
            Array.from({ length: 10 }, () => exchange(code)),
        );
        expect(
            tries.filter(({ status }) => status === 'fulfilled'),
        ).toHaveLength(1);
    });

    it('works for 60 seconds', async () => {
        const code = await makeContentCode(requestOf(), STATE);
        vi.advanceTimersByTime(60_000);
        await expect(exchange(code)).rejects.toMatchObject(UNAUTHORIZED);
    });

    it('works only with its own state, and is used up by a wrong one', async () => {
        const code = await makeContentCode(requestOf(), STATE);
        for (const state of ['t'.repeat(43), STATE]) {
            await expect(exchange(code, state)).rejects.toMatchObject(
                UNAUTHORIZED,
            );
        }
    });

    it('is not made without a session', async () => {
        await expect(
            makeContentCode(requestOf('of-nobody'), STATE),
        ).rejects.toMatchObject(UNAUTHORIZED);
    });

    it('is not kept as it is', async () => {
        const code = await makeContentCode(requestOf(), STATE);
        expect(JSON.stringify([...kept])).not.toContain(code);
    });
});

describe('a handle', () => {
    async function makeHandle(): Promise<string> {
        return exchange(await makeContentCode(requestOf(), STATE));
    }

    async function refused(handle: string): Promise<void> {
        await expect(
            readContentPerson(requestOf('x'), handle),
        ).rejects.toMatchObject(UNAUTHORIZED);
    }

    it('stops when the person signs out at Medusa', async () => {
        const handle = await makeHandle();
        sessions.delete(SESSION);
        await refused(handle);
    });

    it('stops when another person signs in in the same browser', async () => {
        const handle = await makeHandle();
        sessions.set(SESSION, {
            auth_context: { ...OWNER, actor_id: 'user_other' },
        });
        await refused(handle);
    });

    it('asks the one check of staff every time', async () => {
        const handle = await makeHandle();
        requireStaff.mockRejectedValue(
            new MedusaError(MedusaError.Types.UNAUTHORIZED, 'Unauthorized'),
        );
        await refused(handle);
    });

    it('is refused when it is made up', async () => {
        await refused('h'.repeat(43));
    });
});
