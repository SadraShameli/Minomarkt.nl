import type { MedusaContainer } from '@medusajs/framework/types';
import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { confirmStockAlert } from '~/workflows/stock-alerts/confirm-stock-alert';
import {
    readStopCode,
    stopAddressOf,
} from '~/workflows/stock-alerts/open-alert';
import { stopStockAlert } from '~/workflows/stock-alerts/stop-stock-alert';

import { alertRow, CONFIRMED_AT, InventedPeople, scopeWith } from './people';

const KEY = 'invented-person-key';

const calls = vi.hoisted(() => ({
    listOneTimeLinks: vi.fn(),
    queue: vi.fn(),
    readSettings: vi.fn(),
    updateOneTimeLinks: vi.fn(),
    useLink: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ PERSON_KEY: KEY }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    readCatalogue: async () => ({ dishes: [makeDish('dish')] }),
}));
vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        queueMessage: sdk.createStep(
            'queue-message',
            async (input: unknown) =>
                new sdk.StepResponse(await calls.queue(input)),
        ),
    };
});

let people: InventedPeople;
let scope: MedusaContainer;

function confirm() {
    return confirmStockAlert(scope).run({
        input: { code: 'invented', language: 'fa' },
    });
}

function stopCode(): string {
    const [, query] = stopAddressOf('stockal_1', KEY).split('?', 2);
    return new URLSearchParams(query).get('stop') ?? '';
}

async function problemOf(work: Promise<unknown>) {
    const error: unknown = await work.catch((error: unknown) => error);
    return readProblem(error)?.code;
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettings.mockResolvedValue({
        kinds: { stock_alert_confirm: true },
    });
    calls.listOneTimeLinks.mockResolvedValue([]);
    calls.queue.mockResolvedValue({ id: 'msg_1' });
    calls.useLink.mockResolvedValue({ id: 'link_1', subject: 'stockal_1' });
    people = Object.assign(new InventedPeople(), {
        listOneTimeLinks: calls.listOneTimeLinks,
        updateOneTimeLinks: calls.updateOneTimeLinks,
        useLink: calls.useLink,
    });
    people.rows = [alertRow({ confirmed_at: null })];
    scope = scopeWith(people);
});

describe('confirming a stock alert', () => {
    it('writes the moment and tells that it is on', async () => {
        await confirm();
        expect(people.rows[0]?.confirmed_at).toBeInstanceOf(Date);
        expect(people.rows[0]?.language).toBe('fa');
        expect(calls.queue).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                key: 'account:stock_alert_confirmed:link_1',
                kind: 'stock_alert_confirmed',
                language: 'fa',
            }),
        );
    });

    it('says the same for a second press', async () => {
        people.rows = [alertRow()];
        calls.listOneTimeLinks.mockResolvedValue([
            { id: 'link_1', subject: 'stockal_1', used_at: CONFIRMED_AT },
        ]);
        await confirm();
        expect(calls.useLink).not.toHaveBeenCalled();
        expect(calls.queue).not.toHaveBeenCalled();
    });

    it('leaves nothing behind when the mail cannot be queued', async () => {
        calls.queue.mockRejectedValue(new Error('no database'));
        await expect(confirm()).rejects.toThrow();
        expect(people.rows[0]?.confirmed_at).toBeNull();
        expect(people.rows[0]?.language).toBe('nl');
        expect(calls.updateOneTimeLinks).toHaveBeenCalledWith({
            id: 'link_1',
            used_at: null,
        });
    });

    it('does not know a link whose wish was erased', async () => {
        people.rows = [];
        expect(await problemOf(confirm())).toBe(ProblemCode.LinkUnknown);
    });
});

describe('stopping a stock alert', () => {
    it('stops with the code of the mail, also twice', async () => {
        const input = { code: stopCode() };
        await stopStockAlert(scope).run({ input });
        const stoppedAt = people.rows[0]?.stopped_at;
        expect(stoppedAt).toBeInstanceOf(Date);
        await stopStockAlert(scope).run({ input });
        expect(people.rows[0]?.stopped_at).toBe(stoppedAt);
    });

    it.each([
        ['another alert', () => stopCode().replace('_1', '_2')],
        ['no signature', () => 'stockal_1'],
        ['another key', () => stopAddressOf('stockal_1', 'other-key')],
    ])('refuses a code with %s', async (_name, code) => {
        const input = { code: code() };
        expect(await problemOf(stopStockAlert(scope).run({ input }))).toBe(
            ProblemCode.LinkUnknown,
        );
        expect(people.rows[0]?.stopped_at).toBeNull();
    });

    it('reads only its own signature', () => {
        expect(readStopCode(stopCode(), KEY)).toBe('stockal_1');
        expect(readStopCode(stopCode(), 'other-key')).toBeNull();
    });
});

it('refuses both while the function is off', async () => {
    calls.readSettings.mockResolvedValue({
        kinds: { stock_alert_confirm: false },
    });
    expect(await problemOf(confirm())).toBe(ProblemCode.MessageOff);
    expect(
        await problemOf(
            stopStockAlert(scope).run({ input: { code: stopCode() } }),
        ),
    ).toBe(ProblemCode.MessageOff);
});
