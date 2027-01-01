import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import algolia, {
    CHANGED_DOCUMENTS,
    FULL_REBUILD,
} from '~/integrations/algolia';
import { SEARCH_LISTS } from '~/workflows/search/search-lists';

const { fingerprintLists, raise, readOutsideCopy, refresh } = vi.hoisted(
    () => ({
        fingerprintLists: vi.fn(),
        raise: vi.fn(),
        readOutsideCopy: vi.fn(),
        refresh: vi.fn(),
    }),
);

vi.mock('~/lib/outside-copy', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readOutsideCopy,
}));

vi.mock('~/workflows/menu/read-catalogue', () => ({
    openCatalogue: async () => vi.fn(),
}));

vi.mock('~/workflows/search/fill-list', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    fingerprintLists,
}));

vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: () => ({ run: raise }),
}));

vi.mock('~/workflows/search/refresh-search', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    refreshSearch: () => ({ run: refresh }),
}));

const NOW = new Date('2027-01-09T12:00:00.000Z');
const LAST = new Date('2027-01-09T11:55:00.000Z');
const reindex = vi.fn();
const warn = vi.fn();
const scope = {
    resolve: () => ({ reindex, warn }),
} as unknown as MedusaContainer;

function outcome(values: object = {}) {
    return { result: { failed: [], rebuilt: [], refused: [], ...values } };
}

function refusal(status: number): Error {
    return Object.assign(new Error('Refused'), { status });
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    fingerprintLists.mockReset().mockResolvedValue('new');
    raise.mockReset();
    readOutsideCopy.mockReset().mockResolvedValue({
        error: null,
        fingerprint: 'old',
        sent_at: LAST,
    });
    refresh.mockReset().mockResolvedValue(outcome());
    reindex.mockReset().mockResolvedValue({});
    warn.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the turn of every 5 minutes', () => {
    it('sends what changed since the last good turn', async () => {
        await expect(algolia.send(scope, CHANGED_DOCUMENTS)).resolves.toEqual({
            fingerprint: 'new',
            sentAt: NOW,
            againAt: new Date('2027-01-09T12:04:00.000Z'),
        });
        expect(reindex.mock.calls).toEqual(
            SEARCH_LISTS.map((index) => [{ index, since: LAST }]),
        );
        expect(warn).not.toHaveBeenCalled();
    });

    it('asks Algolia nothing when nothing changed', async () => {
        await algolia.send(scope, CHANGED_DOCUMENTS);
        reindex.mockClear();
        fingerprintLists.mockResolvedValue('old');
        await expect(algolia.send(scope, CHANGED_DOCUMENTS)).resolves.toEqual({
            fingerprint: 'old',
            sentAt: LAST,
            againAt: new Date('2027-01-09T12:04:00.000Z'),
        });
        expect(reindex).not.toHaveBeenCalled();
    });

    it('compares once after every start, also when nothing changed', async () => {
        vi.resetModules();
        const { default: started } = await vi.importActual<{
            default: typeof algolia;
        }>('~/integrations/algolia');
        fingerprintLists.mockResolvedValue('old');
        await started.send(scope, CHANGED_DOCUMENTS);
        expect(reindex).toHaveBeenCalledTimes(SEARCH_LISTS.length);
        await started.send(scope, CHANGED_DOCUMENTS);
        expect(reindex).toHaveBeenCalledTimes(SEARCH_LISTS.length);
    });

    it('compares again when the pages could not be read', async () => {
        readOutsideCopy.mockResolvedValue({
            error: null,
            fingerprint: null,
            sent_at: LAST,
        });
        fingerprintLists.mockResolvedValue(null);
        await algolia.send(scope, CHANGED_DOCUMENTS);
        reindex.mockClear();
        await algolia.send(scope, CHANGED_DOCUMENTS);
        expect(reindex).toHaveBeenCalledTimes(SEARCH_LISTS.length);
    });

    it('compares again after a fault, also when nothing changed', async () => {
        fingerprintLists.mockResolvedValue('old');
        readOutsideCopy.mockResolvedValue({
            error: 'ApiError 403',
            fingerprint: 'old',
            sent_at: LAST,
        });
        await algolia.send(scope, CHANGED_DOCUMENTS);
        expect(reindex).toHaveBeenCalledTimes(SEARCH_LISTS.length);
    });

    it('starts no full rebuild when Algolia is away', async () => {
        reindex.mockRejectedValue(new Error('No answer'));
        await expect(algolia.send(scope, CHANGED_DOCUMENTS)).rejects.toThrow(
            'No answer',
        );
        expect(refresh).not.toHaveBeenCalled();
        expect(raise).not.toHaveBeenCalled();
    });

    it.each([
        ['dishes', MedusaError.Types.NOT_ALLOWED],
        ['site', MedusaError.Types.NOT_ALLOWED],
        ['site', MedusaError.Types.NOT_FOUND],
    ])(
        'makes a missing list "%s" again, with one warning',
        async (list, type) => {
            reindex.mockImplementation(async ({ index }) => {
                if (index === list) {
                    throw new MedusaError(type, 'No version');
                }
            });
            await algolia.send(scope, CHANGED_DOCUMENTS);
            expect(refresh).toHaveBeenCalledTimes(1);
            expect(warn).toHaveBeenCalledExactlyOnceWith(
                expect.stringContaining(list),
            );
        },
    );

    it('goes on with the other list after a fault', async () => {
        reindex.mockRejectedValueOnce(new Error('No answer'));
        await expect(algolia.send(scope, CHANGED_DOCUMENTS)).rejects.toThrow(
            'No answer',
        );
        expect(reindex).toHaveBeenCalledTimes(SEARCH_LISTS.length);
    });

    it.each([
        [29, 0],
        [31, 1],
    ])('after %i broken minutes gives %i alerts', async (minutes, alerts) => {
        const since = new Date(NOW.getTime() - minutes * 60_000);
        readOutsideCopy.mockResolvedValue({
            failing_since: since,
            sent_at: LAST,
        });
        reindex.mockRejectedValue(new Error('No answer'));
        await expect(algolia.send(scope, CHANGED_DOCUMENTS)).rejects.toThrow(
            'No answer',
        );
        expect(raise).toHaveBeenCalledTimes(alerts);
        if (alerts > 0) {
            expect(raise).toHaveBeenCalledWith({
                input: {
                    kind: AlertKind.JobFailed,
                    subject: {
                        type: 'job',
                        id: 'outside-copies',
                        event: `algolia:${since.toISOString()}`,
                    },
                    values: {
                        failedAt: NOW.toISOString(),
                        job: 'outside-copies',
                        part: 'zoeklijsten',
                    },
                },
            });
        }
    });

    it('is always waiting, without end', async () => {
        await expect(algolia.findMissing?.(NOW, scope)).resolves.toEqual([
            CHANGED_DOCUMENTS,
        ]);
        expect(algolia.maximumAge).toBeNull();
    });
});

describe('a full rebuild', () => {
    it('is done when both lists are new', async () => {
        await expect(algolia.send(scope, FULL_REBUILD)).resolves.toEqual({
            fingerprint: null,
        });
    });

    it('is not tried again when it was refused', async () => {
        refresh.mockResolvedValue(outcome({ refused: [{ list: 'site' }] }));
        await expect(algolia.send(scope, FULL_REBUILD)).resolves.toBeNull();
    });

    it('fails when a list was not made', async () => {
        refresh.mockResolvedValue(
            outcome({
                failed: [
                    {
                        error: 'Error',
                        isOverQuota: false,
                        list: 'site',
                        status: null,
                    },
                ],
            }),
        );
        await expect(algolia.send(scope, FULL_REBUILD)).rejects.toThrow(
            '"site" was not rebuilt',
        );
        expect(raise).not.toHaveBeenCalled();
    });
});

describe('a key that Algolia refuses', () => {
    it.each([
        [403, 'refused'],
        [402, 'no_credit'],
    ])('gives the alert of status %i once a day', async (status, fault) => {
        reindex.mockRejectedValue(refusal(status));
        for (const _turn of [1, 2]) {
            await expect(
                algolia.send(scope, CHANGED_DOCUMENTS),
            ).rejects.toThrow('Refused');
        }
        expect(raise).toHaveBeenCalledTimes(2);
        expect(raise.mock.calls[0]).toEqual(raise.mock.calls[1]);
        expect(raise).toHaveBeenCalledWith({
            input: {
                kind: AlertKind.KeysUnreadable,
                subject: { type: 'service', id: 'algolia:2027-01-09' },
                values: { fault, service: 'algolia' },
            },
        });
    });

    it('is told too when a full rebuild finds it', async () => {
        refresh.mockResolvedValue(
            outcome({
                failed: [
                    {
                        error: 'Error 403',
                        isOverQuota: false,
                        list: 'site',
                        status: 403,
                    },
                ],
            }),
        );
        await expect(algolia.send(scope, FULL_REBUILD)).rejects.toThrow();
        expect(raise).toHaveBeenCalledTimes(1);
    });

    it.each([CHANGED_DOCUMENTS, FULL_REBUILD])(
        'is not blamed when the quota is used up, in %s',
        async (subject) => {
            reindex.mockRejectedValue(
                Object.assign(
                    new Error('Operations quota exceeded. Change plan.'),
                    { status: 403 },
                ),
            );
            refresh.mockResolvedValue(
                outcome({
                    failed: [
                        {
                            error: 'ApiError 403',
                            isOverQuota: true,
                            list: 'site',
                            status: 403,
                        },
                    ],
                }),
            );
            await expect(algolia.send(scope, subject)).rejects.toThrow();
            expect(raise).toHaveBeenCalledWith({
                input: {
                    kind: AlertKind.KeysUnreadable,
                    subject: { type: 'service', id: 'algolia:2027-01-09' },
                    values: { fault: 'quota_used', service: 'algolia' },
                },
            });
        },
    );
});
