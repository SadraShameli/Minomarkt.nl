import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { CONNECTIONS } from '@minomarkt/medusa/src/database-pool';
import { CONTENT_CONNECTIONS } from '@minomarkt/web/src/database-pool';
import { SHOP_FOLDER } from '@minomarkt/infra/final-round/missing';
import {
    describeApplications,
    Place,
    Program,
    RELEASED_PROGRAMS,
    UpdateOrder,
} from '@minomarkt/infra/release/applications';

const KEPT_FOR_POSTGRES = 3;
const SHORT_QUESTIONS = 13;

const POOLS: ReadonlyMap<Program, number> = new Map([
    [Program.Medusa, CONNECTIONS.server],
    [Program.Web, CONTENT_CONNECTIONS],
    [Program.Worker, CONNECTIONS.worker],
]);

function readMostConnections(): number {
    const settings = readFileSync(
        join(SHOP_FOLDER, 'infra/postgres/postgresql.conf'),
        'utf8',
    );
    return Number(/^max_connections = (\d+)$/m.exec(settings)?.[1]);
}

it.each(Object.values(Place))(
    'all programs of %s fit in PostgreSQL during a release',
    (place) => {
        const applications = describeApplications(place);
        const all = [...POOLS.values()].reduce((sum, pool) => sum + pool, 0);
        const secondCopies = RELEASED_PROGRAMS.map((released) => {
            const order = applications.find(
                ({ program }) => program === released,
            )?.order;
            return order === UpdateOrder.StopFirst
                ? 0
                : (POOLS.get(released) ?? 0);
        });
        const oneCommand = CONNECTIONS.server;

        expect(
            all + Math.max(...secondCopies) + oneCommand + SHORT_QUESTIONS,
        ).toBeLessThanOrEqual(readMostConnections() - KEPT_FOR_POSTGRES);
    },
);
