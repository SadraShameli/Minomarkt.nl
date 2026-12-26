import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { addDays, dayOf } from '@minomarkt/shared/dates';
import { POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import { ReportBlockKind } from '@minomarkt/shared/shapes/report';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { LEDGER_MODULE } from '../../../apps/medusa/src/modules/ledger/index.ts';
import type { LedgerService } from '../../../apps/medusa/src/modules/ledger/service.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../../apps/medusa/src/modules/points/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import loadCatalogue from '../../../apps/medusa/src/start-data/020-catalogue.ts';
import loadCustomers from '../../../apps/medusa/src/start-data/030-customers.ts';
import loadStaff from '../../../apps/medusa/src/start-data/040-staff.ts';
import loadSettings from '../../../apps/medusa/src/start-data/045-settings.ts';
import loadTerms from '../../../apps/medusa/src/start-data/110-terms.ts';
import loadChoices from '../../../apps/medusa/src/start-data/120-choices.ts';
import loadPackages from '../../../apps/medusa/src/start-data/130-packages.ts';
import loadDishDetails from '../../../apps/medusa/src/start-data/140-dish-details.ts';
import loadCoupons from '../../../apps/medusa/src/start-data/145-coupons.ts';
import loadOrders from '../../../apps/medusa/src/start-data/150-orders.ts';
import { changeOrder } from '../../../apps/medusa/src/workflows/orders/change-order.ts';
import { previewChange } from '../../../apps/medusa/src/workflows/orders/preview-change.ts';
import { readCustomerOrder } from '../../../apps/medusa/src/workflows/orders/read/customer-order.ts';
import { syncPayments } from '../../../apps/medusa/src/workflows/payments/sync-payments.ts';
import { readPrinting } from '../../../apps/medusa/src/workflows/printing/read/printing.ts';
import { readCodedLines } from '../../../apps/medusa/src/workflows/refunds/coded-lines.ts';
import { couponsReport } from '../../../apps/medusa/src/workflows/reports/read/standard/coupons.ts';
import {
    readDatedOrders,
    soldIn,
    StandardQuestion,
} from '../../../apps/medusa/src/workflows/reports/read/standard/question.ts';
import { startMollie } from '../../../infra/local/mollie/server.ts';
import { orders } from '../../../infra/start-data/data/orders.ts';
import { type StartedShop, startShop } from '../start.ts';
import { askedBy, inventStaff } from './invented-order.ts';

const LOADERS = [
    loadCatalogue,
    loadCustomers,
    loadStaff,
    loadSettings,
    loadTerms,
    loadChoices,
    loadPackages,
    loadDishDetails,
    loadCoupons,
    loadOrders,
];

let folder: string;
let mollie: ReturnType<typeof startMollie>;
let shop: StartedShop;

async function countEverything() {
    const { scope } = shop;
    const all = { select: ['id'], take: null };
    const ofOrders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const lists = {
        notes: await ofOrders.listOrderNotes({}, all),
        orders: await ofOrders.listOrderRecords({}, all),
        payments: await payments.listMolliePayments({}, all),
        points: await points.listPointsEntries({}, all),
        refunds: await payments.listRefundRecords({}, all),
        rows: await scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows({}, all),
        steps: await ofOrders.listOrderStateChanges({}, all),
    };
    return Object.fromEntries(
        Object.entries(lists).map(([name, rows]) => [name, rows.length]),
    );
}

beforeAll(async () => {
    vi.stubEnv('LOCAL_CUSTOMER_PASSWORD', 'invented customer password');
    vi.stubEnv('LOCAL_OWNER_PASSWORD', 'invented owner password');
    vi.stubEnv('LOCAL_STAFF_PASSWORD', 'invented staff password');
    folder = await mkdtemp(join(tmpdir(), 'shop-start-orders-'));
    mollie = startMollie({ file: join(folder, 'mollie.json'), port: 0 });
    shop = await startShop({
        settings: {
            MOLLIE_API_ENDPOINT: `${mollie.address}/v2/`,
            SITE_ADDRESS: 'http://localhost:9',
        },
    });
    for (const load of LOADERS) {
        await load({ args: [], container: shop.scope });
    }
});

afterAll(async () => {
    vi.unstubAllEnvs();
    await shop?.stop();
    await mollie?.stop();
    await rm(folder, { force: true, recursive: true });
});

it('brings every order of the list in its state', async () => {
    const records = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({}, { select: ['id', 'state'], take: null });
    const states = records.map(({ state }) => state);

    expect(new Set(states)).toEqual(new Set(Object.values(OrderState)));
    expect(states.toSorted()).toEqual(
        orders.map(({ state }) => state).toSorted(),
    );
});

it('puts the orders of earlier days in the past, by number', async () => {
    const records = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {},
            { order: { visible_number: 'ASC' }, take: null },
        );
    const days = records.map(({ placed_at: at }) => dayOf(at));
    const past = orders.filter(({ placedAt }) => placedAt.daysFromNow < 0);

    expect(days).toEqual(days.toSorted());
    expect(new Set(days).size).toBeGreaterThan(1);
    expect(
        records.filter(({ picked_up_at: at }) => at !== null && at < new Date()),
    ).toHaveLength(
        past.filter(({ state }) => state === OrderState.PickedUp).length,
    );
});

it('matches Mollie, with one payment that never answers', async () => {
    const { scope } = shop;
    const readAlerts = () =>
        scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
            { kind: AlertKind.Chargeback },
            { select: ['id', 'key'], take: null },
        );
    const first = await readAlerts();
    expect(first.length).toBeGreaterThan(0);

    await syncPayments(scope);
    await syncPayments(scope);

    expect((await readAlerts()).map(({ key }) => key).toSorted()).toEqual(
        first.map(({ key }) => key).toSorted(),
    );
});

it('adds nothing at the next load', async () => {
    const before = await countEverything();

    await loadOrders({ args: [], container: shop.scope });

    expect(await countEverything()).toEqual(before);
});

it('can be changed twice with two discounts on it', async () => {
    const all = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    const records = await all.listOrderRecords({ state: OrderState.Preparing });
    const owner = await inventStaff(shop.scope, Role.Owner);
    let codes = 0;
    for (const { order_id: orderId } of records) {
        const before = await readCustomerOrder(shop.scope, orderId);
        if (before.amounts.coupons.length < 2) {
            continue;
        }
        codes = before.amounts.coupons.length;
        const [line] = before.lines;
        for (const more of [1, 2]) {
            const change = {
                lines: [
                    { lineId: line?.id ?? '', pieces: (line?.pieces ?? 0) + more },
                ],
                newDishes: [],
                newPackages: [],
                orderId,
                payDifference: WayToPay.Cash,
            };
            const { key: previewKey } = await previewChange(shop.scope, {
                ...change,
                actor: owner,
            });
            await changeOrder(shop.scope, {
                ...askedBy(owner),
                ...change,
                previewKey,
                tellCustomer: false,
            });
        }
        const after = await readCustomerOrder(shop.scope, orderId);
        expect(after.lines[0]?.pieces).toBe((line?.pieces ?? 0) + 2);
        expect(after.lines).toHaveLength(before.lines.length);
    }
    expect(codes).toBeGreaterThan(1);
});

it('count a discount once, however often the order was changed', async () => {
    const records = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({});
    let withDiscount = 0;
    for (const { order_id: orderId } of records) {
        const { amounts } = await readCustomerOrder(shop.scope, orderId);
        const lines = await readCodedLines(shop.scope, orderId);
        const centsOf = (
            coupons: readonly { readonly cents: number; readonly code: string }[],
        ) =>
            coupons
                .filter(({ code }) => code !== POINTS_DISCOUNT)
                .reduce((sum, { cents }) => sum + cents, 0);
        const { couponCents } = amounts.total;
        expect(centsOf(amounts.coupons)).toBe(couponCents);
        expect(centsOf(lines.flatMap(({ coupons }) => coupons))).toBe(
            couponCents,
        );
        withDiscount += couponCents > 0 ? 1 : 0;
    }
    expect(withDiscount).toBeGreaterThan(0);
});

it('can all be shown in the print queue', async () => {
    const { jobs } = await readPrinting(shop.scope);
    expect(jobs.filter(({ order }) => order === null)).toEqual([]);
});

it('stand with their real discount in the report of coupons', async () => {
    const today = dayOf(new Date());
    const period = { from: addDays(today, -60), to: addDays(today, 60) };
    const question = StandardQuestion.parse({ period });
    const [table] = await couponsReport(shop.scope, question, period);
    const sold = soldIn(
        await readDatedOrders(shop.scope, question.date, period),
        period,
    );
    const discountCents = sold
        .flatMap(({ money }) => money.lines)
        .reduce((sum, { coupon_cents: cents }) => sum + cents, 0);
    const rows = table?.kind === ReportBlockKind.Table ? table.rows : [];
    const total = rows.at(-1)?.map((cell) => cell?.value ?? null);

    expect(discountCents).toBeGreaterThan(0);
    expect(total?.[2]).toBe(discountCents);
    expect(
        rows.slice(0, -1).reduce((sum, row) => sum + Number(row[2]?.value), 0),
    ).toBe(discountCents);
});
