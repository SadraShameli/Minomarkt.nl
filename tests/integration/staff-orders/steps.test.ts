import { Modules } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import {
    type CorrectStepBody,
    startCorrecting,
} from '@minomarkt/medusa/src/workflows/staff-orders/confirm-correct-step';
import {
    type MoveBody,
    moveWithQuestion,
} from '@minomarkt/medusa/src/workflows/staff-orders/move-with-question';
import { takeStep } from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import {
    type HandOverBody,
    handOverMany,
    stepMany,
    type StepManyBody,
} from '@minomarkt/medusa/src/workflows/staff-orders/step-many';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    type InventedDish,
    inventOrder,
    inventStaff,
    problemOf,
} from '../money/invented-order.ts';
import { placeCashOrder, prepareSale } from '../money/placed-order.ts';
import { type StartedShop, startShop } from '../start.ts';

const day = addDays(dayOf(new Date()), 2);
const { Preparing, Received } = OrderState;

let shop: StartedShop;
let dish: InventedDish;
let noor: StaffPerson;
let sam: StaffPerson;

function order(start = '18:00', end = '18:15'): Promise<string> {
    return inventOrder(shop.scope, dish, { day, end, start });
}

async function personWith(role: Role): Promise<StaffPerson> {
    const { name, staffId } = await inventStaff(shop.scope, role);
    return {
        email: `${role}@example.test`,
        id: staffId,
        name,
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: `user_${role}`,
    };
}

async function prepared(
    start: string,
    end: string,
    on = dayOf(new Date()),
): Promise<string> {
    const { orderId } = await placeCashOrder(shop.scope, dish.productId);
    await shop.scope
        .resolve<PickupService>(PICKUP_MODULE)
        .updatePickupBookings({
            day: on,
            ends_at: momentOf(on, end),
            id: (await bookingOf(orderId)).id,
            starts_at: momentOf(on, start),
        });
    for (const to of [Preparing, OrderState.Ready] as const) {
        await takeStep(shop.scope, to, {
            actor: {
                kind: ActorKind.Staff,
                name: sam.name,
                role: sam.role,
                staffId: sam.id,
            },
            channel: Channel.Dashboard,
            key: `${to}:${orderId}`,
            orderId,
        });
    }
    return orderId;
}

async function stateOf(orderId: string) {
    const [record] = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId });
    return record?.state;
}

async function bookingOf(orderId: string) {
    const [booking] = await shop.scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({
            order_id: orderId,
            state: BookingState.Active,
        });
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking;
}

async function questionOf(work: Promise<unknown>) {
    const problem = await problemOf(work);
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error(`No question, but ${problem?.code}.`);
    }
    return problem.values;
}

const by = (person: StaffPerson) => ({ channel: Channel.Dashboard, person });

const many = (body: StepManyBody) => stepMany(shop.scope, by(sam), body);

const seen = (orderId: string) => ({ orderId, seenState: Received });

beforeAll(async () => {
    shop = await startShop();
    const productId = await prepareSale(shop.scope);
    const [variant] = await shop.scope
        .resolve(Modules.PRODUCT)
        .listProductVariants({ product_id: productId });
    dish = { productId, variantId: variant?.id ?? '' };
    noor = await personWith(Role.Owner);
    sam = await personWith(Role.Staff);
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, ordersPerSlot: 1 }),
        group: SettingGroup.Pickup,
        person: null,
    });
    forgetSettings(SettingGroup.Pickup);
});

afterAll(() => shop.stop());

describe('one step for several orders', () => {
    it('asks once, moves all and names the one that was done', async () => {
        const [first, second, third] = await Promise.all([
            order('12:00', '12:15'),
            order('12:15', '12:30'),
            order('12:30', '12:45'),
        ]);
        const { code, lines } = await questionOf(
            many({ orders: [first, second, third].map(seen), to: Preparing }),
        );
        expect(lines[0]).toContain('3 bestellingen');
        expect(await stateOf(first)).toBe(Received);

        await takeStep(shop.scope, Preparing, {
            actor: {
                kind: ActorKind.Staff,
                name: noor.name,
                role: noor.role,
                staffId: noor.id,
            },
            channel: Channel.Dashboard,
            key: 'invented-step-key',
            orderId: second,
        });
        const answer = await many({ confirmation: code });
        expect(answer.done).toEqual([first, third]);
        expect(answer.skipped).toMatchObject([
            {
                orderId: second,
                problem: {
                    code: ProblemCode.AlreadyDone,
                    values: { person: noor.name },
                },
            },
        ]);
        expect(await stateOf(third)).toBe(Preparing);
        expect(await problemOf(many({ confirmation: code }))).toMatchObject({
            code: ProblemCode.ConfirmationUsed,
        });

        const readLogs = (result: ActionResult) =>
            shop.scope
                .resolve<StaffService>(STAFF_MODULE)
                .listActionLogs({ action: StaffAction.OrderStepMany, result });
        expect(await readLogs(ActionResult.Done)).toMatchObject([
            { details: { orders: [first, third], skipped: [second] } },
        ]);
        expect(await readLogs(ActionResult.Refused)).toMatchObject([
            { details: { problem: ProblemCode.ConfirmationUsed } },
        ]);
    });

    it('keeps the reason of an order that was done before the question', async () => {
        const [open, moved] = await Promise.all([
            order('17:00', '17:15'),
            order('17:15', '17:30'),
        ]);
        const orders = [seen(open), seen(moved)];
        const first = await questionOf(
            many({ orders: [seen(moved)], to: Preparing }),
        );
        await many({ confirmation: first.code });
        const { code, lines } = await questionOf(
            many({ orders, to: Preparing }),
        );
        expect(lines.at(-1)).toContain('wordt overgeslagen');
        expect(await many({ confirmation: code })).toMatchObject({
            done: [open],
            skipped: [
                {
                    orderId: moved,
                    problem: {
                        code: ProblemCode.AlreadyDone,
                        values: { person: sam.name },
                    },
                },
            ],
        });
    });

    it('asks nothing when no order can take the step', async () => {
        const orderId = await order('13:00', '13:15');
        const answer = await many({
            orders: [seen(orderId)],
            to: OrderState.Ready,
        });
        expect(answer).toMatchObject({
            done: [],
            skipped: [{ problem: { code: ProblemCode.NotPossibleNow } }],
        });
    });

    it('does each order once when two people confirm at once', async () => {
        const orderId = await order('13:15', '13:30');
        const body: StepManyBody = {
            orders: [seen(orderId)],
            to: Preparing,
        };
        const byNoor = () => stepMany(shop.scope, by(noor), body);
        const [one, other] = [
            await questionOf(many(body)),
            await questionOf(byNoor()),
        ];
        const answers = await Promise.all([
            many({ confirmation: one.code }),
            stepMany(shop.scope, by(noor), { confirmation: other.code }),
        ]);
        expect(answers.flatMap(({ done }) => done)).toEqual([orderId]);
        expect(answers.flatMap(({ skipped }) => skipped)).toMatchObject([
            { orderId, problem: { code: ProblemCode.AlreadyDone } },
        ]);
    });
});

describe('handing over several orders', () => {
    const { PickedUp, Ready } = OrderState;
    const handOver = (body: HandOverBody) =>
        handOverMany(shop.scope, by(sam), body);
    const ready = (orderId: string) => ({ orderId, seenState: Ready });

    it('takes only orders of today, and says what to collect', async () => {
        const today = await prepared('00:00', '00:15');
        const later = await prepared('19:00', '19:15', day);
        const { code, lines } = await questionOf(
            handOver({ orders: [ready(today), ready(later)] }),
        );
        expect(lines[1]).toMatch(/nog te ontvangen €[\d,]+, contant/);
        const answer = await handOver({ confirmation: code });
        expect(answer).toMatchObject({
            done: [today],
            skipped: [{ orderId: later }],
        });
        expect(await stateOf(today)).toBe(PickedUp);
        const [record] = await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords({ order_id: today });
        expect(record?.handed_over_together).toBe(true);
    });

    it('keeps "not picked up" for after the time', async () => {
        const later = await prepared('19:15', '19:30', day);
        expect(
            await many({ orders: [ready(later)], to: OrderState.NotPickedUp }),
        ).toMatchObject({
            done: [],
            skipped: [{ problem: { code: ProblemCode.NotPossibleNow } }],
        });
    });
});

describe('putting a step back', () => {
    const { PickedUp, Ready } = OrderState;
    const correct = (orderId: string, body: CorrectStepBody) =>
        startCorrecting(shop.scope, by(noor), orderId, body);

    it('names the effects, keeps the reason and happens once', async () => {
        const orderId = await prepared('00:15', '00:30');
        const given = await questionOf(
            handOverMany(shop.scope, by(sam), {
                orders: [{ orderId, seenState: Ready }],
            }),
        );
        await handOverMany(shop.scope, by(sam), { confirmation: given.code });
        const body = { reason: 'Verkeerde knop', seenState: PickedUp };
        const { code, lines } = await questionOf(correct(orderId, body));
        expect(lines[0]).toContain('terug naar');
        expect(lines[1]).toContain('Weer te ontvangen');
        const order = await correct(orderId, { confirmation: code });
        expect(order.state).toBe(Ready);
        expect(order.toCollectCents).toBe(order.amounts.total.netCents);
        expect(order.notes.at(-1)).toMatchObject({
            person: { name: noor.name },
            text: expect.stringContaining('Verkeerde knop') as unknown,
        });
        expect(await problemOf(correct(orderId, body))).toMatchObject({
            code: ProblemCode.AlreadyDone,
        });
    });

    it('is refused for a received order and for staff', async () => {
        const orderId = await order('19:30', '19:45');
        expect(
            await problemOf(
                correct(orderId, { reason: 'Fout', seenState: Received }),
            ),
        ).toMatchObject({ code: ProblemCode.NotPossibleNow });
        expect(
            await problemOf(
                startCorrecting(shop.scope, by(sam), orderId, {
                    reason: 'Fout',
                    seenState: Received,
                }),
            ),
        ).toMatchObject({ code: ProblemCode.NotAllowed });
    });
});

describe('a move with its questions', () => {
    const move = (orderId: string, body: MoveBody) =>
        moveWithQuestion(shop.scope, by(noor), orderId, body);

    async function asked(orderId: string, pickup: ChosenTime) {
        const { starts_at } = await bookingOf(orderId);
        return {
            pickup,
            seenStart: starts_at.toISOString(),
            seenState: Received,
        };
    }

    it('says that the customer is not told, and then moves', async () => {
        const orderId = await order('14:00', '14:15');
        const wanted = await asked(orderId, {
            day,
            end: '14:30',
            start: '14:15',
        });
        const { code, lines } = await questionOf(move(orderId, wanted));
        expect(lines).toContain('De klant krijgt geen automatisch bericht.');
        await move(orderId, { confirmation: code });
        const moved = await bookingOf(orderId);
        expect(moved.starts_at.toISOString()).not.toBe(wanted.seenStart);
        expect(await problemOf(move(orderId, wanted))).toMatchObject({
            code: ProblemCode.ChangedMeanwhile,
            values: { start: moved.starts_at.toISOString() },
        });
    });

    it('asks a second time for a full time', async () => {
        const full = { day, end: '15:15', start: '15:00' };
        const [orderId] = await Promise.all([
            order('14:45', '15:00'),
            order(full.start, full.end),
        ]);
        const first = await questionOf(
            move(orderId, await asked(orderId, full)),
        );
        const second = await questionOf(
            move(orderId, { confirmation: first.code }),
        );
        expect(second.lines[0]).toContain('Toch inplannen?');
        expect((await bookingOf(orderId)).over_limit).toBe(false);
        await move(orderId, { confirmation: second.code });
        expect(await bookingOf(orderId)).toMatchObject({
            over_limit: true,
            person: noor.id,
        });
    });

    it('uses a confirmation only for its own order', async () => {
        const [orderId, other] = await Promise.all([
            order('15:30', '15:45'),
            order('15:45', '16:00'),
        ]);
        const { code } = await questionOf(
            move(
                orderId,
                await asked(orderId, { day, end: '16:15', start: '16:00' }),
            ),
        );
        expect(
            await problemOf(move(other, { confirmation: code })),
        ).toMatchObject({ code: ProblemCode.NotFound });
    });
});
