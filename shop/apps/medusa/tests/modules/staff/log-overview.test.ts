import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import {
    LogFilters,
    noteLogRead,
    readLog,
} from '../../../src/modules/staff/log-overview.ts';

const { listOrderRecords, writeLog } = vi.hoisted(() => ({
    listOrderRecords: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/log.ts', () => ({ writeLog }));

const where = vi.fn();
const whereRaw = vi.fn();
let rows: object[] = [];

function pretendTable() {
    const query = {
        clone: () => query,
        count: () => ({ first: async () => ({ total: String(rows.length) }) }),
        leftJoin: () => query,
        limit: () => query,
        offset: async () => rows,
        orderBy: () => query,
        select: () => query,
        where,
        whereNull: () => query,
        whereRaw,
    };
    return query;
}

const services: Readonly<Record<string, unknown>> = {
    [ContainerRegistrationKeys.PG_CONNECTION]: pretendTable,
    [ORDERS_MODULE]: { listOrderRecords },
};
const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;
const PAGE = { page: 1, perPage: 50 };
const ROW = {
    action: 'order.step_many',
    channel: Channel.Dashboard,
    details: { orders: ['order_1', 'order_2'] },
    id: 'log_1',
    name: 'Invented Person',
    person: 'staff_1',
    result: 'done',
    role: Role.Staff,
    subject: null,
    time: '2030-01-09T12:00:00.000Z',
};

beforeEach(() => {
    vi.resetAllMocks();
    rows = [ROW];
    listOrderRecords.mockResolvedValue([]);
});

describe('reading the log', () => {
    it('combines filters, with days as they are in the shop', async () => {
        await readLog(
            scope,
            {
                channel: Channel.Dashboard,
                from: '2030-01-09',
                person: 'staff_1',
                result: 'refused',
                until: '2030-01-09',
            },
            PAGE,
        );
        expect(where.mock.calls).toEqual([
            ['action_log.channel', 'dashboard'],
            ['action_log.person', 'staff_1'],
            ['action_log.result', 'refused'],
            ['action_log.time', '>=', new Date('2030-01-08T23:00:00.000Z')],
            ['action_log.time', '<', new Date('2030-01-09T23:00:00.000Z')],
        ]);
    });

    it('finds an order in an action on several orders', async () => {
        listOrderRecords.mockResolvedValue([
            { order_id: 'order_1', visible_number: 101 },
        ]);
        const { lines, total } = await readLog(scope, { order: '#101' }, PAGE);
        expect(whereRaw.mock.calls[0]?.[1]).toEqual([
            'order_1',
            'order_1',
            '["order_1"]',
        ]);
        expect(total).toBe(1);
        expect(lines[0]?.person).toEqual({
            id: 'staff_1',
            name: 'Invented Person',
        });
    });

    it('finds nothing for an order that does not exist', async () => {
        expect(await readLog(scope, { order: '999' }, PAGE)).toEqual({
            lines: [],
            total: 0,
        });
    });

    it('gives the number of the order to open', async () => {
        rows = [{ ...ROW, subject: 'order_1' }];
        listOrderRecords.mockResolvedValue([
            { order_id: 'order_1', visible_number: 101 },
        ]);
        const { lines } = await readLog(scope, {}, PAGE);
        expect(lines[0]?.order).toEqual({ id: 'order_1', number: '101' });
    });

    it('refuses an unknown filter', () => {
        expect(LogFilters.safeParse({ result: 'other' }).success).toBe(false);
        expect(LogFilters.safeParse({ delete: 'all' }).success).toBe(false);
    });
});

describe('who read the log', () => {
    it('is written with the names of the filters only', async () => {
        await noteLogRead(
            scope,
            {
                channel: Channel.Dashboard,
                person: {
                    kind: ActorKind.Staff,
                    name: 'Invented Owner',
                    role: Role.Owner,
                    staffId: 'staff_owner',
                },
            },
            { order: '101', person: 'staff_1' },
        );
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({
                action: 'log.view',
                details: { filters: ['order', 'person'], type: undefined },
            }),
        );
    });
});
