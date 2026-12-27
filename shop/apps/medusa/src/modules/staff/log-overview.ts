import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { addDays, momentOf } from '@minomarkt/shared/dates';
import { Day, Id } from '@minomarkt/shared/shapes/basics';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    type ReportFileType,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { ORDERS_MODULE } from '../orders/index.ts';
import type { OrdersService } from '../orders/service.ts';
import { LoggedAction } from './access/log-details.ts';
import { writeLog } from './access/log.ts';
import type { StaffReader } from './overview.ts';

const START_OF_DAY = '00:00';
const VIEW_COUNTS_FOR_IN_MS = 10 * 60_000;

export const LogFilters = z
    .strictObject({
        action: z.enum(LoggedAction),
        channel: z.enum(Channel),
        from: Day,
        order: z
            .string()
            .trim()
            .regex(/^#?\d{1,12}$/),
        person: Id,
        result: z.enum(ActionResult),
        until: Day,
    })
    .partial();

export type LogFilters = z.infer<typeof LogFilters>;

export interface LogPage {
    readonly page: number;
    readonly perPage: number;
}

const StoredLine = z.object({
    action: z.string(),
    channel: z.enum(Channel),
    details: z.record(z.string(), z.unknown()).nullable(),
    id: z.string(),
    name: z.string().nullable(),
    person: z.string().nullable(),
    result: z.enum(ActionResult),
    role: z.enum(Role).nullable(),
    subject: z.string().nullable(),
    time: z.coerce.date(),
});

export interface LogLine {
    readonly action: string;
    readonly channel: Channel;
    readonly details: Readonly<Record<string, unknown>>;
    readonly id: string;
    readonly order: { readonly id: string; readonly number: string } | null;
    readonly person: { readonly id: string; readonly name: string } | null;
    readonly result: ActionResult;
    readonly role: Role | null;
    readonly subject: string | null;
    readonly time: string;
}

export interface LogOverview {
    readonly lines: readonly LogLine[];
    readonly total: number;
}

const NOTHING: LogOverview = { lines: [], total: 0 };

function ordersOf(scope: MedusaContainer): OrdersService {
    return scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function findOrder(
    scope: MedusaContainer,
    number: string,
): Promise<string | null> {
    const [record] = await ordersOf(scope).listOrderRecords(
        { visible_number: Number(number.replace('#', '')) },
        { select: ['order_id'], take: 1 },
    );
    return record?.order_id ?? null;
}

async function readOrderNumbers(
    scope: MedusaContainer,
    subjects: readonly (string | null)[],
): Promise<ReadonlyMap<string, string>> {
    const ids = [...new Set(subjects.filter((id) => id !== null))];
    if (ids.length === 0) {
        return new Map();
    }
    const records = await ordersOf(scope).listOrderRecords(
        { order_id: ids },
        { select: ['order_id', 'visible_number'], take: ids.length },
    );
    return new Map(
        records.map(({ order_id, visible_number }) => [
            order_id,
            String(visible_number),
        ]),
    );
}

function selectLines(
    scope: MedusaContainer,
    { action, channel, from, person, result, until }: LogFilters,
    orderId: string | null,
) {
    const query = scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)('action_log')
        .leftJoin('staff_member', 'staff_member.id', 'action_log.person')
        .whereNull('action_log.deleted_at');
    const same = { action, channel, person, result };
    for (const [column, wanted] of Object.entries(same)) {
        if (wanted !== undefined) {
            query.where(`action_log.${column}`, wanted);
        }
    }
    if (from !== undefined) {
        query.where('action_log.time', '>=', momentOf(from, START_OF_DAY));
    }
    if (until !== undefined) {
        query.where(
            'action_log.time',
            '<',
            momentOf(addDays(until, 1), START_OF_DAY),
        );
    }
    if (orderId !== null) {
        query.whereRaw(
            `(action_log.subject = ?
                or action_log.details @> ?::jsonb
                or action_log.details @> ?::jsonb)`,
            [
                orderId,
                JSON.stringify({ orderId }),
                JSON.stringify({ orders: [orderId] }),
            ],
        );
    }
    return query;
}

export async function readLog(
    scope: MedusaContainer,
    filters: LogFilters,
    { page, perPage }: LogPage,
): Promise<LogOverview> {
    const orderId =
        filters.order === undefined
            ? null
            : await findOrder(scope, filters.order);
    if (filters.order !== undefined && orderId === null) {
        return NOTHING;
    }
    const query = selectLines(scope, filters, orderId);
    const [counted, rows] = await Promise.all([
        query.clone().count({ total: '*' }).first(),
        query
            .clone()
            .select('action_log.*', 'staff_member.name')
            .orderBy([
                { column: 'action_log.time', order: 'desc' },
                { column: 'action_log.id', order: 'desc' },
            ])
            .limit(perPage)
            .offset((page - 1) * perPage),
    ]);
    const stored = z.array(StoredLine).parse(rows);
    const numbers = await readOrderNumbers(
        scope,
        stored.map(({ subject }) => subject),
    );
    return {
        lines: stored.map(
            ({ details, name, person, subject, time, ...line }) => {
                const number =
                    subject === null ? undefined : numbers.get(subject);
                return {
                    ...line,
                    details: details ?? {},
                    order:
                        subject === null || number === undefined
                            ? null
                            : { id: subject, number },
                    person:
                        person === null
                            ? null
                            : { id: person, name: name ?? person },
                    subject,
                    time: time.toISOString(),
                };
            },
        ),
        total: Number(counted?.total ?? 0),
    };
}

export async function noteLogRead(
    scope: MedusaContainer,
    { channel, person }: StaffReader,
    filters: LogFilters,
    type?: ReportFileType,
): Promise<void> {
    const moment = Date.now();
    const turn =
        type === undefined
            ? Math.floor(moment / VIEW_COUNTS_FOR_IN_MS)
            : moment;
    const names = Object.keys(filters).toSorted();
    await writeLog(scope, {
        action: LoggedAction.LogView,
        channel,
        details: { filters: names, type },
        key: `log-view:${person.staffId}:${turn}:${names.join('+')}`,
        person,
        result: ActionResult.Done,
        subject: null,
    });
}
