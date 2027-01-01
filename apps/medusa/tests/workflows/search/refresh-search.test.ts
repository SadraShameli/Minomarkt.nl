import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshSearch, statusOf } from '~/workflows/search/refresh-search';
import { SEARCH_LISTS } from '~/workflows/search/search-lists';

const { raised } = vi.hoisted(() => ({ raised: vi.fn() }));

vi.mock('~/workflows/messages/raise-alert', async () => {
    const { createStep, StepResponse } =
        await import('@medusajs/framework/workflows-sdk');
    const step = createStep(
        'raise-alert',
        async (input: Record<string, unknown>) => {
            raised(input);
            return new StepResponse(null);
        },
    );
    return {
        raiseAlert: (kind: string, subject: object, values: object) =>
            step({ kind, subject, values }),
    };
});

vi.mock('~/workflows/search/fill-list', async (original) => ({
    ...(await original<object>()),
    withOneReading: (_scope: unknown, work: () => Promise<unknown>) => work(),
}));

const reindex = vi.fn();
const error = vi.fn();

function makeScope() {
    const scope = createMedusaContainer();
    scope.register({
        [Modules.SEARCH]: asValue({ reindex }),
        logger: asValue({ error }),
    });
    return scope;
}

async function refresh() {
    const { result } = await refreshSearch(makeScope()).run({
        context: { transactionId: crypto.randomUUID() },
    });
    return result;
}

function tooFew() {
    return Object.assign(new Error('Too few'), {
        code: 'too_few_documents',
        found: 3,
        present: 100,
    });
}

beforeEach(() => {
    raised.mockReset();
    error.mockReset();
    reindex.mockReset().mockResolvedValue({});
});

describe('refreshing the search', () => {
    it('makes every list again, without waiting for another', async () => {
        const waiting = Promise.withResolvers<null>();
        reindex.mockReturnValue(waiting.promise);
        const refreshing = refresh();
        await vi.waitFor(() =>
            expect(reindex).toHaveBeenCalledTimes(SEARCH_LISTS.length),
        );
        waiting.resolve(null);
        await refreshing;
    });

    it('tells which lists are new', async () => {
        await expect(refresh()).resolves.toEqual({
            failed: [],
            rebuilt: SEARCH_LISTS,
            refused: [],
        });
        expect(reindex.mock.calls).toEqual(
            SEARCH_LISTS.map((index) => [{ index }]),
        );
        expect(raised).not.toHaveBeenCalled();
    });

    it('tells staff when a list would lose too much', async () => {
        reindex.mockImplementation(async ({ index }) => {
            if (index === 'site') {
                throw tooFew();
            }
        });
        await expect(refresh()).resolves.toEqual({
            failed: [],
            rebuilt: SEARCH_LISTS.filter((list) => list !== 'site'),
            refused: [{ found: 3, list: 'site', present: 100 }],
        });
        expect(raised).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                kind: AlertKind.SearchRefreshRefused,
                values: { found: 3, present: 100 },
            }),
        );
    });

    it('goes on with the other list after a fault, and tells it', async () => {
        reindex.mockImplementation(async ({ index }) => {
            if (index === 'dishes') {
                throw Object.assign(new Error('Refused'), { status: 403 });
            }
        });
        await expect(refresh()).resolves.toEqual({
            failed: [
                {
                    error: 'Error 403',
                    isOverQuota: false,
                    list: 'dishes',
                    status: 403,
                },
            ],
            rebuilt: SEARCH_LISTS.filter((list) => list !== 'dishes'),
            refused: [],
        });
        expect(error).toHaveBeenCalledTimes(1);
        expect(raised).not.toHaveBeenCalled();
    });
});

it('finds the status of a refusal, also inside another error', () => {
    const refusal = Object.assign(new Error('Refused'), { status: 403 });
    expect(statusOf(refusal)).toBe(403);
    expect(statusOf(new Error('Lost', { cause: refusal }))).toBe(403);
    expect(statusOf(new Error('No answer'))).toBeNull();
});
