import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBot } from '~/telegram/bot';
import { handleSaved, readLeftOpen } from '~/telegram/updates';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/telegram/bot', () => ({ openBot: vi.fn() }));

interface Row {
    attempts: number;
    bot: string;
    content: object;
    error: string | null;
    handled_at: Date | null;
    id: string;
    number: number;
    received_at: Date;
}

const NOW = new Date('2027-01-09T12:00:00.000Z');
const lock = vi.fn((_: string, work: () => Promise<unknown>) => work());
const handleUpdate = vi.fn<(update: object) => Promise<void>>();
let row: Row;
let others: Row[];

interface Question {
    readonly attempts?: number;
    readonly id?: string;
    readonly number?: { readonly $lt: number };
}

const telegram = {
    listTelegramUpdates: vi.fn(async ({ attempts, id, number }: Question) =>
        [...others, row]
            .filter(
                (one) =>
                    one.handled_at === null &&
                    (id === undefined || one.id === id) &&
                    (attempts === undefined || one.attempts === attempts) &&
                    (number === undefined || one.number < number.$lt),
            )
            .toSorted((one, other) => one.number - other.number),
    ),
    updateTelegramUpdates: async ({
        id,
        ...change
    }: Partial<Row> & Pick<Row, 'id'>) => {
        Object.assign(
            [...others, row].find((one) => one.id === id) ?? {},
            change,
        );
    },
};

function pressOf(person: number, number: number, attempts = 0): Row {
    return {
        attempts,
        bot: 'kitchen',
        content: {
            callback_query: { from: { id: person } },
            update_id: number,
        },
        error: null,
        handled_at: null,
        id: `tgupd_of_${number}`,
        number,
        received_at: NOW,
    };
}

function handledNumbers(): unknown[] {
    return handleUpdate.mock.calls.map(([update]) =>
        'update_id' in update ? update.update_id : null,
    );
}
const scope = {
    resolve: (name: string) =>
        name === Modules.LOCKING ? { execute: lock } : telegram,
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: NOW });
    handleUpdate.mockReset();
    vi.mocked(openBot).mockResolvedValue({ handleUpdate } as never);
    others = [];
    row = {
        attempts: 0,
        bot: 'kitchen',
        content: { message: { from: { id: 1001 } }, update_id: 7 },
        error: null,
        handled_at: null,
        id: 'tgupd_1',
        number: 7,
        received_at: NOW,
    };
});

afterEach(() => {
    vi.useRealTimers();
});

describe('two presses of one person', () => {
    it('are handled in the order in which they were pressed', async () => {
        others = [pressOf(1001, 6), pressOf(1001, 5), pressOf(1001, 8)];
        await handleSaved(scope, row.id);
        expect(handledNumbers()).toEqual([5, 6, 7]);
        await handleSaved(scope, 'tgupd_of_5');
        expect(handledNumbers()).toEqual([5, 6, 7]);
    });

    it('do not wait for one that failed, or for another person', async () => {
        others = [pressOf(1001, 5, 1), pressOf(1002, 6)];
        await handleSaved(scope, row.id);
        expect(handledNumbers()).toEqual([7]);
    });

    it('go on when the first one fails', async () => {
        others = [pressOf(1001, 6)];
        handleUpdate.mockRejectedValueOnce(new Error('Invented fault'));
        await handleSaved(scope, row.id);
        expect(handledNumbers()).toEqual([6, 7]);
        expect(others[0]).toMatchObject({ attempts: 1, handled_at: null });
        expect(row.handled_at).toEqual(NOW);
    });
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
