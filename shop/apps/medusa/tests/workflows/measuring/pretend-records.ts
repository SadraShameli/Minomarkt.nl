import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { vi } from 'vitest';

import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { makeRecord } from './pretend-order.ts';

export type Row = Record<string, unknown>;

export function pretendRecords(
    measured: Readonly<Record<string, unknown>>,
    isAsked: (row: Row, filters: Row) => boolean,
) {
    const rows: Row[] = Object.entries(measured).map(([id, measuring]) => ({
        ...makeRecord({ measuring, order_id: id }),
        id,
    }));
    const listOrderRecords = vi.fn(async (filters: Row) =>
        rows.filter((row) => row.measuring !== null && isAsked(row, filters)),
    );
    const updateOrderRecords = vi.fn(
        async ({
            data,
            selector,
        }: {
            data: Row;
            selector: { id: string[] };
        }) => {
            for (const row of rows) {
                if (selector.id.includes(String(row.id))) {
                    Object.assign(row, data);
                }
            }
        },
    );
    const scope: MedusaContainer = createMedusaContainer();
    scope.register({
        [ORDERS_MODULE]: asValue({ listOrderRecords, updateOrderRecords }),
    });
    return {
        listOrderRecords,
        measured: () =>
            rows
                .filter(({ measuring }) => measuring !== null)
                .map(({ id }) => id),
        scope,
    };
}
