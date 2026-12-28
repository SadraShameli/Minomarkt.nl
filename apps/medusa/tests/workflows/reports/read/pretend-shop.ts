import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { momentOf } from '@minomarkt/shared/dates';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    AmountPart,
    AmountRowKind,
    BookingState,
    OrderSource,
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    PayMethod,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

type Row = Readonly<Record<string, unknown>>;

export type Tables = Readonly<Record<string, readonly Row[]>>;

type Graph = (question: {
    readonly entity: string;
    readonly filters?: Row;
}) => readonly unknown[];

type Test = (value: unknown, wanted: unknown) => boolean;

function numberOf(value: unknown): string | number {
    if (value instanceof Date) {
        return value.getTime();
    }
    return typeof value === 'number' ? value : String(value);
}

const TESTS: Readonly<Record<string, Test>> = {
    $gt: (value, wanted) => numberOf(value) > numberOf(wanted),
    $gte: (value, wanted) => numberOf(value) >= numberOf(wanted),
    $lt: (value, wanted) => numberOf(value) < numberOf(wanted),
    $lte: (value, wanted) => numberOf(value) <= numberOf(wanted),
    $ne: (value, wanted) => value !== wanted,
    $nin: (value, wanted) => Array.isArray(wanted) && !wanted.includes(value),
};

function isRow(value: unknown): value is Row {
    return typeof value === 'object' && value !== null;
}

function fits(value: unknown, wanted: unknown): boolean {
    if (Array.isArray(wanted)) {
        return wanted.includes(value);
    }
    if (!isRow(wanted)) {
        return value === wanted;
    }
    return Object.entries(wanted).every(([name, limit]) => {
        const test = TESTS[name];
        if (test === undefined) {
            throw new Error(`The pretend shop does not know ${name}.`);
        }
        return (name === '$ne' || value !== null) && test(value, limit);
    });
}

function select(
    rows: readonly Row[],
    filter: Row = {},
    {
        order = {},
        select: columns,
        take,
    }: {
        order?: Row;
        select?: readonly string[];
        take?: number | null;
    } = {},
): Row[] {
    const found = rows.filter((row) =>
        Object.entries(filter).every(([name, wanted]) =>
            fits(row[name], wanted),
        ),
    );
    const sorted = found.toSorted((one, other) => {
        for (const [name, direction] of Object.entries(order)) {
            const first = numberOf(one[name]);
            const second = numberOf(other[name]);
            if (first !== second) {
                const isBefore = first < second === (direction === 'ASC');
                return isBefore ? -1 : 1;
            }
        }
        return 0;
    });
    const taken = sorted.slice(0, take ?? sorted.length);
    return columns === undefined
        ? taken
        : taken.map((row) =>
              Object.fromEntries(
                  Object.entries(row).filter(
                      ([name]) => name === 'id' || columns.includes(name),
                  ),
              ),
          );
}

const StoredOrders = z.array(
    z.object({
        customer: z
            .object({ has_account: z.boolean(), id: z.string() })
            .nullish(),
        id: z.string(),
    }),
);

function ordersOfPeople(
    tables: Tables,
    graph: Graph,
    neverReceived: readonly string[],
): Row[] {
    const orders = StoredOrders.parse(graph({ entity: 'order' }));
    return select(
        tables.OrderRecords ?? [],
        { state: { $nin: neverReceived } },
        { order: { placed_at: 'ASC', id: 'ASC' } },
    ).map(({ email_key, order_id, phone_key }) => {
        const customer = orders.find(({ id }) => id === order_id)?.customer;
        return {
            account: customer?.has_account ? customer.id : null,
            email_key,
            order_id,
            phone_key,
        };
    });
}

export function pretendShop(
    tables: Tables,
    graph: Graph = () => [],
): MedusaContainer {
    const lists = new Proxy(
        {},
        {
            get: (_target, name) =>
                String(name).startsWith('list')
                    ? async (filter?: Row, config?: object) =>
                          select(
                              tables[String(name).slice('list'.length)] ?? [],
                              filter,
                              config,
                          )
                    : undefined,
        },
    );
    const parts: Readonly<Record<string, unknown>> = {
        [ContainerRegistrationKeys.PG_CONNECTION]: {
            raw: async (_sql: string, [neverReceived]: [string[]]) => ({
                rows: ordersOfPeople(tables, graph, neverReceived),
            }),
        },
        [ContainerRegistrationKeys.QUERY]: {
            graph: async (question: Parameters<Graph>[0]) => ({
                data: graph(question),
            }),
        },
    };
    return {
        resolve: (name: string) => parts[name] ?? lists,
    } as unknown as MedusaContainer;
}

export function joinTables(...parts: readonly Tables[]): Tables {
    const names = new Set(parts.flatMap((part) => Object.keys(part)));
    return Object.fromEntries(
        [...names].map((name) => [
            name,
            parts.flatMap((part) => part[name] ?? []),
        ]),
    );
}

export interface PretendRow {
    readonly kind: AmountRowKind;
    readonly cents: number;
    readonly bookedOn?: string;
    readonly couponCents?: number;
    readonly packageCents?: number;
    readonly part?: AmountPart;
    readonly pointsCents?: number;
    readonly source?: string;
    readonly taxDay?: string;
    readonly vatCents?: number;
    readonly vatRate?: number;
}

export interface PretendOrder {
    readonly chargebacks?: readonly {
        readonly cents: number;
        readonly lines?: readonly LineAmounts[];
        readonly reversedOn?: string;
    }[];
    readonly bookings?: readonly {
        readonly day: string;
        readonly ends?: string;
        readonly starts?: string;
        readonly state?: BookingState;
    }[];
    readonly cash?: readonly {
        readonly cents: number;
        readonly at?: string;
        readonly takenBack?: boolean;
    }[];
    readonly dishes?: readonly {
        readonly name: string;
        readonly pieces: number;
        readonly choices?: readonly unknown[];
        readonly cents?: number;
        readonly couponCents?: number;
        readonly lineId?: string;
        readonly part?: AmountPart;
        readonly refunded?: number;
        readonly refundedCents?: number;
        readonly refundedVatCents?: number;
        readonly vatCents?: number;
        readonly vatRate?: number;
    }[];
    readonly notes?: readonly {
        readonly fromCustomer?: boolean;
        readonly person?: string;
        readonly text?: string;
    }[];
    readonly number: number;
    readonly online?: readonly {
        readonly cents: number;
        readonly method?: PayMethod | null;
        readonly outcome?: PaymentOutcome;
        readonly paidAt?: string;
    }[];
    readonly origin?: OrderSource | null;
    readonly placedAt?: string;
    readonly received?: boolean;
    readonly refunds?: readonly {
        readonly acceptedAt?: string;
        readonly cents: number;
        readonly lines?: readonly unknown[];
        readonly ofCash?: boolean;
        readonly purpose?: RefundPurpose;
        readonly state?: RefundState;
    }[];
    readonly record?: Row;
    readonly rows?: readonly PretendRow[];
    readonly state?: OrderState;
    readonly way?: WayToPay;
}

export const DAY = '2027-01-09';
const PLACED_AT = '2027-01-09T09:00:00.000Z';
const PAID_AT = '2027-01-09T09:05:00.000Z';

export function idOf(number: number): string {
    return `order_${number}`;
}

export function saleOf(cents: number): PretendRow {
    return { kind: AmountRowKind.Sale, cents };
}

function rowOf(
    number: number,
    place: number,
    { bookedOn = DAY, cents, vatCents = 0, ...row }: PretendRow,
): Row {
    const packageCents = row.packageCents ?? 0;
    const couponCents = row.couponCents ?? 0;
    const pointsCents = row.pointsCents ?? 0;
    return {
        id: `amrow_${number}_${place}`,
        order_id: idOf(number),
        kind: row.kind,
        source_id: row.source ?? `source_${number}_${place}`,
        vat_rate: row.vatRate ?? 900,
        part: row.part ?? AmountPart.Goods,
        gross_cents: cents + packageCents + couponCents + pointsCents,
        package_cents: packageCents,
        coupon_cents: couponCents,
        points_cents: pointsCents,
        net_cents: cents,
        base_cents: cents - vatCents,
        vat_cents: vatCents,
        booked_on: bookedOn,
        tax_day: row.taxDay ?? bookedOn,
        created_at: new Date(Date.UTC(2027, 0, 1, 0, 0, place)),
    };
}

function lineOf(
    number: number,
    place: number,
    dish: NonNullable<PretendOrder['dishes']>[number],
): Row {
    return {
        id: `ordline_${number}_${place}`,
        order_id: idOf(number),
        line_item_id: dish.lineId ?? `line_${number}_${place}`,
        amount: dish.pieces,
        name: dish.name,
        choices: dish.choices ?? [],
        vat_rate: dish.vatRate ?? 900,
        part: dish.part ?? AmountPart.Goods,
        gross_cents: (dish.cents ?? 0) + (dish.couponCents ?? 0),
        package_cents: 0,
        coupon_cents: dish.couponCents ?? 0,
        points_cents: 0,
        net_cents: dish.cents ?? 0,
        vat_cents: dish.vatCents ?? 0,
        refunded_amount: dish.refunded ?? 0,
        refunded_gross_cents: dish.refundedCents ?? 0,
        refunded_package_cents: 0,
        refunded_coupon_cents: 0,
        refunded_points_cents: 0,
        refunded_net_cents: dish.refundedCents ?? 0,
        refunded_vat_cents: dish.refundedVatCents ?? 0,
        created_at: new Date(Date.UTC(2027, 0, 1, 0, 0, place)),
    };
}

export function tablesOf(orders: readonly PretendOrder[]): Tables {
    return {
        OrderRecords: orders.map((order) => {
            const placedAt = new Date(order.placedAt ?? PLACED_AT);
            return {
                id: `ordrec_${order.number}`,
                order_id: idOf(order.number),
                state: order.state ?? OrderState.Received,
                visible_number: order.number,
                way_to_pay: order.way ?? WayToPay.Online,
                origin:
                    order.origin === undefined
                        ? OrderSource.Direct
                        : order.origin,
                email_key: null,
                phone_key: null,
                placed_at: placedAt,
                received_at: order.received === false ? null : placedAt,
                picked_up_at: null,
                ended_at: null,
                ...order.record,
            };
        }),
        PickupBookings: orders.flatMap(({ bookings, number }) =>
            (bookings ?? [{ day: DAY }]).map((booking, place) => ({
                id: `pickbook_${number}_${place}`,
                order_id: idOf(number),
                day: booking.day,
                starts_at: momentOf(booking.day, booking.starts ?? '17:00'),
                ends_at: momentOf(booking.day, booking.ends ?? '17:15'),
                state: booking.state ?? BookingState.Active,
                created_at: new Date(Date.UTC(2027, 0, 1, 0, 0, place)),
            })),
        ),
        OrderNotes: orders.flatMap(({ notes, number }) =>
            (notes ?? []).map((note, place) => ({
                id: `ordnote_${number}_${place}`,
                order_id: idOf(number),
                person: note.person ?? null,
                from_customer: note.fromCustomer ?? false,
                text: note.text ?? 'Verzonnen',
            })),
        ),
        AmountRows: orders.flatMap(({ number, rows }) =>
            (rows ?? []).map((row, place) => rowOf(number, place, row)),
        ),
        OrderLineAmounts: orders.flatMap(({ dishes, number }) =>
            (dishes ?? []).map((dish, place) => lineOf(number, place, dish)),
        ),
        MolliePayments: orders.flatMap(({ number, online }) =>
            (online ?? []).map((payment, place) => ({
                id: `molpay_${number}_${place}`,
                mollie_id: `tr_${number}_${place}`,
                order_id: idOf(number),
                amount_cents: payment.cents,
                method:
                    payment.method === undefined
                        ? PayMethod.Ideal
                        : payment.method,
                outcome: payment.outcome ?? PaymentOutcome.Booked,
                purpose: PaymentPurpose.Order,
                state: PaymentState.Paid,
                made_at: new Date(payment.paidAt ?? PAID_AT),
                paid_at: new Date(payment.paidAt ?? PAID_AT),
            })),
        ),
        Chargebacks: orders.flatMap(({ chargebacks, number }) =>
            (chargebacks ?? []).map((chargeback, place) => ({
                id: `chargeb_${number}_${place}`,
                mollie_id: `chb_${number}_${place}`,
                mollie_payment_id: `molpay_${number}_0`,
                amount_cents: chargeback.cents,
                charged_back_on: DAY,
                reversed_on: chargeback.reversedOn ?? null,
                lines: chargeback.lines ?? null,
            })),
        ),
        CashPayments: orders.flatMap(({ cash, number }) =>
            (cash ?? []).map((payment, place) => ({
                id: `cashpay_${number}_${place}`,
                order_id: idOf(number),
                amount_cents: payment.cents,
                received_at: new Date(payment.at ?? PAID_AT),
                taken_back_at: payment.takenBack ? new Date(PAID_AT) : null,
            })),
        ),
        RefundRecords: orders.flatMap(({ number, refunds }) =>
            (refunds ?? []).map((refund, place) => ({
                id: `refrec_${number}_${place}`,
                order_id: idOf(number),
                amount_cents: refund.cents,
                mollie_payment_id: refund.ofCash ? null : `molpay_${number}_0`,
                cash_payment_id: refund.ofCash ? `cashpay_${number}_0` : null,
                change_id: null,
                source: RefundSource.Staff,
                accepted_at: new Date(refund.acceptedAt ?? PAID_AT),
                lines: refund.lines ?? [],
                purpose: refund.purpose ?? RefundPurpose.Order,
                state: refund.state ?? RefundState.Done,
                way: refund.ofCash ? RefundWay.ByHand : RefundWay.Online,
            })),
        ),
    };
}
