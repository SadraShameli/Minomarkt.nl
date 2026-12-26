import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBot } from '../../src/telegram/bot.ts';
import { handleSaved, readLeftOpen } from '../../src/telegram/updates.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../src/telegram/bot.ts', () => ({ openBot: vi.fn() }));

interface Row {
    attempts: number;
    bot: string;
    content: object;
    error: string | null;
    handled_at: Date | null;
    id: string;
    received_at: Date;
}

const NOW = new Date('2027-01-09T12:00:00.000Z');
const lock = vi.fn((_: string, work: () => Promise<unknown>) => work());
const handleUpdate = vi.fn<(update: object) => Promise<void>>();
let row: Row;

const telegram = {
    listTelegramUpdates: vi.fn(async () =>
        row.handled_at === null ? [row] : [],
    ),
    updateTelegramUpdates: async (change: Partial<Row>) => {
        Object.assign(row, change);
    },
};
const scope = {
    resolve: (name: string) =>
        name === Modules.LOCKING ? { execute: lock } : telegram,
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: NOW });
    handleUpdate.mockReset();
    vi.mocked(openBot).mockResolvedValue({ handleUpdate } as never);
    row = {
        attempts: 0,
        bot: 'kitchen',
        content: { message: { from: { id: 1001 } }, update_id: 7 },
        error: null,
        handled_at: null,
        id: 'tgupd_1',
        received_at: NOW,
    };
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a saved message', () => {
    it('is handled once, one after the other per person', async () => {
        await handleSaved(scope, row.id);
        await handleSaved(scope, row.id);
        expect(handleUpdate).toHaveBeenCalledExactlyOnceWith(row.content);
        expect(lock.mock.calls[0]?.[0]).toBe('telegram:kitchen:1001');
        expect(row).toMatchObject({ attempts: 1, handled_at: NOW });
    });

    it('needs no lock without a person', async () => {
        row.content = { my_chat_member: {}, update_id: 7 };
        await handleSaved(scope, row.id);
        expect(lock).not.toHaveBeenCalled();
        expect(row.handled_at).toEqual(NOW);
    });

    it('stays open after a fault, without its content in the error', async () => {
        handleUpdate.mockRejectedValue(new TypeError('Anna de Vries'));
        await expect(handleSaved(scope, row.id)).rejects.toThrow(
            /^A message from Telegram could not be handled$/,
        );
        expect(row).toMatchObject({
            attempts: 1,
            error: 'TypeError',
            handled_at: null,
        });
    });

    it('is given up after ten minutes', async () => {
        vi.mocked(openBot).mockResolvedValue(null);
        vi.advanceTimersByTime(10 * 60_000 + 1);
        await handleSaved(scope, row.id);
        expect(row).toMatchObject({ error: 'Error', handled_at: new Date() });
    });

    it('is left open for one minute before a job takes it', async () => {
        expect(await readLeftOpen(scope)).toEqual(['tgupd_1']);
        expect(telegram.listTelegramUpdates).toHaveBeenCalledWith(
            {
                handled_at: null,
                received_at: { $lte: new Date(NOW.getTime() - 60_000) },
            },
            expect.anything(),
        );
    });
});
