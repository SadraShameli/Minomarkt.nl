import { ProblemCode } from '@minomarkt/shared/problems';
import {
    CancelCause,
    HistoryKind,
    OrderState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { correctStep } from '../../../apps/medusa/src/workflows/orders/correct-step.ts';
import { handOver } from '../../../apps/medusa/src/workflows/orders/hand-over.ts';
import { readOrderMoney } from '../../../apps/medusa/src/workflows/place/read-order-money.ts';
import { startCancel } from '../../../apps/medusa/src/workflows/refunds/cancel-order.ts';
import { readOrder } from '../../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import { askedBy, inventStaff, problemOf } from './invented-order.ts';
import {
    cook,
    type Person,
    placeCashOrder,
    type PlacedOrder,
    prepareSale,
} from './placed-order.ts';

const REASON = 'Verkeerde knop';

let shop: StartedShop;
let dishId: string;
let noor: Person;
let sam: Person;
let order: PlacedOrder;

function back(seenState: OrderState, person = noor) {
    return correctStep(shop.scope).run({
        input: {
            ...askedBy(person),
            orderId: order.orderId,
            reason: REASON,
            seenState,
        },
    });
}

function hand() {
    return handOver(shop.scope, { ...askedBy(sam), orderId: order.orderId });
}

function read() {
    return readOrder(shop.scope, order.orderId);
}

beforeAll(async () => {
    shop = await startShop();
    dishId = await prepareSale(shop.scope);
    noor = await inventStaff(shop.scope, Role.Owner);
    sam = await inventStaff(shop.scope, Role.Staff);
});

afterAll(() => shop.stop());

beforeEach(async () => {
    order = await placeCashOrder(shop.scope, dishId);
    await cook(shop.scope, sam, order.orderId, OrderState.Ready);
    await hand();
});

describe('correct-step', () => {
    it('takes the cash back once, and records it again (42)', async () => {
        const problems = await Promise.all([
            problemOf(back(OrderState.PickedUp)),
            problemOf(back(OrderState.PickedUp)),
        ]);
        expect(problems).toContain(null);
        expect(problems).toContainEqual(
            expect.objectContaining({ code: ProblemCode.AlreadyDone }),
        );
        const ready = await read();
        expect(ready).toMatchObject({
            openCents: order.totalCents,
            state: OrderState.Ready,
        });
        expect(ready.notes.map(({ text }) => text).join()).toContain(REASON);
        expect(
            ready.history.filter(({ kind }) => kind === HistoryKind.State),
        ).toHaveLength(5);
        await hand();
        expect(await readOrderMoney(shop.scope, order.orderId)).toMatchObject({
            openCents: 0,
            paidCents: order.totalCents,
        });
    });

    it('goes back to received, after which every step works', async () => {
        await back(OrderState.PickedUp);
        await back(OrderState.Ready);
        await back(OrderState.Preparing);
        expect((await read()).state).toBe(OrderState.Received);
        expect((await problemOf(back(OrderState.Received)))?.code).toBe(
            ProblemCode.NotPossibleNow,
        );
        await cook(shop.scope, sam, order.orderId, OrderState.Ready);
        await hand();
        expect(await read()).toMatchObject({
            openCents: 0,
            state: OrderState.PickedUp,
        });
    });

    it('lets the order be cancelled afterwards (43)', async () => {
        await back(OrderState.PickedUp);
        await startCancel(shop.scope, {
            ...askedBy(sam),
            cause: CancelCause.Staff,
            orderId: order.orderId,
            reason: '',
        });
        expect((await read()).state).toBe(OrderState.Cancelled);
    });

    it('is refused for staff, and after money was given back', async () => {
        expect(
            (await problemOf(back(OrderState.PickedUp, sam)))?.code,
        ).toBe(ProblemCode.NotAllowed);
        const payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [cash] = await payments.listCashPayments({
            order_id: order.orderId,
        });
        await payments.createRefundRecords({
            amount_cents: 100,
            cash_payment_id: cash?.id ?? null,
            key: `mino-refund:${order.orderId}`,
            order_id: order.orderId,
            purpose: RefundPurpose.Order,
            requested_at: new Date(),
            source: RefundSource.Staff,
            state: RefundState.Done,
            way: RefundWay.ByHand,
        });
        expect((await problemOf(back(OrderState.PickedUp)))?.code).toBe(
            ProblemCode.NotPossibleNow,
        );
    });
});
