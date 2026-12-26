import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    giveBackProof,
    judgeRequest,
    makeChallenge,
    noteStart,
} from '../../../src/workflows/requests/judge.ts';

const { captureException, redis, rows, state } = vi.hoisted(() => {
    const kept = new Map<string, { ends: number; value: string }>();
    const read = (key: string) => {
        const row = kept.get(key);
        return row && row.ends > Date.now() ? row.value : null;
    };
    return {
        captureException: vi.fn(),
        rows: kept,
        state: { isSilent: false },
        redis: {
            del: async (key: string) => Number(kept.delete(key)),
            get: async (key: string) => read(key),
            set: async (
                key: string,
                value: number | string,
                _onlyNew: string,
                _ends: string,
                seconds: number,
            ) => {
                if (read(key) !== null) {
                    return null;
                }
                kept.set(key, {
                    ends: Date.now() + seconds * 1000,
                    value: String(value),
                });
                return 'OK';
            },
        },
    };
});

vi.mock('@sentry/bun', () => ({ captureException }));
vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: async (work: (client: typeof redis) => Promise<unknown>) => {
        if (state.isSilent) {
            throw new Error('Connection closed');
        }
        return work(redis);
    },
}));
vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        ALTCHA_SECRET: 'invented-altcha-secret-with-enough-characters',
        PERSON_KEY: 'invented-person-key-with-enough-characters',
    }),
}));

const VISITOR = '192.0.2.1';
const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

const active = expect.objectContaining({ box: RequestBox.Active });
const doubtful = { box: RequestBox.Doubtful, usedProof: null };

function makeInput(changes: Partial<RequestInput> = {}): RequestInput {
    return {
        answers: {
            email: 'gast@example.test',
            message: 'Zijn jullie maandag open?',
            name: 'Invented Guest',
        },
        form: FormKind.Contact,
        page: '/contact/',
        proof: null,
        trap: '',
        ...changes,
    } as RequestInput;
}

async function makeProof(
    change: (
        challenge: Awaited<ReturnType<typeof makeChallenge>>,
    ) => void = () => undefined,
): Promise<string> {
    const challenge = await makeChallenge();
    const solution = await solveChallenge({ challenge, deriveKey });
    change(challenge);
    return btoa(JSON.stringify({ challenge, solution }));
}

function pass(milliseconds: number): void {
    vi.setSystemTime(Date.now() + milliseconds);
}

beforeEach(() => {
    vi.useFakeTimers({
        now: new Date('2027-01-09T12:00:00Z'),
        toFake: ['Date'],
    });
    rows.clear();
    state.isSilent = false;
    captureException.mockClear();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the trap', () => {
    it('is spam, also with a valid proof, and leaves the proof unused', async () => {
        const proof = await makeProof();
        pass(5 * SECOND);
        expect(
            await judgeRequest({
                input: makeInput({ proof, trap: 'https://example.test' }),
                visitor: VISITOR,
            }),
        ).toEqual({ box: RequestBox.Spam, usedProof: null });
        expect(
            await judgeRequest({
                input: makeInput({ proof }),
                visitor: VISITOR,
            }),
        ).toEqual(active);
    });

    it('is not filled in by spaces alone', async () => {
        expect(
            await judgeRequest({
                input: makeInput({ trap: '  ' }),
                visitor: VISITOR,
            }),
        ).toEqual(doubtful);
    });
});

describe('the proof', () => {
    it.each([3 * SECOND, DAY])(
        'counts %i milliseconds after the challenge, also with a link',
        async (age) => {
            const proof = await makeProof();
            pass(age);
            const input = makeInput({ proof });
            Object.assign(input.answers, { message: 'www.example.test' });
            expect(await judgeRequest({ input, visitor: null })).toEqual(
                active,
            );
        },
    );

    it.each([2 * SECOND, DAY + SECOND])(
        'does not count %i milliseconds after the challenge',
        async (age) => {
            const proof = await makeProof();
            pass(age);
            expect(
                await judgeRequest({
                    input: makeInput({ proof }),
                    visitor: VISITOR,
                }),
            ).toEqual(doubtful);
        },
    );

    it('counts once, and again after it was given back', async () => {
        const proof = await makeProof();
        pass(5 * SECOND);
        const judged = { input: makeInput({ proof }), visitor: VISITOR };
        const first = await judgeRequest(judged);
        expect(first).toEqual(active);
        expect(await judgeRequest(judged)).toEqual(doubtful);
        await giveBackProof(first.usedProof ?? '');
        expect(await judgeRequest(judged)).toEqual(active);
    });

    it('counts for one of two requests at the same moment', async () => {
        const proof = await makeProof();
        pass(5 * SECOND);
        const judged = { input: makeInput({ proof }), visitor: null };
        const verdicts = await Promise.all([
            judgeRequest(judged),
            judgeRequest(judged),
        ]);
        expect(verdicts.map(({ box }) => box).toSorted()).toEqual([
            RequestBox.Active,
            RequestBox.Doubtful,
        ]);
    });

    it('does not count with another signature or a changed time', async () => {
        const forged = [
            await makeProof((challenge) => {
                challenge.signature = '0'.repeat(64);
            }),
            await makeProof((challenge) => {
                challenge.parameters.data = { madeAt: 0 };
            }),
        ];
        pass(5 * SECOND);
        for (const proof of forged) {
            expect(
                await judgeRequest({
                    input: makeInput({ proof }),
                    visitor: VISITOR,
                }),
            ).toEqual(doubtful);
        }
    });

    it.each(['', 'no proof', btoa('null'), btoa('{"challenge":{}}')])(
        'does not count when it is %j',
        async (proof) => {
            expect(
                await judgeRequest({
                    input: makeInput({ proof }),
                    visitor: VISITOR,
                }),
            ).toEqual(doubtful);
        },
    );
});

describe('without a proof', () => {
    it('counts the first noted start, from 3 seconds to 24 hours', async () => {
        const judged = { input: makeInput(), visitor: VISITOR };
        await noteStart(VISITOR);
        pass(2 * SECOND);
        expect(await judgeRequest(judged)).toEqual(doubtful);
        await noteStart(VISITOR);
        pass(SECOND);
        expect(await judgeRequest(judged)).toEqual({
            box: RequestBox.Active,
            usedProof: null,
        });
        pass(DAY);
        expect(await judgeRequest(judged)).toEqual(doubtful);
    });

    it('is doubtful without a start of this visitor', async () => {
        await noteStart('192.0.2.2');
        pass(5 * SECOND);
        for (const visitor of [VISITOR, null]) {
            expect(
                await judgeRequest({ input: makeInput(), visitor }),
            ).toEqual(doubtful);
        }
    });

    it('keeps no address of a visitor', async () => {
        await noteStart(VISITOR);
        expect([...rows.keys()].join()).not.toContain(VISITOR);
    });

    it.each([
        'http://example.test',
        'HTTPS://example.test',
        'kijk op www.example.test',
        '[url=example.test]hier[/url]',
        '<a href="example.test">hier</a>',
    ])('is doubtful with the link %s', async (message) => {
        await noteStart(VISITOR);
        pass(5 * SECOND);
        const input = makeInput();
        Object.assign(input.answers, { message });
        expect(await judgeRequest({ input, visitor: VISITOR })).toEqual(
            doubtful,
        );
    });
});

describe('when Redis is silent', () => {
    it('is doubtful, also with a valid proof, and reports it', async () => {
        const proof = await makeProof();
        pass(5 * SECOND);
        state.isSilent = true;
        expect(
            await judgeRequest({
                input: makeInput({ proof }),
                visitor: VISITOR,
            }),
        ).toEqual(doubtful);
        expect(captureException).toHaveBeenCalledOnce();
    });
});
