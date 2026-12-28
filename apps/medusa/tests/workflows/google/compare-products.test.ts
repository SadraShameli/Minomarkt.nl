import { addDays, subDays } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import merchant from '~/integrations/merchant';
import { throwGoogleFault } from '~/lib/google/errors';
import { sendOutsideCopy } from '~/lib/outside-copy';
import { compareProducts } from '~/workflows/google/compare-products';
import type { insertProduct } from '~/workflows/google/merchant-center';

import { type CopyRow, scopeWithCopies } from './pretend-copies';
import { dishesFor } from './pretend-merchant';

const calls = vi.hoisted(() => ({
    deleteProduct: vi.fn(),
    insertProduct: vi.fn<typeof insertProduct>(),
    openMerchant: vi.fn(),
    raiseAlert:
        vi.fn<
            (options: {
                input: { subject: unknown; values: unknown };
            }) => unknown
        >(),
    readDishes: vi.fn(),
    readJudged: vi.fn(),
}));

vi.mock('~/workflows/google/merchant-center', () => ({
    deleteProduct: calls.deleteProduct,
    InsertResult: { Older: 'older', Taken: 'taken' },
    insertProduct: calls.insertProduct,
    openMerchant: calls.openMerchant,
    readJudged: calls.readJudged,
}));
vi.mock('~/workflows/google/read-products', () => ({
    readDishesForGoogle: calls.readDishes,
    readOfferId: async (_scope: unknown, id: string) => `gla_${id}`,
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: calls.raiseAlert }),
}));

const NOW = new Date('2027-01-09T12:00:00.000Z');

let rows: CopyRow[] = [];

function compare(options = {}) {
    return compareProducts(scopeWithCopies(rows), options);
}

function sentOffers(): string[] {
    return calls.insertProduct.mock.calls.map((call) => call[2].offerId);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    rows = [];
    calls.openMerchant.mockResolvedValue({ accountId: '1' });
    calls.insertProduct.mockResolvedValue('taken');
    calls.readJudged.mockResolvedValue([]);
    calls.readDishes.mockImplementation(async () => dishesFor(['1', '2']));
});

afterEach(() => {
    vi.useRealTimers();
});

describe('comparing the dishes with Merchant Center', () => {
    it('sends every dish once, and nothing when nothing changed', async () => {
        expect(await compare()).toMatchObject({ done: 2, waiting: 0 });
        expect(sentOffers()).toEqual(['gla_1', 'gla_2']);
        expect(await compare()).toMatchObject({ done: 0 });
        expect(calls.insertProduct).toHaveBeenCalledTimes(2);
    });

    it('sends only the dish that changed', async () => {
        await compare();
        calls.insertProduct.mockClear();
        calls.readDishes.mockResolvedValue(
            dishesFor(['1', '2'], { values: { 2: { priceCents: 1250 } } }),
        );
        await compare();
        expect(sentOffers()).toEqual(['gla_2']);
    });

    it.each([
        [24, 0],
        [25, 2],
        [31, 2],
    ])('after %i days sends %i dishes again', async (days, number) => {
        await compare();
        calls.insertProduct.mockClear();
        vi.setSystemTime(addDays(NOW, days));
        await compare();
        expect(calls.insertProduct).toHaveBeenCalledTimes(number);
    });

    it('reads a dish again that changed while it was sent', async () => {
        calls.readDishes
            .mockResolvedValueOnce(dishesFor(['1']))
            .mockResolvedValue(
                dishesFor(['1'], { values: { 1: { priceCents: 1250 } } }),
            );
        const scope = scopeWithCopies(rows);
        calls.insertProduct.mockImplementationOnce(async () => {
            await sendOutsideCopy(scope, merchant, '1');
            return 'taken';
        });
        await compareProducts(scope, { dishIds: ['1'] });
        const [first, second] = calls.insertProduct.mock.calls.map(
            ([, , product]) => product,
        );
        expect(calls.insertProduct).toHaveBeenCalledTimes(2);
        expect(second).not.toEqual(first);
    });

    it('removes a dish that is gone, once, and sends it when it is back', async () => {
        await compare();
        calls.readDishes.mockResolvedValue(dishesFor(['1']));
        await compare();
        await compare();
        expect(calls.deleteProduct).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            'gla_2',
        );
        calls.readDishes.mockResolvedValue(dishesFor(['1', '2']));
        await compare();
        expect(sentOffers()).toEqual(['gla_1', 'gla_2', 'gla_2']);
    });

    it('removes nothing that was never sent', async () => {
        calls.readDishes.mockResolvedValue(dishesFor([]));
        await compare({ dishIds: ['draft'] });
        expect(calls.deleteProduct).not.toHaveBeenCalled();
        expect(rows).toEqual([]);
    });

    it('sends a dish again after a newer entry won', async () => {
        calls.readDishes.mockResolvedValue(dishesFor(['1']));
        calls.insertProduct.mockResolvedValueOnce('older');
        await compare();
        expect(rows).toEqual([]);
        await compare();
        expect(calls.insertProduct).toHaveBeenCalledTimes(2);
    });

    it('keeps to ten calls at a time', async () => {
        const ids = Array.from({ length: 115 }, (_, place) => String(place));
        calls.readDishes.mockResolvedValue(dishesFor(ids));
        let busy = 0;
        let most = 0;
        calls.insertProduct.mockImplementation(async () => {
            busy += 1;
            most = Math.max(most, busy);
            await new Promise((resolve) => setTimeout(resolve, 1));
            busy -= 1;
            return 'taken';
        });
        expect(await compare()).toMatchObject({ done: 115 });
        expect(most).toBe(10);
    });
});

describe('a dish that Google does not take', () => {
    it('stops no other, and is told once', async () => {
        calls.insertProduct.mockImplementation(
            async (_scope: unknown, _merchant: unknown, { offerId }) =>
                offerId === 'gla_1'
                    ? throwGoogleFault('send_product', 'refused', 400)
                    : 'taken',
        );
        expect(await compare()).toMatchObject({ done: 1, waiting: 1 });
        await compare();
        const subjects = calls.raiseAlert.mock.calls.map(
            ([{ input }]) => input.subject,
        );
        expect(subjects.length).toBeGreaterThan(0);
        expect(new Set(subjects.map((one) => JSON.stringify(one))).size).toBe(
            1,
        );
        expect(calls.raiseAlert.mock.calls[0]?.[0].input.values).toEqual({
            dish: '1',
        });
    });

    it('is tried again by the job for outside services', async () => {
        calls.readDishes.mockResolvedValue(dishesFor(['1']));
        calls.insertProduct.mockRejectedValueOnce(new Error('silent'));
        await compare();
        expect(rows).toMatchObject([
            { attempts: 1, next_attempt_at: new Date(NOW.getTime() + 300_000) },
        ]);
        await sendOutsideCopy(scopeWithCopies(rows), merchant, '1');
        expect(rows).toMatchObject([
            { error: null, next_attempt_at: addDays(NOW, 25) },
        ]);
    });
});

describe('no comparison', () => {
    it('without an account', async () => {
        calls.openMerchant.mockResolvedValue(null);
        expect(await compare()).toEqual({ state: 'off' });
        expect(calls.readDishes).not.toHaveBeenCalled();
    });

    it.each(['held_back', 'permission_missing', 'ended'] as const)(
        'without a connection: %s',
        async (fault) => {
            calls.openMerchant.mockImplementation(async () =>
                throwGoogleFault('sign_in', fault),
            );
            expect(await compare()).toEqual({ state: 'not_connected' });
            expect(rows).toEqual([]);
        },
    );
});

describe('the verdict of Google', () => {
    const judged = [
        {
            offerId: 'gla_1',
            productStatus: {
                itemLevelIssues: [
                    { description: 'Photo too small', severity: 'DISAPPROVED' },
                    { description: 'No brand', severity: 'NOT_IMPACTED' },
                ],
            },
        },
        { offerId: 'gla_2', productStatus: { itemLevelIssues: [] } },
        {
            offerId: 'of another shop',
            productStatus: {
                itemLevelIssues: [
                    { description: 'x', severity: 'DISAPPROVED' },
                ],
            },
        },
    ];

    it('is read once a day, with the reason per dish', async () => {
        calls.readJudged.mockResolvedValue(judged);
        const verdict = {
            day: '2027-01-09',
            refused: 1,
            shown: [{ name: '1', reason: 'Photo too small' }],
        };
        expect(await compare({ lastVerdict: null })).toMatchObject({
            verdict,
        });
        expect(await compare({ lastVerdict: verdict })).toMatchObject({
            verdict,
        });
        expect(calls.readJudged).toHaveBeenCalledOnce();
        const yesterday = {
            ...verdict,
            day: subDays(NOW, 1).toISOString().slice(0, 10),
        };
        await compare({ lastVerdict: yesterday });
        expect(calls.readJudged).toHaveBeenCalledTimes(2);
    });

    it('is not read for one changed dish', async () => {
        expect(await compare({ dishIds: ['1'] })).toMatchObject({
            verdict: null,
        });
        expect(calls.readJudged).not.toHaveBeenCalled();
    });
});
