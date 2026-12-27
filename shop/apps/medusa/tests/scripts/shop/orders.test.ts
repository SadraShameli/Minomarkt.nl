import { beforeEach, describe, expect, it, vi } from 'vitest';

import orders from '~/scripts/shop/orders';
import preorders from '~/scripts/shop/preorders';
import { WITHOUT_WORD } from '~/scripts/shop-runner/define-command';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { contextWith } from './person.ts';

const { logView, readBoard } = vi.hoisted(() => ({
    logView: vi.fn(),
    readBoard: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<
        typeof import('~/modules/staff/access/log')
    >()),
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

const { open, today } = orders.works;
const context = contextWith();

beforeEach(() => {
    vi.resetAllMocks();
    readBoard.mockResolvedValue({
        broken: [{ id: 'order_9', number: '9' }],
        day: { times: [{ orders: [inventShort(1042)] }] },
        open: { groups: [{ orders: [inventShort(1043)] }] },
    });
});

describe('orders', () => {
    it('shows today, with the chosen state, and logs the view', async () => {
        const answer = await today?.run(context, { state: 'finished' });
        expect(answer).toMatchObject({
            rows: [
                { bestelling: '#1042', naam: 'Anna Voorbeeld' },
                { bestelling: '#9', status: 'Kan niet worden getoond' },
            ],
        });
        expect(readBoard).toHaveBeenCalledWith(context.scope, {
            day: null,
            filter: 'all',
            shown: 'finished',
        });
        expect(logView).toHaveBeenCalledOnce();
    });

    it('shows everything that is open', async () => {
        expect(await open?.run(context, {})).toMatchObject({
            rows: [{ bestelling: '#1043' }, { bestelling: '#9' }],
        });
    });
});

describe('preorders', () => {
    it('gives one row per dish with its day', async () => {
        const work = preorders.works[WITHOUT_WORD];
        expect(await work?.run(context, {})).toEqual({
            rows: [
                { besteld: 3, dag: 'Afhalen 10 jan 2027', gerecht: 'Kumpir' },
            ],
        });
    });
});
