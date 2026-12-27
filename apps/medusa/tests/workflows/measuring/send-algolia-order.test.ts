import { captureError } from '@minomarkt/observability/logger';
import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import algoliaOrders from '~/integrations/algolia-orders';
import { sendOutsideCopy, SendResult } from '~/lib/outside-copy';
import { algoliaEvents } from '~/workflows/measuring/send-algolia-order';

import {
    amountRow,
    hoursAgo,
    makeRecord,
    NOT_CHOSEN,
    NOW,
    ORDER,
    PretendOrder,
    YES,
} from './pretend-order';

const { insightsClient, pushEvents, readSearchLists, readSettings } =
    vi.hoisted(() => ({
        insightsClient: vi.fn(),
        pushEvents: vi.fn(),
        readSearchLists: vi.fn(),
        readSettings: vi.fn(),
    }));

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: vi.fn(),
}));
vi.mock('algoliasearch', () => ({ insightsClient }));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));
vi.mock('~/workflows/search/read-search-lists', () => ({
    readSearchLists,
}));

const QUERY = 'a'.repeat(32);
const CLICK = { dishId: 'prod_1', queryNumber: QUERY, listName: 'site_1' };

let order: PretendOrder;

function send() {
    return sendOutsideCopy(order.scope, algoliaOrders, ORDER);
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    vi.stubEnv('SHOP_MODE', 'live');
    insightsClient.mockReturnValue({ pushEvents });
    readSearchLists.mockResolvedValue({ nl: 'site_2' });
    readSettings.mockResolvedValue({
        enabled: true,
        appId: 'INVENTED',
        searchKey: 'invented-key',
    });
    order = new PretendOrder();
    order.records = [makeRecord({ measuring: YES })];
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
});

describe('an order for Algolia', () => {
    it('is sent without VAT, once, and loses no cent', async () => {
        expect(await send()).toBe(SendResult.Done);
        await send();
        expect(pushEvents).toHaveBeenCalledExactlyOnceWith({
            events: [
                {
                    eventName: 'Order Completed',
                    eventType: 'conversion',
                    eventSubtype: 'purchase',
                    index: 'site_2',
                    userToken: 'anonymous-invented',
                    timestamp: hoursAgo(1).getTime(),
                    objectIDs: ['prod_1', 'prod_1'],
                    objectData: [
                        { price: 9.87, quantity: 1 },
                        { price: 9.86, quantity: 1 },
                    ],
                    currency: 'EUR',
                    value: 19.73,
                },
            ],
        });
    });

    it('gives a clicked dish its own list and query number', async () => {
        order.records = [
            makeRecord({ measuring: { ...YES, algoliaClicks: [CLICK] } }),
        ];
        order.amounts = [amountRow(), amountRow({ line_item_id: 'line_2' })];
        order.items = [
            { id: 'line_1', product_id: 'prod_1', metadata: null },
            { id: 'line_2', product_id: 'prod_2', metadata: null },
        ];
        await send();
        expect(pushEvents.mock.calls[0]?.[0]).toMatchObject({
            events: [
                {
                    index: 'site_1',
                    objectIDs: ['prod_1', 'prod_1'],
                    objectData: [{ queryID: QUERY }, { queryID: QUERY }],
                },
                { index: 'site_2', objectIDs: ['prod_2', 'prod_2'] },
            ],
        });
    });

    it('never tells the number of the order without a token', async () => {
        order.records = [
            makeRecord({ measuring: { ...YES, algoliaToken: null } }),
        ];
        await send();
        expect(pushEvents.mock.calls[0]?.[0]).toMatchObject({
            events: [
                {
                    userToken: expect.stringMatching(
                        /^anonymous-[\da-f-]{36}$/,
                    ) as unknown,
                },
            ],
        });
        expect(JSON.stringify(pushEvents.mock.calls)).not.toContain('1042');
    });

    it.each([
        ['no choice was made', { measuring: NOT_CHOSEN }],
        [
            'statistics were refused',
            {
                measuring: {
                    statistics: MeasuringChoice.Refused,
                    marketing: true,
                },
            },
        ],
        ['its values are gone', { measuring: null }],
        ['it is not received', { measuring: YES, received_at: null }],
        ['it is too old', { measuring: YES, received_at: hoursAgo(73) }],
    ])('is never sent when %s', async (_, changes) => {
        order.records = [makeRecord(changes)];
        await send();
        expect(pushEvents).not.toHaveBeenCalled();
        expect(order.copies).toEqual([]);
    });

    it.each(['test', 'local'])('never leaves in the mode %s', async (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        await send();
        expect(insightsClient).not.toHaveBeenCalled();
    });

    it('waits without a list or while search is off', async () => {
        readSearchLists.mockResolvedValueOnce({});
        await send();
        readSettings.mockResolvedValueOnce({
            enabled: false,
            appId: 'INVENTED',
            searchKey: 'invented-key',
        });
        await send();
        expect(pushEvents).not.toHaveBeenCalled();
        expect(order.copies).toEqual([]);
    });

    it.each([
        [undefined, SendResult.Waiting, 0],
        [401, SendResult.Waiting, 0],
        [429, SendResult.Waiting, 0],
        [500, SendResult.Waiting, 0],
        [422, SendResult.Done, 1],
    ])('after the answer %s it is %s', async (status, result, reports) => {
        pushEvents.mockRejectedValue(
            Object.assign(new Error('invented'), { status }),
        );
        expect(await send()).toBe(result);
        const refusals = vi
            .mocked(captureError)
            .mock.calls.filter(([error]) =>
                String(error).includes('was refused'),
            );
        expect(refusals).toHaveLength(reports);
    });
});

describe('a large order', () => {
    it('is divided over events of at most 20 lines', () => {
        const lines = Array.from({ length: 21 }, (_, index) => ({
            depositCents: 0,
            dishId: `prod_${index}`,
            name: 'Invented toast',
            netCents: 109,
            package: null,
            pieces: 1,
            vatCents: 9,
        }));
        const events = algoliaEvents(lines, {
            clicks: [{ ...CLICK, queryNumber: 'broken' }],
            listInUse: 'site_2',
            moment: NOW,
            token: 'anonymous-invented',
        });
        expect(events.map(({ objectIDs }) => objectIDs.length)).toEqual([
            20, 1,
        ]);
        expect(events.map(({ value }) => value)).toEqual([20, 1]);
    });
});
