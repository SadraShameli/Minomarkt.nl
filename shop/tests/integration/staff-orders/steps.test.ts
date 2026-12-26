import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import {
    ActorKind,
    Channel,
    Role,
} from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { forgetSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import {
    type MoveBody,
    moveWithQuestion,
} from '../../../apps/medusa/src/workflows/staff-orders/move-with-question.ts';
import { takeStep } from '../../../apps/medusa/src/workflows/staff-orders/staff-steps.ts';
import {
    stepMany,
    type StepManyBody,
} from '../../../apps/medusa/src/workflows/staff-orders/step-many.ts';
import {
    inventDish,
    type InventedDish,
    inventOrder,
    inventStaff,
    problemOf,
} from '../money/invented-order.ts';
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

const many = (body: StepManyBody) => stepMany(shop.scope, sam, body);

const seen = (orderId: string) => ({ orderId, seenState: Received });

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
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

        const logs = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({ action: StaffAction.OrderStepMany });
        expect(logs).toMatchObject([
            { details: { orders: [first, third], skipped: [second] } },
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
        const body = { orders: [seen(orderId)], to: Preparing } as const;
        const byNoor = () => stepMany(shop.scope, noor, body);
        const [one, other] = [
            await questionOf(many(body)),
            await questionOf(byNoor()),
        ];
        const answers = await Promise.all([
            many({ confirmation: one.code }),
            stepMany(shop.scope, noor, { confirmation: other.code }),
        ]);
        expect(answers.flatMap(({ done }) => done)).toEqual([orderId]);
        expect(answers.flatMap(({ skipped }) => skipped)).toMatchObject([
            { orderId, problem: { code: ProblemCode.AlreadyDone } },
        ]);
    });
});

describe('a move with its questions', () => {
    const move = (orderId: string, body: MoveBody) =>
        moveWithQuestion(shop.scope, noor, orderId, body);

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
