import { randomUUID } from 'node:crypto';

import { addMinutes } from '@minomarkt/shared/dates';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { isActive } from '../../../apps/medusa/src/modules/printing/job-machine.ts';
import { ACTIVE_ON_BOARD } from '../../../apps/medusa/src/modules/printing/service.ts';
import { catchUpPrinting } from '../../../apps/medusa/src/workflows/printing/print-receipt.ts';
import { PrintBoard } from '../../../apps/medusa/src/workflows/printing/read/board-shape.ts';
import { readPrinting } from '../../../apps/medusa/src/workflows/printing/read/printing.ts';
import {
    inventDish,
    type InventedDish,
    SOUP_CENTS,
} from '../money/invented-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    addStation,
    inventJob,
    jobsOf,
    newSoupOrder,
    printingOf,
} from './samples.ts';

let shop: StartedShop;
let dish: InventedDish;

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
});

afterAll(() => shop.stop());

async function loseEvent(orderId: string, madeAt: Date): Promise<void> {
    await vi.waitFor(
        async () => expect(await jobsOf(shop, orderId)).toHaveLength(1),
        { timeout: 20_000 },
    );
    const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    await orders.updateOrderRecords({
        created_at: madeAt,
        id: record?.id ?? '',
        received_at: addMinutes(new Date(), -10),
    });
    await printingOf(shop).deletePrintJobs(
        (await jobsOf(shop, orderId)).map(({ id }) => id),
    );
}

describe('the board', () => {
    it('finds an order of which the event was lost', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await loseEvent(orderId, addMinutes(new Date(), -11));
        await catchUpPrinting(shop.scope);
        await catchUpPrinting(shop.scope);
        expect(await jobsOf(shop, orderId)).toHaveLength(1);
    });

    it('leaves an order alone that was moved from the old shop', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await loseEvent(orderId, new Date());
        await catchUpPrinting(shop.scope);
        expect(await jobsOf(shop, orderId)).toHaveLength(0);
    });

    it('shows order, station and steps, also beside a broken one', async () => {
        const { id: stationId } = await addStation(printingOf(shop));
        const orderId = await newSoupOrder(shop, dish);
        await loseEvent(orderId, addMinutes(new Date(), -60));
        await catchUpPrinting(shop.scope);
        const broken = `order_${randomUUID()}`;
        await printingOf(shop).makeJob(
            inventJob(stationId, { orderId: broken }),
        );
        const board = PrintBoard.parse(await readPrinting(shop.scope));
        expect(
            board.jobs.find((job) => job.orderId === orderId),
        ).toMatchObject({
            order: {
                customerName: 'Verzonnen Klant',
                totalCents: SOUP_CENTS,
            },
            steps: [{ state: 'held' }],
        });
        expect(
            board.jobs.find((job) => job.orderId === broken)?.order,
        ).toBeNull();
        expect(board.stations).toMatchObject([
            { id: stationId, lastSeenAt: null },
        ]);
    });

    it('reads the newest hundred that wait, and counts them all', async () => {
        const printing = printingOf(shop);
        const { id: stationId } = await addStation(printing);
        const before = await printing.listJobsForBoard();
        const made = 105;
        await Promise.all(
            Array.from({ length: made }, () =>
                printing.makeJob(inventJob(stationId)),
            ),
        );
        const board = await printing.listJobsForBoard();
        expect(board.waiting).toBe(before.waiting + made);
        expect(board.jobs.filter(isActive)).toHaveLength(ACTIVE_ON_BOARD);
    });

    it('gives only the jobs of one order when that is asked', async () => {
        const orderId = await newSoupOrder(shop, dish);
        await loseEvent(orderId, addMinutes(new Date(), -11));
        await catchUpPrinting(shop.scope);
        const { jobs } = await readPrinting(shop.scope, orderId);
        expect(jobs.map((job) => job.orderId)).toEqual([orderId]);
    });
});
