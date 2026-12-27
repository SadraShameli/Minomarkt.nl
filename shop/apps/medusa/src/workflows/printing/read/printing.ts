import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import {
    BookingState,
    type JobState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type {
    Booking,
    PickupService,
} from '../../../modules/pickup/service.ts';
import {
    isActive,
    NEEDS_ATTENTION,
} from '../../../modules/printing/job-machine.ts';
import type {
    JobRow,
    JobsForBoard,
} from '../../../modules/printing/service.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import { addColumns } from '../../staff-orders/read/order-lines.ts';
import {
    type MoneyRows,
    moneyForStaff,
    readMoneyRows,
} from '../../staff-orders/read/order-money.ts';
import { orderedLineOf } from '../../place/save-line-amounts.ts';
import { printingOf, settingsThatWork } from '../print-settings.ts';
import type {
    PrintBoard,
    PrintedOrder,
    PrintJobView,
} from './board-shape.ts';

const text = z.string().nullish();

const Named = z.array(
    z.object({
        id: z.string(),
        shipping_address: z
            .object({ first_name: text, last_name: text })
            .nullish(),
    }),
);

interface OrderFacts {
    readonly bookings: readonly Booking[];
    readonly moneyOf: (orderId: string) => MoneyRows;
    readonly names: ReadonlyMap<string, string>;
}

async function readNames(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: [
                'id',
                'shipping_address.first_name',
                'shipping_address.last_name',
            ],
            filters: { id: [...orderIds] },
        });
    return new Map(
        Named.parse(data).map(({ id, shipping_address: address }) => [
            id,
            `${address?.first_name ?? ''} ${address?.last_name ?? ''}`.trim(),
        ]),
    );
}

function toPrintedOrder(
    record: OrderRow,
    { bookings, moneyOf, names }: OrderFacts,
): PrintedOrder {
    const orderId = record.order_id;
    const rows = moneyOf(orderId);
    const own = bookings.filter(({ order_id }) => order_id === orderId);
    const booking =
        own.find(({ state }) => state === BookingState.Active) ?? own.at(-1);
    const total = addColumns(rows.lines.map(orderedLineOf));
    const { openCents, payState, toCollectCents } = moneyForStaff(
        record.state,
        rows,
    );
    return {
        number: String(record.visible_number),
        customerName: names.get(orderId) ?? '',
        totalCents: total.netCents,
        openCents,
        toCollectCents,
        state: record.state,
        payState,
        way: record.way_to_pay,
        method:
            rows.online.findLast(
                ({ outcome }) => outcome === PaymentOutcome.Booked,
            )?.method ?? null,
        placedAt: record.placed_at.toISOString(),
        pickup: booking
            ? {
                  startsAt: booking.starts_at.toISOString(),
                  endsAt: booking.ends_at.toISOString(),
              }
            : null,
    };
}

async function readOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, PrintedOrder>> {
    if (orderIds.length === 0) {
        return new Map();
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: [...orderIds] });
    const [moneyOf, names, bookings] = await Promise.all([
        readMoneyRows(scope, orderIds),
        readNames(scope, orderIds),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings(
                { order_id: [...orderIds] },
                { order: { created_at: 'ASC', id: 'ASC' } },
            ),
    ]);
    return new Map(
        records.flatMap((record) => {
            try {
                const order = toPrintedOrder(record, {
                    bookings,
                    moneyOf,
                    names,
                });
                return [[record.order_id, order] as const];
            } catch (error) {
                captureException(error);
                return [];
            }
        }),
    );
}

async function readPeople(
    scope: MedusaContainer,
    jobs: readonly JobRow[],
): Promise<ReadonlyMap<string, NamedPerson>> {
    const ids = new Set(
        jobs.flatMap(({ events }) =>
            events.flatMap(({ person }) => person ?? []),
        ),
    );
    const members =
        ids.size === 0
            ? []
            : await scope
                  .resolve<StaffService>(STAFF_MODULE)
                  .listStaffMembers({ id: [...ids] }, { select: ['id', 'name'] });
    return new Map(members.map(({ id, name }) => [id, { id, name }]));
}

async function readJobsOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<JobsForBoard> {
    const jobs = await printingOf(scope).listPrintJobs(
        { order_id: orderId },
        {
            order: { created_at: 'DESC', id: 'DESC' },
            relations: ['events'],
        },
    );
    return {
        attention: jobs.filter(({ state }) => NEEDS_ATTENTION.includes(state))
            .length,
        jobs,
        waiting: jobs.filter(isActive).length,
    };
}

export async function readPrinting(
    scope: MedusaContainer,
    orderId: string | null = null,
    state: JobState | null = null,
): Promise<PrintBoard> {
    const printing = printingOf(scope);
    const [stations, settings, { vat }, found] = await Promise.all([
        printing.listPrintStations({ on: true }, { order: { name: 'ASC' } }),
        readSettings(SettingGroup.Printing),
        readSettings(SettingGroup.Company),
        orderId === null
            ? printing.listJobsForBoard()
            : readJobsOfOrder(scope, orderId),
    ]);
    const jobs = found.jobs.filter((job) => state === null || job.state === state);
    const [orders, people, papers] = await Promise.all([
        readOrders(scope, [...new Set(jobs.map(({ order_id }) => order_id))]),
        readPeople(scope, jobs),
        printing.listPrintStations({}, { select: ['id', 'paper'] }),
    ]);
    const working = settingsThatWork(settings, stations);
    const paperOf = new Map(papers.map(({ id, paper }) => [id, paper]));
    const toView = (job: JobRow): PrintJobView => ({
        id: job.id,
        requestId: job.request_id,
        orderId: job.order_id,
        order: orders.get(job.order_id) ?? null,
        stationId: job.station_id,
        paper: paperOf.get(job.station_id ?? '') ?? working.paper,
        state: job.state,
        attempt: job.attempt,
        message: job.message ?? '',
        printerNumber: job.printer_number ?? '',
        madeAt: job.created_at.toISOString(),
        changedAt: job.updated_at.toISOString(),
        steps: job.events
            .toSorted((one, other) => one.time.getTime() - other.time.getTime())
            .map((event) => ({
                at: event.time.toISOString(),
                state: event.state,
                attempt: event.attempt,
                message: event.message ?? '',
                person: people.get(event.person ?? '') ?? null,
            })),
    });
    return {
        now: new Date().toISOString(),
        hasVatNumber: vat !== '',
        settings: working,
        stations: stations.map((station) => ({
            id: station.id,
            name: station.name,
            paper: station.paper,
            lastSeenAt: station.last_seen_at?.toISOString() ?? null,
            on: station.on,
            message: station.message ?? '',
        })),
        jobs: jobs.map(toView),
        waiting: found.waiting,
        attention: found.attention,
    };
}
