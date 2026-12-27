import { countBusiest } from '@minomarkt/medusa/src/modules/pickup/count';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { SQL } from 'bun';
import { z } from 'zod';

const Settings = z.array(z.object({ content: z.unknown() }));

const LastRun = z.array(z.object({ run: z.string() }));

const Order = z.object({
    cart_id: z.string().nullable(),
    cash_payments: z.coerce.number(),
    email: z.string(),
    id: z.string(),
    lines_cents: z.coerce.number().nullable(),
    pay_cents: z.array(z.coerce.number()),
    places: z.coerce.number(),
    records: z.coerce.number(),
    sale_cents: z.coerce.number().nullable(),
    state: z.enum(OrderState).nullable(),
    way: z.enum(WayToPay).nullable(),
});
type Order = z.infer<typeof Order>;

const Cart = z.object({
    completed_at: z.date().nullable(),
    id: z.string(),
    orders: z.coerce.number(),
    places: z.coerce.number(),
});

const Place = z.object({
    ends_at: z.date(),
    from_run: z.boolean(),
    starts_at: z.date(),
});

const Portion = z.object({
    held: z.coerce.number(),
    inventory_item_id: z.string(),
    stocked: z.coerce.number(),
});

const Line = z.object({
    held: z.coerce.number(),
    id: z.string(),
    pieces: z.coerce.number(),
});

const ONLINE_STATES: ReadonlySet<OrderState | null> = new Set([
    OrderState.WaitingForPayment,
    OrderState.Received,
]);

function readAddress(): string {
    const { MEDUSA_DATABASE_URL: address, SHOP_MODE: mode } = process.env;
    if (!address || !mode || mode === 'live') {
        throw new Error(
            'This check reads the database of a local or test shop.',
        );
    }
    return address;
}

async function readRun(sql: SQL): Promise<string> {
    const [last] = LastRun.parse(
        await sql`
            select 'druk-' || split_part(email, '-', 2) || '-%' as run
            from cart
            where email like 'druk-%@example.test'
            order by split_part(email, '-', 2)::bigint desc
            limit 1`,
    );
    if (!last) {
        throw new Error('Nobody ordered. Run ordering.js first.');
    }
    return last.run;
}

async function readOrders(sql: SQL, run: string): Promise<Order[]> {
    return z.array(Order).parse(
        await sql`
            select o.id, o.email, link.cart_id, record.state,
                record.way_to_pay as way,
                (select count(*) from order_record r
                    where r.order_id = o.id
                        and r.deleted_at is null) as records,
                (select count(*) from pickup_booking b
                    where b.order_id = o.id and b.state = 'active'
                        and b.deleted_at is null) as places,
                (select sum(l.net_cents) from order_line_amount l
                    where l.order_id = o.id
                        and l.deleted_at is null) as lines_cents,
                (select sum(a.net_cents) from amount_row a
                    where a.order_id = o.id
                        and a.deleted_at is null) as sale_cents,
                (select count(*) from cash_payment c
                    where c.order_id = o.id
                        and c.deleted_at is null) as cash_payments,
                (select coalesce(json_agg(p.amount_cents), '[]')
                    from mollie_payment p
                    where p.order_id = o.id
                        and p.deleted_at is null) as pay_cents
            from "order" o
            left join order_cart link
                on link.order_id = o.id and link.deleted_at is null
            left join order_record record
                on record.order_id = o.id and record.deleted_at is null
            where o.email like ${run} and o.deleted_at is null`,
    );
}

function faultsOfOrder(order: Order): string[] {
    const isOnline = order.way === WayToPay.Online;
    const isReceived = order.state === OrderState.Received;
    const rules: readonly (readonly [boolean, string])[] = [
        [order.records === 1, `${order.records} records of our own`],
        [order.places === 1, `${order.places} pickup places`],
        [(order.lines_cents ?? 0) > 0, 'no amounts'],
        [
            isOnline ? ONLINE_STATES.has(order.state) : isReceived,
            `the state ${order.state}`,
        ],
        [
            isReceived
                ? order.sale_cents === order.lines_cents
                : order.sale_cents === null,
            `a sale of ${order.sale_cents} for ${order.lines_cents}`,
        ],
        [
            isOnline
                ? order.pay_cents.length === 1 &&
                  order.pay_cents[0] === order.lines_cents
                : order.pay_cents.length === 0,
            `payments of ${order.pay_cents.join(', ') || 'nothing'}`,
        ],
        [order.cash_payments === 0, 'cash that nobody gave'],
    ];
    return rules
        .filter(([isRight]) => !isRight)
        .map(([, fault]) => `Order ${order.id} has ${fault}.`);
}

function faultsOfPeople(orders: readonly Order[]): string[] {
    return [...Map.groupBy(orders, ({ email }) => email)]
        .filter(([, own]) => own.length > 1)
        .map(([email, own]) => `${email} has ${own.length} orders.`);
}

async function faultsOfCarts(sql: SQL, run: string): Promise<string[]> {
    const carts = z.array(Cart).parse(
        await sql`
            select c.id, c.completed_at,
                (select count(*) from order_cart link
                    where link.cart_id = c.id
                        and link.deleted_at is null) as orders,
                (select count(*) from pickup_booking b
                    where b.cart_id = c.id and b.state = 'active'
                        and b.deleted_at is null) as places
            from cart c
            where c.email like ${run} and c.deleted_at is null`,
    );
    return carts.flatMap(({ completed_at, id, orders, places }) => {
        const wanted = completed_at === null ? 0 : 1;
        return [
            ...(orders === wanted
                ? []
                : [`Cart ${id} has ${orders} orders instead of ${wanted}.`]),
            ...(places === orders
                ? []
                : [`Cart ${id} holds ${places} places for ${orders} orders.`]),
        ];
    });
}

async function faultsOfPlaces(
    sql: SQL,
    orders: readonly Order[],
): Promise<string[]> {
    const [setting] = Settings.parse(
        await sql`
            select content from setting
            where "group" = 'pickup' and deleted_at is null`,
    );
    const { ordersPerSlot } = PickupSettings.parse(setting?.content ?? {});
    const places = z.array(Place).parse(
        await sql`
            select starts_at, ends_at,
                order_id in ${sql(orders.map(({ id }) => id))} as from_run
            from pickup_booking
            where state = 'active' and not over_limit
                and (hold_until is null or hold_until > now())
                and deleted_at is null`,
    );
    const spans = places.map(({ ends_at, starts_at }) => ({
        endsAt: ends_at,
        startsAt: starts_at,
    }));
    const full = new Map(
        spans
            .filter((_, index) => places[index]?.from_run)
            .map((span) => [
                span.startsAt.toISOString(),
                countBusiest(span, spans),
            ]),
    );
    return [...full]
        .filter(([, taken]) => taken > ordersPerSlot)
        .map(
            ([start, taken]) =>
                `${start} has ${taken} orders, at most ${ordersPerSlot}.`,
        );
}

async function faultsOfPortions(
    sql: SQL,
    orders: readonly Order[],
): Promise<string[]> {
    const ids = sql(orders.map(({ id }) => id));
    const lines = z.array(Line).parse(
        await sql`
            select line.id,
                item.quantity * stock.required_quantity as pieces,
                (select coalesce(sum(r.quantity), 0) from reservation_item r
                    where r.line_item_id = line.id
                        and r.inventory_item_id = stock.inventory_item_id
                        and r.deleted_at is null) as held
            from order_item item
            join "order" present
                on present.id = item.order_id
                    and present.version = item.version
            join order_line_item line on line.id = item.item_id
            join product_variant variant
                on variant.id = line.variant_id and variant.manage_inventory
            join product_variant_inventory_item stock
                on stock.variant_id = variant.id and stock.deleted_at is null
            where item.order_id in ${ids} and item.deleted_at is null`,
    );
    const portions = z.array(Portion).parse(
        await sql`
            select level.inventory_item_id, level.stocked_quantity as stocked,
                (select coalesce(sum(r.quantity), 0) from reservation_item r
                    where r.inventory_item_id = level.inventory_item_id
                        and r.location_id = level.location_id
                        and not r.allow_backorder
                        and r.deleted_at is null) as held
            from inventory_level level
            where level.deleted_at is null`,
    );
    return [
        ...lines
            .filter(({ held, pieces }) => held !== pieces)
            .map(
                ({ held, id, pieces }) =>
                    `Line ${id} holds ${held} of ${pieces} portions.`,
            ),
        ...portions
            .filter(({ held, stocked }) => held > stocked)
            .map(
                ({ held, inventory_item_id: id, stocked }) =>
                    `Stock ${id} sold ${held} of ${stocked}.`,
            ),
    ];
}

const sql = new SQL(readAddress());

try {
    const run = await readRun(sql);
    const orders = await readOrders(sql, run);
    if (orders.length === 0) {
        throw new Error('Not one order was made.');
    }
    const faults = [
        ...orders.flatMap(faultsOfOrder),
        ...faultsOfPeople(orders),
        ...(await faultsOfCarts(sql, run)),
        ...(await faultsOfPlaces(sql, orders)),
        ...(await faultsOfPortions(sql, orders)),
    ];
    const online = orders.filter(({ way }) => way === WayToPay.Online);
    process.stdout.write(
        [
            `${orders.length} orders, ${online.length} of them online, ${faults.length} faults.`,
            ...faults,
            '',
        ].join('\n'),
    );
    process.exitCode = faults.length === 0 ? 0 : 1;
} finally {
    await sql.close();
}
