import {
    OWNER_CONFIRMS,
    registerServices,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';

const { checkChoiceStock, findWrongChoices, writeLog } = vi.hoisted(() => ({
    checkChoiceStock: vi.fn(),
    findWrongChoices: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog,
}));
vi.mock('~/workflows/catalogue/check-choice-stock', () => ({
    checkChoiceStock,
    findWrongChoices,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ order_id: 'order_1' }),
}));

const STOCK = ['choices', 'stock'];

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    registerServices({
        [ORDERS_MODULE]: {
            listOrderRecords: async () => [
                { order_id: 'order_1', visible_number: 1042 },
            ],
        },
    });
});

describe('choices stock', () => {
    it('checks all orders, or the one that is named', async () => {
        checkChoiceStock.mockResolvedValue({
            checked: 2,
            repaired: 1,
            wrong: 0,
        });
        expect((await runCli(...STOCK, ...OWNER_CONFIRMS)).output).toContain(
            'Nagekeken: 2 bestellingen. Hersteld: 1. Nog fout: 0.',
        );
        await runCli(...STOCK, '--order', '#1042', ...OWNER_CONFIRMS);
        expect(
            checkChoiceStock.mock.calls.map(([, order]): unknown => order),
        ).toEqual([null, 'order_1']);
    });

    it('fails when something stays wrong, and logs that', async () => {
        checkChoiceStock.mockResolvedValue({
            checked: 1,
            repaired: 0,
            wrong: 1,
        });
        const { exitCode, output } = await runCli(...STOCK, ...OWNER_CONFIRMS);
        expect(exitCode).toBe(1);
        expect(output).toContain('Nog fout: 1');
        expect(writeLog).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ result: 'failed' }),
        );
    });

    it('names the orders and repairs nothing with --dry-run', async () => {
        findWrongChoices.mockResolvedValue({
            checked: 2,
            forNobody: 1,
            wrongOrders: ['order_1'],
        });
        expect((await runCli(...STOCK, '--dry-run')).output).toBe(
            [
                'Nagekeken: 2 bestellingen.',
                'Te herstellen: #1042.',
                'Vastgehouden zonder bestelling: 1.\n',
            ].join('\n'),
        );
        expect(checkChoiceStock).not.toHaveBeenCalled();
    });
});
