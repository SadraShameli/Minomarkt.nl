import { ProblemCode } from '@minomarkt/shared/problems';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import pickup from '../../../src/scripts/shop/pickup.ts';
import { inventShort } from '../../telegram/invent-short.ts';
import { contextWith, onlyLook } from './person.ts';

const calls = vi.hoisted(() => ({
    carryOutClosing: vi.fn(),
    carryOutReopening: vi.fn(),
    closingLines: vi.fn(),
    move: vi.fn(),
    readInShort: vi.fn(),
    readPickupDay: vi.fn(),
}));

vi.mock('../../../src/workflows/orders/move-order.ts', () => ({
    moveOrder: () => ({ run: calls.move }),
    NOT_PICKED_UP_YET: ['received', 'preparing', 'ready'],
}));
vi.mock(
    '../../../src/workflows/staff-orders/confirm-day.ts',
    async (load) => ({
        ...(await load<
            typeof import('../../../src/workflows/staff-orders/confirm-day.ts')
        >()),
        carryOutClosing: calls.carryOutClosing,
        carryOutReopening: calls.carryOutReopening,
        closingLines: calls.closingLines,
        reopeningLines: async () => ['Sluiting opheffen.'],
    }),
);
vi.mock(
    '../../../src/workflows/staff-orders/move-with-question.ts',
    () => ({ movingLines: async () => ['Van 18:00 naar 17:30.'] }),
);
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: async () => ({ order_id: 'order_1042' }),
}));
vi.mock(
    '../../../src/workflows/staff-orders/read/order-in-short.ts',
    () => ({ readInShort: calls.readInShort }),
);
vi.mock('../../../src/workflows/staff-orders/read/pickup-days.ts', () => ({
    readPickupDay: calls.readPickupDay,
}));

const TODAY = '2027-01-09';
const TOMORROW = '2027-01-10';
const { close, move, reopen } = pickup.works;
const context = contextWith();

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date(`${TODAY}T10:00:00Z`) });
    calls.closingLines.mockResolvedValue(['#1042 · 18:00–18:15 · Anna']);
    calls.readInShort.mockResolvedValue([inventShort(1042)]);
    calls.readPickupDay.mockResolvedValue({
        closing: null,
        times: [
            { end: '17:45', start: '17:30', state: 'free' },
            { end: '18:00', start: '17:45', state: 'full' },
        ],
    });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('pickup close', () => {
    it('shows the orders of that day and closes nothing with test', async () => {
        expect(await onlyLook(close, context, { day: 'morgen' })).toEqual({
            lines: ['#1042 · 18:00–18:15 · Anna'],
        });
        expect(calls.closingLines).toHaveBeenCalledWith(
            context.scope,
            { channel: 'system' },
            TOMORROW,
            '',
        );
        expect(calls.carryOutClosing).not.toHaveBeenCalled();
    });

    it('closes the day with its reason', async () => {
        await close?.run(context, { day: TOMORROW, reason: 'Verbouwing' });
        expect(calls.carryOutClosing).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            { channel: 'system', person: context.person },
            expect.objectContaining({ day: TOMORROW, reason: 'Verbouwing' }),
        );
    });

    it('says with test that a day is closed already, or over', async () => {
        calls.readPickupDay.mockResolvedValue({ closing: {}, times: [] });
        await expect(
            onlyLook(close, context, { day: TOMORROW }),
        ).rejects.toThrow('al gesloten');
        const past = await onlyLook(close, context, {
            day: '2027-01-08',
        }).catch((error: unknown) => error);
        expect(readProblem(past)?.code).toBe(ProblemCode.NotPossibleNow);
    });

    it('refuses a day that does not exist', () => {
        expect(close?.input.safeParse({ day: '31-2-2027' }).success).toBe(
            false,
        );
    });
});

describe('pickup reopen', () => {
    it('does nothing for a day that is open', async () => {
        await expect(
            onlyLook(reopen, context, { day: TOMORROW }),
        ).rejects.toThrow('niet gesloten');
        expect(calls.carryOutReopening).not.toHaveBeenCalled();
    });
});

describe('pickup move', () => {
    it('moves to a free time with what was seen', async () => {
        await move?.run(context, { order: '#1042', to: 'morgen 17:30' });
        expect(calls.move).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                orderId: 'order_1042',
                overTheLimit: false,
                pickup: { day: TOMORROW, end: '17:45', start: '17:30' },
                seenStart: '2027-01-09T17:00:00.000Z',
                seenState: 'received',
            }),
        });
    });

    it('goes over a full time only with the word full', async () => {
        const asked = { order: '1042', to: 'morgen 17:45' };
        await expect(move?.run(context, asked)).rejects.toThrow('"full"');
        await move?.run(context, { ...asked, words: ['full'] });
        expect(calls.move).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({ overTheLimit: true }),
        });
    });

    it('moves nothing with test', async () => {
        await onlyLook(move, context, { order: '1042', to: 'morgen 17:30' });
        expect(calls.move).not.toHaveBeenCalled();
    });

    it.each(['morgen', '17:30', 'ooit 17:30'])('refuses "%s"', (to) => {
        expect(move?.input.safeParse({ order: '1042', to }).success).toBe(
            false,
        );
    });
});
