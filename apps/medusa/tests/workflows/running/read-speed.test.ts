import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    compareAddresses,
    compareFunctions,
    type MeasuredSpeed,
    readAddressFigures,
    summariseAddresses,
    valueAt,
} from '~/workflows/running/read-speed';

const { environment, settings } = vi.hoisted(() => {
    const environment: {
        SENTRY_ORGANIZATION?: string;
        SENTRY_READ_KEY?: string;
    } = {
        SENTRY_ORGANIZATION: 'invented',
        SENTRY_READ_KEY: 'invented-word',
    };
    return {
        environment,
        settings: { serverDsn: 'https://a@o1.ingest.de.sentry.io/2' },
    };
});

vi.mock('~/environment', () => ({
    readEnvironment: () => environment,
}));
vi.mock('~/modules/printing/index', () => ({
    PRINTING_MODULE: 'printing',
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => settings,
}));
vi.mock('~/workflows/messages/message-overview', () => ({
    readJobs: vi.fn(),
}));

const PERIOD = {
    from: new Date('2027-01-09T10:00:00.000Z'),
    until: new Date('2027-01-09T10:15:00.000Z'),
};

const ask = vi.fn<(address: URL, request: RequestInit) => Promise<Response>>();

beforeEach(() => {
    environment.SENTRY_READ_KEY = 'invented-word';
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubGlobal('fetch', ask);
    ask.mockReset().mockImplementation(async (address) =>
        Response.json({
            data: address.searchParams.get('query')?.startsWith('span.op')
                ? [{ transaction: 'GET /menu/', 'sum(span.duration)': 400 }]
                : [
                      {
                          transaction: 'GET /menu/',
                          'count()': 20,
                          'p50(span.duration)': 80,
                          'p95(span.duration)': 300,
                      },
                      {
                          transaction: 'GET /cart/',
                          'count()': 5,
                          'p50(span.duration)': 40,
                          'p95(span.duration)': 60,
                      },
                  ],
        }),
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('the figures of Sentry', () => {
    it('give per address number, middle, slowest 5% and database', async () => {
        expect(await readAddressFigures(PERIOD)).toEqual([
            {
                address: 'GET /menu/',
                databaseMilliseconds: 20,
                middleMilliseconds: 80,
                requests: 20,
                slowestMilliseconds: 300,
            },
            {
                address: 'GET /cart/',
                databaseMilliseconds: 0,
                middleMilliseconds: 40,
                requests: 5,
                slowestMilliseconds: 60,
            },
        ]);
    });

    it('are asked in the region of the project, for the chosen part', async () => {
        await readAddressFigures(PERIOD, '/me"nu*');
        const address = ask.mock.calls[0]?.[0];
        expect(address?.hostname).toBe('de.sentry.io');
        expect(address?.searchParams.get('query')).toBe(
            'is_transaction:true transaction:"*/menu*"',
        );
    });

    it('are not asked without a key or outside the live shop', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        expect(await readAddressFigures(PERIOD)).toBeNull();
        vi.stubEnv('SHOP_MODE', 'live');
        environment.SENTRY_READ_KEY = undefined;
        expect(await readAddressFigures(PERIOD)).toBeNull();
        expect(ask).not.toHaveBeenCalled();
    });

    it('fail loudly without telling the key', async () => {
        ask.mockResolvedValue(new Response(null, { status: 403 }));
        await expect(readAddressFigures(PERIOD)).rejects.toThrow(
            'Sentry answers 403',
        );
    });
});

describe('the files of a measurement', () => {
    it('take the middle and the slowest 5%', () => {
        const values = Array.from({ length: 100 }, (_, index) => index + 1);
        expect(valueAt(values, 0.5)).toBe(50);
        expect(valueAt(values, 0.95)).toBe(95);
        expect(valueAt([], 0.5)).toBe(0);
    });

    it('put the slowest address first', () => {
        const piece = (address: string, milliseconds: number) => ({
            address,
            kind: 'page' as const,
            milliseconds,
            processorMilliseconds: milliseconds / 2,
            profile: { endTime: 0, nodes: [], startTime: 0 },
        });
        expect(
            summariseAddresses([
                piece('GET /cart/', 10),
                piece('GET /menu/', 90),
                piece('GET /menu/', 30),
            ]),
        ).toEqual([
            {
                address: 'GET /menu/',
                middleMilliseconds: 30,
                processorMilliseconds: 15,
                requests: 2,
                slowestMilliseconds: 90,
            },
            {
                address: 'GET /cart/',
                middleMilliseconds: 10,
                processorMilliseconds: 5,
                requests: 1,
                slowestMilliseconds: 10,
            },
        ]);
    });
});

describe('two measurements', () => {
    const speed = (
        middleMilliseconds: number,
        functions: Record<string, number>,
        pieces: number,
    ): MeasuredSpeed => ({
        addresses: [
            {
                address: 'GET /menu/',
                middleMilliseconds,
                processorMilliseconds: 1,
                requests: pieces,
                slowestMilliseconds: 1,
            },
        ],
        functions: Object.entries(functions).map(([name, time]) => ({
            name,
            ownMilliseconds: time,
            totalMilliseconds: time,
        })),
        hottestPath: [],
        pieces,
    });
    const before = speed(100, { countDishes: 40, readMenu: 10 }, 2);
    const after = speed(60, { readMenu: 12, sortDishes: 4 }, 4);

    it('show the change of each address', () => {
        expect(compareAddresses(before, after)).toEqual([
            { after: 60, before: 100, name: 'GET /menu/' },
        ]);
    });

    it('show the change of each function per request, largest first', () => {
        expect(compareFunctions(before, after)).toEqual([
            { after: 0, before: 20, name: 'countDishes' },
            { after: 3, before: 5, name: 'readMenu' },
            { after: 1, before: 0, name: 'sortDishes' },
        ]);
    });
});
