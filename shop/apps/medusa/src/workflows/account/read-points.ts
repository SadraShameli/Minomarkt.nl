import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { worthOfPoints } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import type {
    OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import { PointsState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsEntry } from '../../modules/points/models/points-entry.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

const PER_PAGE = 10;

type Entry = InferTypeOf<typeof PointsEntry>;

interface Row {
    readonly balance: number | null;
    readonly entry: Entry;
}

export function rowsOf(entries: readonly Entry[]): Row[] {
    const pending: Row[] = [];
    const final: Row[] = [];
    let balance = 0;
    for (const entry of entries) {
        if (entry.state === PointsState.Pending) {
            pending.push({ balance: null, entry });
        }
        if (entry.state === PointsState.Final) {
            balance += entry.points;
            final.push({ balance, entry });
        }
    }
    return [...pending.reverse(), ...final.reverse()];
}

function valueOf(points: number, valueHundredths: number): number {
    const worth = worthOfPoints(Math.abs(points), valueHundredths);
    return points < 0 ? -worth : worth;
}

async function readNumbers(
    scope: MedusaContainer,
    customerId: string,
    rows: readonly Row[],
): Promise<ReadonlyMap<string, string>> {
    const asked = rows.flatMap(({ entry }) => entry.order_id ?? []);
    if (asked.length === 0) {
        return new Map();
    }
    const { data: own } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id'],
            filters: { customer_id: customerId, id: asked },
        });
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: own.map(({ id }) => id) });
    return new Map(
        records.map(({ order_id, visible_number }) => [
            order_id,
            String(visible_number),
        ]),
    );
}

export async function readPoints(
    scope: MedusaContainer,
    customerId: string,
    { kind, page }: PointsQuestion,
): Promise<OwnPoints> {
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const settings = await readSettings(SettingGroup.Points);
    const [{ balance, pending }, next, entries] = await Promise.all([
        points.readBalance(customerId),
        points.nextExpiry(customerId, settings),
        points.listPointsEntries(
            { customer_id: customerId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        ),
    ]);
    const chosen = rowsOf(entries).filter(
        ({ entry }) => kind === null || entry.kind === kind,
    );
    const shown = chosen.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const numbers = await readNumbers(scope, customerId, shown);
    return {
        balance,
        entries: shown.map(({ balance: after, entry }) => ({
            at: entry.created_at.toISOString(),
            balance: after,
            id: entry.id,
            kind: entry.kind,
            orderNumber: numbers.get(entry.order_id ?? '') ?? null,
            pending: entry.state === PointsState.Pending,
            points: entry.points,
            valueCents: valueOf(
                entry.points,
                entry.point_value ?? settings.pointValueHundredths,
            ),
        })),
        nextExpiry:
            next === null
                ? null
                : { day: dayOf(next.at), points: next.points },
        pending,
        total: chosen.length,
    };
}
