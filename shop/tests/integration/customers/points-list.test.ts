import { randomUUID } from 'node:crypto';

import {
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import {
    PointsCause,
    type PointsService,
} from '../../../apps/medusa/src/modules/points/service.ts';
import { PointsFilter } from '../../../apps/medusa/src/workflows/customers/points-filter.ts';
import {
    PointsListQuestion,
    readPointsList,
} from '../../../apps/medusa/src/workflows/customers/read/points-list.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer } from './invented-people.ts';

let shop: StartedShop;
let points: PointsService;
let rich: string;
let negative: string;
let waiting: string;

async function customerWith(
    ...entries: readonly (readonly [number, PointsState])[]
): Promise<string> {
    const id = await makeCustomer(shop.scope, {
        email: `${randomUUID()}@example.test`,
        first_name: 'Noor',
        last_name: 'Verzonnen',
    });
    await points.createPointsEntries(
        entries.map(([amount, state]) => ({
            cause: PointsCause.Correction,
            customer_id: id,
            key: randomUUID(),
            kind: amount > 0 ? PointsKind.Earned : PointsKind.Reversed,
            points: amount,
            state,
        })),
    );
    return id;
}

async function ask(filter: PointsFilter) {
    const found = await readPointsList(
        shop.scope,
        PointsListQuestion.parse({ filter }),
    );
    return {
        ids: found.customers.map(({ customerId }) => customerId),
        sum: found.sum,
        total: found.total,
    };
}

beforeAll(async () => {
    shop = await startShop();
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
    rich = await customerWith(
        [200, PointsState.Final],
        [99, PointsState.Void],
    );
    negative = await customerWith([-20, PointsState.Final]);
    waiting = await customerWith([15, PointsState.Pending]);
});

afterAll(() => shop?.stop());

describe('readPointsList', () => {
    it.each([
        [PointsFilter.All, () => [rich, negative], 180],
        [PointsFilter.Negative, () => [negative], -20],
        [PointsFilter.Pending, () => [waiting], 0],
        [PointsFilter.Expiring, () => [], 0],
    ])('shows the filter %s', async (filter, expected, sum) => {
        const ids = expected();
        expect(await ask(filter)).toEqual({ ids, sum, total: ids.length });
    });
});
