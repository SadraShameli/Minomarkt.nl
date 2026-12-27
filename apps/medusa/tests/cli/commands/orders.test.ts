import {
    BY_COOK,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { logView, readBoard } = vi.hoisted(() => ({
    logView: vi.fn(),
    readBoard: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    logView,
}));
vi.mock('~/workflows/staff-orders/read/board', () => ({
    BoardFilter: { All: 'all' },
    BoardShown: { All: 'all', Finished: 'finished', Open: 'open' },
    readBoard,
}));
vi.mock('~/workflows/reports/read/preorders', () => ({
    readPreorders: async () => ({
        blocks: [
            {
                columns: ['Gerecht', 'Besteld'],
                kind: 'table',
                rows: [
                    [
                        { kind: 'text', value: 'Kumpir' },
                        { kind: 'count', value: 3 },
                    ],
                ],
                title: 'Afhalen 10 jan 2027',
            },
        ],
    }),
}));

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    readBoard.mockResolvedValue({
        broken: [{ id: 'order_9', number: '9' }],
        day: { times: [{ orders: [inventShort(1042)] }] },
        open: { groups: [{ orders: [inventShort(1043)] }] },
    });
});

describe('orders', () => {
    it('shows today, with the chosen state, and logs the view', async () => {
        expect(
            await runForRows(
                'orders',
                'today',
                '--state',
                'finished',
                ...BY_COOK,
            ),
        ).toMatchObject([
            { bestelling: '#1042', naam: 'Anna Voorbeeld' },
            { bestelling: '#9', status: 'Kan niet worden getoond' },
        ]);
        expect(readBoard).toHaveBeenCalledWith(expect.anything(), {
            day: null,
            filter: 'all',
            shown: 'finished',
        });
        expect(logView).toHaveBeenCalledOnce();
    });

    it('shows everything that is open', async () => {
        expect(await runForRows('orders', 'open', ...BY_COOK)).toMatchObject([
            { bestelling: '#1043' },
            { bestelling: '#9' },
        ]);
    });

    it.each(['open', 'today'])('%s asks who looks', async (word) => {
        expect((await runCli('orders', word)).exitCode).toBe(1);
        expect(readBoard).not.toHaveBeenCalled();
    });
});

describe('preorders', () => {
    it('gives one row per dish with its day', async () => {
        expect(await runForRows('preorders')).toEqual([
            { besteld: 3, dag: 'Afhalen 10 jan 2027', gerecht: 'Kumpir' },
        ]);
    });
});
