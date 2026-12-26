import { beforeEach, describe, expect, it, vi } from 'vitest';

import choices from '../../../src/scripts/shop/choices.ts';
import { contextWith, onlyLook } from './person.ts';

const { checkChoiceStock, findWrongChoices, writeLog } = vi.hoisted(() => ({
    checkChoiceStock: vi.fn(),
    findWrongChoices: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/modules/staff/access/log.ts')
    >()),
    writeLog,
}));
vi.mock('../../../src/workflows/catalogue/check-choice-stock.ts', () => ({
    checkChoiceStock,
    findWrongChoices,
}));
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: async () => ({ order_id: 'order_1' }),
}));

const { stock } = choices.works;
const context = contextWith({
    resolve: () => ({
        listOrderRecords: async () => [
            { order_id: 'order_1', visible_number: 1042 },
        ],
    }),
});

beforeEach(() => {
    vi.resetAllMocks();
});

describe('choices stock', () => {
    it('checks all orders, or the one that is named', async () => {
        checkChoiceStock.mockResolvedValue({
            checked: 2,
            repaired: 1,
            wrong: 0,
        });
        expect(await stock?.run(context, {})).toEqual({
            lines: ['Nagekeken: 2 bestellingen. Hersteld: 1. Nog fout: 0.'],
        });
        await stock?.run(context, { order: '#1042' });
        expect(checkChoiceStock.mock.calls.map(([, order]) => order)).toEqual([
            null,
            'order_1',
        ]);
    });

    it('fails when something stays wrong, and logs that', async () => {
        checkChoiceStock.mockResolvedValue({
            checked: 1,
            repaired: 0,
            wrong: 1,
        });
        await expect(stock?.run(context, {})).rejects.toThrow('Nog fout: 1');
        expect(writeLog).toHaveBeenCalledWith(
            context.scope,
            expect.objectContaining({ result: 'failed' }),
        );
    });

    it('names the orders and repairs nothing with test', async () => {
        findWrongChoices.mockResolvedValue({
            checked: 2,
            forNobody: 1,
            wrongOrders: ['order_1'],
        });
        expect(await onlyLook(stock, context, {})).toEqual({
            lines: [
                'Nagekeken: 2 bestellingen.',
                'Te herstellen: #1042.',
                'Vastgehouden zonder bestelling: 1.',
            ],
        });
        expect(checkChoiceStock).not.toHaveBeenCalled();
    });
});
