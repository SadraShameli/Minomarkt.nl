import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { momentOf } from '@minomarkt/shared/dates';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
    carryOutClosing: vi.fn(),
    carryOutReopening: vi.fn(),
    closingLines: vi.fn(),
    move: vi.fn(),
    readInShort: vi.fn(),
    readPickupDay: vi.fn(),
}));

vi.mock('~/workflows/orders/move-order', () => ({
    moveOrder: () => ({ run: calls.move }),
}));
vi.mock('~/workflows/staff-orders/confirm-day', async (load) => ({
    ...(await load<object>()),
    carryOutClosing: calls.carryOutClosing,
    carryOutReopening: calls.carryOutReopening,
    closingLines: calls.closingLines,
    reopeningLines: async () => ['Sluiting opheffen.'],
}));
vi.mock('~/workflows/staff-orders/move-with-question', () => ({
    movingLines: async () => ['Van 18:00 naar 17:30.'],
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ order_id: 'order_1042' }),
}));
vi.mock('~/workflows/staff-orders/read/order-in-short', () => ({
    readInShort: calls.readInShort,
}));
vi.mock('~/workflows/staff-orders/read/pickup-days', () => ({
    readPickupDay: calls.readPickupDay,
}));

const TODAY = '2027-01-09';
const TOMORROW = '2027-01-10';
const CLOSE = ['pickup', 'close', '--day', 'morgen'];
const MOVE = ['pickup', 'move', '--order', '#1042', '--to'];

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    vi.useFakeTimers({
        now: momentOf(TODAY, '11:00'),
        toFake: ['Date'],
    });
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
    it('shows the orders of that day to the owner only', async () => {
        expect((await runCli(...CLOSE, '--dry-run')).exitCode).toBe(1);
        const { output } = await runCli(
            ...CLOSE,
            ...OWNER_CONFIRMS,
            '--dry-run',
        );
        expect(output).toBe('#1042 · 18:00–18:15 · Anna\n');
        expect(calls.closingLines).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            { channel: 'system' },
            TOMORROW,
            '',
        );
        expect(calls.carryOutClosing).not.toHaveBeenCalled();
    });

    it('closes the day with its reason', async () => {
        await runCli(...CLOSE, '--reason', 'Verbouwing', ...OWNER_CONFIRMS);
        expect(calls.carryOutClosing).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            {
                channel: 'system',
                person: expect.objectContaining({
                    id: 'staff_owner',
                }) as unknown,
            },
            expect.objectContaining({ day: TOMORROW, reason: 'Verbouwing' }),
        );
    });

    it('says with --dry-run that a day is closed already', async () => {
        calls.readPickupDay.mockResolvedValue({ closing: {}, times: [] });
        const { exitCode, output } = await runCli(
            ...CLOSE,
            ...OWNER_CONFIRMS,
            '--dry-run',
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('al gesloten');
    });

    it.each(['2027-01-08', '31-2-2027'])(
        'refuses a day that is over or does not exist: %s',
        async (day) => {
            const { exitCode } = await runCli(
                ...CLOSE,
                '--day',
                day,
                ...OWNER_CONFIRMS,
                '--dry-run',
            );
            expect(exitCode).toBe(1);
            expect(calls.closingLines).not.toHaveBeenCalled();
        },
    );
});

describe('pickup reopen', () => {
    it('says with --dry-run that a day is open', async () => {
        const { exitCode, output } = await runCli(
            'pickup',
            'reopen',
            '--day',
            TOMORROW,
            '--dry-run',
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('niet gesloten');
        expect(calls.carryOutReopening).not.toHaveBeenCalled();
    });
});

describe('pickup move', () => {
    it('moves to a free time with what was seen', async () => {
        await runCli(...MOVE, 'morgen 17:30', ...OWNER_CONFIRMS);
        expect(calls.move).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                orderId: 'order_1042',
                overTheLimit: false,
                pickup: { day: TOMORROW, end: '17:45', start: '17:30' },
                seenStart: momentOf(TODAY, '18:00').toISOString(),
                seenState: 'received',
            }) as unknown,
        });
    });

    it('goes over a full time only with --full', async () => {
        const asked = [...MOVE, 'morgen 17:45', ...OWNER_CONFIRMS];
        expect((await runCli(...asked)).output).toContain('--full');
        expect(calls.move).not.toHaveBeenCalled();
        await runCli(...asked, '--full');
        expect(calls.move).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({ overTheLimit: true }) as unknown,
        });
    });

    it('moves nothing with --dry-run', async () => {
        const { exitCode } = await runCli(...MOVE, 'morgen 17:30', '--dry-run');
        expect(exitCode).toBe(0);
        expect(calls.move).not.toHaveBeenCalled();
    });

    it.each(['morgen', '17:30', 'ooit 17:30'])('refuses "%s"', async (to) => {
        const { exitCode, output } = await runCli(
            ...MOVE,
            to,
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('--to');
    });
});
