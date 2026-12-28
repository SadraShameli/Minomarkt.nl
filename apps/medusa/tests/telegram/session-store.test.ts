import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    forgetShown,
    FORM_WORKS_FOR_IN_MS,
    FORMS_VERSION,
    formStorage,
    keyOfForm,
    readArgument,
    readShownTooLong,
    rememberShown,
    removeOldForm,
    saveArgument,
    saveArguments,
} from '~/telegram/session-store';

interface Row {
    content: object;
    expires_at: Date;
    id: string;
    key: string;
}

type NewRow = Omit<Row, 'id'>;

interface Wanted {
    expires_at?: { $gt?: Date; $lte?: Date };
    key: string | { $like: string };
}

const DAY_IN_MS = 86_400_000;
const BOT = 'kitchen';
const STATE = {
    state: { note: [{ interrupts: [], replay: { receive: [], send: [] } }] },
    version: [0, FORMS_VERSION] as [0, number],
};

let rows: Row[];

function fits({ expires_at, key }: Row, wanted: Wanted): boolean {
    const isKey =
        typeof wanted.key === 'string'
            ? key === wanted.key
            : key.startsWith(wanted.key.$like.slice(0, -1));
    const { $gt, $lte } = wanted.expires_at ?? {};
    return (
        isKey &&
        ($gt === undefined || expires_at > $gt) &&
        ($lte === undefined || expires_at <= $lte)
    );
}

const service = {
    createTelegramSessions: async (made: NewRow | NewRow[]) => {
        for (const row of [made].flat()) {
            if (rows.some(({ key }) => key === row.key)) {
                throw new Error('This key exists');
            }
            rows.push({ ...row, id: `tgses_${rows.length + 1}` });
        }
    },
    deleteTelegramSessions: async (wanted: Wanted) => {
        rows = rows.filter((row) => !fits(row, wanted));
    },
    listTelegramSessions: async (wanted: Wanted) =>
        rows.filter((row) => fits(row, wanted)),
    updateTelegramSessions: async (change: Row) => {
        const row = rows.find(({ id }) => id === change.id);
        Object.assign(row ?? {}, change);
    },
};

const scope = { resolve: () => service } as unknown as MedusaContainer;
const { adapter, prefix, version } = formStorage(scope, BOT);

beforeEach(() => {
    rows = [];
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a form', () => {
    it('has a key per bot and person', () => {
        const from = { first_name: 'Invented', id: 1001, is_bot: false };
        expect(keyOfForm({ from }, BOT)).toBe('kitchen:1001');
        expect(keyOfForm({ from: undefined }, BOT)).toBeUndefined();
        expect({ prefix, version }).toEqual({
            prefix: 'form:',
            version: FORMS_VERSION,
        });
    });

    it('is found again, also after a restart', async () => {
        await adapter.write('form:1', STATE);
        expect(await formStorage(scope, BOT).adapter.read('form:1')).toEqual(
            STATE,
        );
        await adapter.delete('form:1');
        expect(await adapter.read('form:1')).toBeUndefined();
    });

    it('counts as not there after 15 minutes without an answer', async () => {
        await adapter.write('form:1', STATE);
        vi.advanceTimersByTime(FORM_WORKS_FOR_IN_MS - 1);
        expect(await adapter.read('form:1')).toEqual(STATE);
        vi.advanceTimersByTime(1);
        expect(await adapter.read('form:1')).toBeUndefined();
    });

    it('starts again in the row that expired', async () => {
        await adapter.write('form:1', STATE);
        vi.advanceTimersByTime(FORM_WORKS_FOR_IN_MS);
        await adapter.write('form:1', STATE);
        expect(rows).toHaveLength(1);
        expect(await adapter.read('form:1')).toEqual(STATE);
    });
});

describe('a form of an older version', () => {
    const context = {
        from: { first_name: 'Invented', id: 1001, is_bot: false },
    };

    it('is removed, once', async () => {
        await adapter.write('form:kitchen:1001', {
            ...STATE,
            version: [0, FORMS_VERSION - 1],
        });
        expect(await removeOldForm(scope, BOT, context)).toBe(true);
        expect(await removeOldForm(scope, BOT, context)).toBe(false);
    });

    it('is left alone when it is of this version', async () => {
        await adapter.write('form:kitchen:1001', STATE);
        expect(await removeOldForm(scope, BOT, context)).toBe(false);
        expect(rows).toHaveLength(1);
    });
});

describe('a long argument', () => {
    it('stays 7 days behind a short code', async () => {
        const subject = await saveArgument(scope, 'Anna de Vries');
        expect(subject).toMatch(/^~[\w-]{12}$/);
        expect(await readArgument(scope, subject)).toBe('Anna de Vries');
        vi.advanceTimersByTime(7 * DAY_IN_MS);
        expect(await readArgument(scope, subject)).toBeNull();
    });

    it('is saved for a whole list at once, in its order', async () => {
        const subjects = await saveArguments(scope, ['Anna', 'Bram']);
        expect(new Set(subjects).size).toBe(2);
        expect(
            await Promise.all(
                subjects.map((subject) => readArgument(scope, subject)),
            ),
        ).toEqual(['Anna', 'Bram']);
    });

    it('is not needed for a short one', async () => {
        expect(await readArgument(scope, '1234')).toBe('1234');
    });
});

describe('a personal screen that was shown', () => {
    const shown = { bot: BOT, chat: '1001', isFile: false, messageId: 55 };

    it('is due after 90 days, until it is forgotten', async () => {
        await rememberShown(scope, shown);
        expect(await readShownTooLong(scope, 10)).toEqual([]);
        vi.advanceTimersByTime(90 * DAY_IN_MS);
        expect(await readShownTooLong(scope, 10)).toEqual([shown]);
        await forgetShown(scope, shown);
        expect(await readShownTooLong(scope, 10)).toEqual([]);
    });
});
