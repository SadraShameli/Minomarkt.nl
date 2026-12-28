import { Modules } from '@medusajs/framework/utils';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { moveOrder } from '@minomarkt/medusa/src/workflows/orders/move-order';
import { addNote } from '@minomarkt/medusa/src/workflows/staff-orders/add-note';
import {
    CancelOutcome,
    startCancelling,
    startCancellingMany,
} from '@minomarkt/medusa/src/workflows/staff-orders/confirm-cancel';
import {
    readDayForStaff,
    startClosingDay,
    startReopeningDay,
} from '@minomarkt/medusa/src/workflows/staff-orders/confirm-day';
import {
    type RefundBody,
    RefundWork,
    startPreview,
    startRefunding,
} from '@minomarkt/medusa/src/workflows/staff-orders/confirm-refund';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { RefundTarget, RefundWhat } from '@minomarkt/shared/shapes/refund';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    askedBy,
    inventDish,
    type InventedDish,
    inventOrder,
    inventStaff,
    problemOf,
    SOUP_CENTS,
} from '../money/invented-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import { askerOf, codeOf, type InventedPerson, questionOf } from './asker.ts';

const day = addDays(dayOf(new Date()), 2);

let shop: StartedShop;
let dish: InventedDish;
let noor: InventedPerson;
let sam: InventedPerson;

function order(start: string, end: string) {
    return inventOrder(shop.scope, dish, { day, end, start });
}

async function payCash(orderId: string): Promise<void> {
    await shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .createCashPayments({
            amount_cents: SOUP_CENTS,
            order_id: orderId,
            payment_id: `pay_${orderId}`,
            received_at: new Date(),
        });
}

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    noor = await inventStaff(shop.scope, Role.Owner);
    sam = await inventStaff(shop.scope, Role.Staff);
});

afterAll(() => shop.stop());

describe('closing a day', () => {
    it('keeps each order in the list until its customer is told', async () => {
        const [moved, stays] = [
            await order('18:00', '18:15'),
            await order('18:30', '18:45'),
        ];
        const close = (body: Parameters<typeof startClosingDay>[3]) =>
            startClosingDay(shop.scope, askerOf(noor), day, body);
        const question = codeOf(await problemOf(close({ reason: 'Vakantie' })));
        expect((await close(question)).toTell).toHaveLength(2);
        expect((await problemOf(close(question)))?.code).toBe(
            ProblemCode.ConfirmationUsed,
        );
        await moveOrder(shop.scope).run({
            input: {
                ...askedBy(noor),
                orderId: moved,
                otherPreorderDay: false,
                overTheLimit: false,
                pickup: { day: addDays(day, 1), end: '12:15', start: '12:00' },
            },
        });
        expect((await readDayForStaff(shop.scope, day)).toTell).toHaveLength(2);
        for (const orderId of [moved, stays]) {
            await addNote(shop.scope).run({
                input: { ...askedBy(sam), orderId, text: 'Klant ingelicht' },
            });
        }
        const { toTell } = await readDayForStaff(shop.scope, day);
        expect(toTell).toMatchObject([{ isTold: true, order: { id: stays } }]);
        const reopen = (body: Parameters<typeof startReopeningDay>[3]) =>
            startReopeningDay(shop.scope, askerOf(noor), day, body);
        const opened = await reopen(codeOf(await problemOf(reopen({}))));
        expect(opened).toMatchObject({ day: { closed: false }, toTell: [] });
    });
});

describe('giving money back', () => {
    it('runs the preview that was confirmed, and refuses an old one', async () => {
        const orderId = await order('19:00', '19:15');
        await payCash(orderId);
        const refund = (body: Parameters<typeof startRefunding>[3]) =>
            startRefunding(shop.scope, askerOf(noor), orderId, body);
        const target = RefundTarget.parse({
            amountCents: 200,
            what: RefundWhat.Amount,
        });
        const { key } = await startPreview(shop.scope, askerOf(noor), orderId, {
            target,
        });
        const wanted: RefundBody = {
            previewKey: key,
            reason: 'Te zout',
            stock: [],
            target,
            work: RefundWork.Refund,
        };
        const done = await refund(codeOf(await problemOf(refund(wanted))));
        expect(done.leftToRefundCents).toBe(SOUP_CENTS - 200);
        expect((await problemOf(refund(wanted)))?.code).toBe(
            ProblemCode.ChangedMeanwhile,
        );
        const byHand = {
            amountCents: SOUP_CENTS,
            day: dayOf(new Date()),
            reason: 'Aan de balie',
            triesAgain: null,
            work: RefundWork.ByHand,
        } as const;
        expect(await problemOf(refund(byHand))).toEqual({
            code: ProblemCode.RefundTooMuch,
            values: { maximumCents: SOUP_CENTS - 200 },
        });
    });
});

describe('cancelling', () => {
    it('cancels several, and names what is skipped', async () => {
        const paid = await order('20:00', '20:15');
        const unpaid = await order('20:15', '20:30');
        const gone = await order('20:30', '20:45');
        await payCash(paid);
        const one = (body: Parameters<typeof startCancelling>[3]) =>
            startCancelling(shop.scope, askerOf(sam), gone, body);
        const cancelled = await one(
            codeOf(await problemOf(one({ reason: '' }))),
        );
        expect(cancelled.state).toBe(OrderState.Cancelled);
        const many = (body: Parameters<typeof startCancellingMany>[2]) =>
            startCancellingMany(shop.scope, askerOf(sam), body);
        const problem = await problemOf(
            many({
                orders: [paid, unpaid, gone].map((orderId) => ({ orderId })),
                reason: 'Keuken dicht',
            }),
        );
        expect(problem).toMatchObject({
            values: { orders: { count: 2, refundCents: SOUP_CENTS } },
        });
        expect(await many(codeOf(problem))).toMatchObject([
            {
                orderId: paid,
                outcome: CancelOutcome.Cancelled,
                toCall: null,
            },
            {
                orderId: unpaid,
                outcome: CancelOutcome.Cancelled,
                toCall: null,
            },
        ]);
    });

    it('names who gets no message, before and after', async () => {
        const silent = await order('19:00', '19:15');
        await shop.scope
            .resolve(Modules.ORDER)
            .updateOrders(silent, { email: '' });
        const many = (body: Parameters<typeof startCancellingMany>[2]) =>
            startCancellingMany(shop.scope, askerOf(sam), body);
        const problem = await problemOf(
            many({ orders: [{ orderId: silent }], reason: '' }),
        );
        expect(questionOf(problem).lines.join(' ')).toMatch(
            /Bel de klant zelf: #\d+ · .* · 0612345678/,
        );
        expect(await many(codeOf(problem))).toMatchObject([
            {
                outcome: CancelOutcome.Cancelled,
                toCall: { phone: '0612345678' },
            },
        ]);
    });
});
