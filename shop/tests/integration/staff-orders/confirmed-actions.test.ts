import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { moveOrder } from '../../../apps/medusa/src/workflows/orders/move-order.ts';
import { addNote } from '../../../apps/medusa/src/workflows/staff-orders/add-note.ts';
import {
    CancelOutcome,
    startCancelling,
    startCancellingMany,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-cancel.ts';
import {
    readDayForStaff,
    startClosingDay,
    startReopeningDay,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-day.ts';
import {
    RefundWork,
    startPreview,
    startRefunding,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-refund.ts';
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

type Person = Awaited<ReturnType<typeof inventStaff>>;

const day = addDays(dayOf(new Date()), 2);

let shop: StartedShop;
let dish: InventedDish;
let noor: Person;
let sam: Person;

function askerOf({ name, role, staffId }: Person) {
    const person: StaffPerson = {
        email: 'staff@example.test',
        id: staffId,
        name,
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: `user_${role}`,
    };
    return { channel: Channel.Dashboard, person };
}

function codeOf(problem: ShopProblem | null) {
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error(`No question, but ${problem?.code}`);
    }
    return { confirmation: problem.values.code };
}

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
        const question = codeOf(
            await problemOf(close({ reason: 'Vakantie' })),
        );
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
        const target = { amountCents: 200, what: RefundWhat.Amount } as const;
        const { key } = await startPreview(
            shop.scope,
            askerOf(noor),
            orderId,
            { target },
        );
        const wanted = {
            previewKey: key,
            reason: 'Te zout',
            stock: [],
            target,
            work: RefundWork.Refund,
        } as const;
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
            { orderId: paid, outcome: CancelOutcome.Cancelled },
            { orderId: unpaid, outcome: CancelOutcome.Cancelled },
        ]);
    });
});
