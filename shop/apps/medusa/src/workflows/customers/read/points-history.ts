import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { type PointsKind, PointsState } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { POINTS_MODULE } from '../../../modules/points/index.ts';
import type { PointsEntry } from '../../../modules/points/models/points-entry.ts';
import type { PointsService } from '../../../modules/points/service.ts';
import { readStaffNames } from './staff-names.ts';

export const POINTS_PER_PAGE = 20;

type Entry = InferTypeOf<typeof PointsEntry>;

export interface PointsLine {
    readonly at: Moment;
    readonly expiresOn: Day | null;
    readonly id: string;
    readonly kind: PointsKind;
    readonly order: { readonly id: string; readonly number: string } | null;
    readonly person: NamedPerson | null;
    readonly points: number;
    readonly reason: string;
    readonly state: PointsState;
}

export interface PointsHistory {
    readonly entries: readonly PointsLine[];
    readonly total: number;
    readonly waiting: readonly PointsLine[];
}

export async function readNumbers(
    scope: MedusaContainer,
    entries: readonly Pick<Entry, 'order_id'>[],
): Promise<ReadonlyMap<string, string>> {
    const ids = [...new Set(entries.flatMap((entry) => entry.order_id ?? []))];
    if (ids.length === 0) {
        return new Map();
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: ids },
            { select: ['id', 'order_id', 'visible_number'] },
        );
    return new Map(
        records.map((record) => [
            record.order_id,
            String(record.visible_number),
        ]),
    );
}

export async function readPointsHistory(
    scope: MedusaContainer,
    customerId: string,
    page = 1,
): Promise<PointsHistory> {
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const newestFirst = {
        order: { created_at: 'DESC', id: 'DESC' },
    } as const;
    const [[entries, total], waiting] = await Promise.all([
        points.listAndCountPointsEntries(
            { customer_id: customerId, state: { $ne: PointsState.Void } },
            {
                ...newestFirst,
                skip: (page - 1) * POINTS_PER_PAGE,
                take: POINTS_PER_PAGE,
            },
        ),
        points.listPointsEntries(
            {
                customer_id: customerId,
                state: [PointsState.Held, PointsState.Pending],
            },
            newestFirst,
        ),
    ]);
    const all = [...entries, ...waiting];
    const [numbers, names] = await Promise.all([
        readNumbers(scope, all),
        readStaffNames(
            scope,
            all.map(({ person }) => person),
        ),
    ]);
    const show = (entry: Entry): PointsLine => {
        const number =
            entry.order_id === null ? undefined : numbers.get(entry.order_id);
        return {
            at: entry.created_at.toISOString(),
            expiresOn: entry.expires_at && dayOf(entry.expires_at),
            id: entry.id,
            kind: entry.kind,
            order:
                entry.order_id !== null && number !== undefined
                    ? { id: entry.order_id, number }
                    : null,
            person:
                entry.person === null
                    ? null
                    : (names.get(entry.person) ?? null),
            points: entry.points,
            reason: entry.reason ?? '',
            state: entry.state,
        };
    };
    return {
        entries: entries.map(show),
        total,
        waiting: waiting.map(show),
    };
}
