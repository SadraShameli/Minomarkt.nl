import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { repairOrders } from '@minomarkt/medusa/src/jobs/repair-orders';
import { withOrderLock } from '@minomarkt/medusa/src/lib/locks';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { MoveKind } from '@minomarkt/medusa/src/modules/pickup/stored-move';
import { TimeRule } from '@minomarkt/medusa/src/modules/pickup/times';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptKeys } from '@minomarkt/medusa/src/modules/system/settings/change';
import {
    forgetSettings,
    readSettings,
} from '@minomarkt/medusa/src/modules/system/settings/read';
import { changePickupDay } from '@minomarkt/medusa/src/workflows/orders/change-pickup-day';
import { delayOrder } from '@minomarkt/medusa/src/workflows/orders/delay-order';
import { moveOrder } from '@minomarkt/medusa/src/workflows/orders/move-order';
import { checkedOrderId } from '@minomarkt/medusa/src/workflows/orders/staff-step';
import {
    startOrdering,
    stopOrdering,
} from '@minomarkt/medusa/src/workflows/orders/switch-ordering';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { readLines } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import { readLedger } from '@minomarkt/medusa/src/workflows/place/write-amount-rows';
import { sumPerRate } from '@minomarkt/money';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { MoveOrderInput } from '@minomarkt/shared/shapes/order';
import {
    AmountRowKind,
    BookingState,
    VatClass,
    VatDay,
} from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    askedBy,
    inventDish,
    type InventedDish,
    inventOrder,
    inventStaff,
    problemOf,
    SOUP_CENTS,
} from './invented-order.ts';

const day = addDays(dayOf(new Date()), 2);
const nextDay = addDays(day, 1);
const dayOfNewRate = addDays(day, 3);
const closedDay = addDays(day, 8);

const fault = createStep('fault-after-move', async () => {
    throw new Error('Invented fault');
});

const moveAndFail = createWorkflow(
    'move-order-and-fail',
    (input: WorkflowData<MoveOrderInput>) => {
        withOrderLock(checkedOrderId(input), () => {
            moveOrder.runAsStep({ input });
            fault();
        });
        return new WorkflowResponse(input);
    },
);

let shop: StartedShop;
let pickup: PickupService;
let dish: InventedDish;
let noor: Awaited<ReturnType<typeof inventStaff>>;
let sam: Awaited<ReturnType<typeof inventStaff>>;

async function bookingOf(orderId: string) {
    const [booking] = await pickup.listPickupBookings({
        order_id: orderId,
        state: BookingState.Active,
    });
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking;
}

function moveInput(
    orderId: string,
    chosen: ChosenTime,
    changes: Partial<MoveOrderInput> = {},
): MoveOrderInput {
    return {
        ...askedBy(noor),
        orderId,
        otherPreorderDay: false,
        overTheLimit: false,
        pickup: chosen,
        ...changes,
    };
}

function move(...given: Parameters<typeof moveInput>) {
    return moveOrder(shop.scope).run({ input: moveInput(...given) });
}

async function changeSettings(
    group: SettingGroup,
    fields: Readonly<Record<string, unknown>>,
    keys: Readonly<Record<string, string>> = {},
): Promise<void> {
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, ...fields }),
        encryptedKeys: encryptKeys(keys),
        group,
        person: null,
    });
    forgetSettings(group);
}

beforeAll(async () => {
    shop = await startShop();
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    dish = await inventDish(shop.scope);
    noor = await inventStaff(shop.scope, Role.Owner);
    sam = await inventStaff(shop.scope, Role.Staff);
    await changeSettings(SettingGroup.Pickup, { ordersPerSlot: 1 });
    await shop.scope.resolve<LedgerService>(LEDGER_MODULE).createVatRates([
        { class: VatClass.Low, rate: 900, valid_from: '2020-01-01' },
        { class: VatClass.High, rate: 2100, valid_from: '2020-01-01' },
        { class: VatClass.Low, rate: 1000, valid_from: dayOfNewRate },
    ]);
});

afterAll(() => shop.stop());

describe('a delay', () => {
    it.each([
        ['without a key', true, {}, false, '15:30'],
        ['with a key', true, { birdKey: 'bk_eu1_invented' }, true, '16:00'],
        ['switched off', false, {}, false, '16:30'],
    ])('tells about SMS %s', async (_, smsEnabled, keys, isTold, start) => {
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: start.replace(/00$/, '15').replace(/30$/, '45'),
            start,
        });
        const { starts_at } = await bookingOf(orderId);
        await changeSettings(SettingGroup.Keys, { smsEnabled }, keys);
        const { result } = await delayOrder(shop.scope).run({
            input: {
                ...askedBy(sam),
                orderId,
                seenStart: starts_at.toISOString(),
            },
        });
        await changeSettings(SettingGroup.Keys, { smsEnabled: true });
        expect(result.isTold).toBe(isTold);
    });

    it('that is asked twice at once moves the order once', async () => {
        await changeSettings(
            SettingGroup.Keys,
            { smsEnabled: true },
            { birdKey: 'bk_eu1_invented' },
        );
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: '18:15',
            start: '18:00',
        });
        const { starts_at } = await bookingOf(orderId);
        const delay = () =>
            delayOrder(shop.scope).run({
                input: {
                    ...askedBy(sam),
                    orderId,
                    seenStart: starts_at.toISOString(),
                },
            });
        const problems = await Promise.all([
            problemOf(delay()),
            problemOf(delay()),
        ]);
        const moved = await bookingOf(orderId);
        expect(moved.starts_at.getTime() - starts_at.getTime()).toBe(
            15 * 60_000,
        );
        expect(problems).toContain(null);
        expect(problems).toContainEqual(
            expect.objectContaining({
                code: ProblemCode.ChangedMeanwhile,
                values: expect.objectContaining({
                    start: moved.starts_at.toISOString(),
                }) as unknown,
            }),
        );
        const messages = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({
                key: { $like: `order:${orderId}:order_delayed_sms:%` },
            });
        expect(messages).toHaveLength(1);
    });
});

describe('a move', () => {
    const full = { day, start: '19:15', end: '19:30' };

    it('to a full time needs the second confirmation', async () => {
        const [orderId] = await Promise.all([
            inventOrder(shop.scope, dish, {
                day,
                end: '19:15',
                start: '19:00',
            }),
            inventOrder(shop.scope, dish, full),
        ]);
        expect(
            await problemOf(move(orderId, full, askedBy(sam))),
        ).toMatchObject({ code: ProblemCode.NotAllowed });
        expect(await problemOf(move(orderId, full))).toMatchObject({
            code: ProblemCode.TimeFull,
        });
        await move(orderId, full, { overTheLimit: true });
        expect(await bookingOf(orderId)).toMatchObject({
            over_limit: true,
            person: noor.staffId,
        });
        expect(await problemOf(move(orderId, full))).toMatchObject({
            code: ProblemCode.AlreadyDone,
        });
    });

    it('keeps the day of a preorder unless the owner confirms', async () => {
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: '17:15',
            preorderDay: day,
            start: '17:00',
        });
        const chosen = { day: nextDay, start: '13:00', end: '13:15' };
        expect(await problemOf(move(orderId, chosen))).toMatchObject({
            code: ProblemCode.PreorderOtherDay,
            values: { day },
        });
        await move(orderId, chosen, { otherPreorderDay: true });
        expect((await bookingOf(orderId)).day).toBe(nextDay);
    });

    it('over a tax day takes the new rate, and an undo the old', async () => {
        await changeSettings(SettingGroup.Ordering, {
            vatDay: VatDay.PickupDay,
        });
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: '20:15',
            start: '20:00',
        });
        const chosen = { day: dayOfNewRate, start: '20:00', end: '20:15' };
        await expect(
            moveAndFail(shop.scope).run({ input: moveInput(orderId, chosen) }),
        ).rejects.toThrow('Invented fault');
        expect((await bookingOf(orderId)).day).toBe(day);
        expect(await readLines(shop.scope, orderId)).toMatchObject([
            { vatCents: 45, vatRate: 900 },
        ]);

        await move(orderId, chosen);
        expect(await readLines(shop.scope, orderId)).toMatchObject([
            { netCents: SOUP_CENTS, vatCents: 50, vatRate: 1000 },
        ]);
        const { openCents } = await readOrderMoney(shop.scope, orderId);
        expect(openCents).toBe(SOUP_CENTS);
        const sums = sumPerRate(await readLedger(shop.scope, orderId));
        expect(sums).toContainEqual(
            expect.objectContaining({ netCents: 0, vatRate: 900 }),
        );
        expect(sums).toContainEqual(
            expect.objectContaining({ netCents: SOUP_CENTS, vatRate: 1000 }),
        );
        const rows = await shop.scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows({ order_id: orderId });
        expect(
            rows.filter(
                ({ kind, tax_day }) =>
                    kind === AmountRowKind.Sale && tax_day === dayOfNewRate,
            ).length,
        ).toBeGreaterThan(0);
    });
});

describe('a move that stopped before its VAT was booked', () => {
    const newRateDay = { day: dayOfNewRate, start: '14:00', end: '14:15' };

    async function stoppedMove(orderId: string, chosen: ChosenTime) {
        await pickup.move(shop.scope, {
            hours: await readSettings(SettingGroup.Hours),
            mayGoOver: { person: null },
            note: {
                channel: Channel.Dashboard,
                id: `move_${orderId}`,
                kind: MoveKind.Move,
                person: noor.staffId,
            },
            orderId,
            pickup: await readSettings(SettingGroup.Pickup),
            wanted: {
                chosen,
                onlyDay: chosen.day,
                rule: TimeRule.Offered,
            },
        });
    }

    async function repair(orderId: string): Promise<void> {
        await shop.scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)('pickup_booking')
            .where({ order_id: orderId })
            .update({ updated_at: subMinutes(new Date(), 5) });
        await repairOrders(shop.scope);
    }

    async function centsPerRate(orderId: string) {
        const sums = sumPerRate(await readLedger(shop.scope, orderId));
        return Object.fromEntries(
            sums.map(({ netCents, vatRate }) => [vatRate, netCents]),
        );
    }

    async function countRows(orderId: string): Promise<number> {
        return (await readLedger(shop.scope, orderId)).length;
    }

    beforeAll(() =>
        changeSettings(SettingGroup.Ordering, { vatDay: VatDay.PickupDay }),
    );

    it('is booked once by the job, also when it runs again', async () => {
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: '14:15',
            start: '14:00',
        });
        await stoppedMove(orderId, newRateDay);
        await repair(orderId);
        expect(await centsPerRate(orderId)).toEqual({
            900: 0,
            1000: SOUP_CENTS,
        });
        const rows = await countRows(orderId);
        await repair(orderId);
        expect(await countRows(orderId)).toBe(rows);
    });

    it('is right after a second move within the new day', async () => {
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: '14:45',
            start: '14:30',
        });
        await stoppedMove(orderId, newRateDay);
        await move(orderId, { ...newRateDay, start: '15:00', end: '15:15' });
        expect(await centsPerRate(orderId)).toEqual({
            900: 0,
            1000: SOUP_CENTS,
        });
        expect(await readLines(shop.scope, orderId)).toMatchObject([
            { vatCents: 50, vatRate: 1000 },
        ]);
        const rows = await countRows(orderId);
        await repair(orderId);
        expect(await countRows(orderId)).toBe(rows);
    });

    it('is right when the second move brings the day back', async () => {
        const orderId = await inventOrder(shop.scope, dish, {
            day,
            end: '15:45',
            start: '15:30',
        });
        await stoppedMove(orderId, newRateDay);
        await move(orderId, { day, start: '15:30', end: '15:45' });
        expect(await centsPerRate(orderId)).toEqual({
            900: SOUP_CENTS,
            1000: 0,
        });
        expect(
            await shop.scope
                .resolve<StaffService>(STAFF_MODULE)
                .listActionLogs({
                    action: StaffAction.OrderMove,
                    subject: orderId,
                }),
        ).toHaveLength(2);
        expect(await readLines(shop.scope, orderId)).toMatchObject([
            { vatCents: 45, vatRate: 900 },
        ]);
    });
});

describe('a closed day', () => {
    it('names its orders, refuses moves and opens again', async () => {
        const onDay = await inventOrder(shop.scope, dish, {
            day: closedDay,
            end: '18:15',
            start: '18:00',
        });
        const other = await inventOrder(shop.scope, dish, {
            day,
            end: '16:15',
            start: '16:00',
        });
        const close = () =>
            changePickupDay(shop.scope).run({
                input: {
                    ...askedBy(noor),
                    closing: { reason: 'Vakantie' },
                    day: closedDay,
                },
            });
        const { result } = await close();
        expect(result).toEqual({ day: closedDay, orderIds: [onDay] });
        expect(await problemOf(close())).toMatchObject({
            code: ProblemCode.AlreadyDone,
            values: { person: 'Noor' },
        });
        const chosen = { day: closedDay, start: '12:00', end: '12:15' };
        expect(await problemOf(move(other, chosen))).toMatchObject({
            code: ProblemCode.DayClosed,
        });
        await changePickupDay(shop.scope).run({
            input: { ...askedBy(noor), closing: null, day: closedDay },
        });
        await move(other, chosen);
        expect((await bookingOf(other)).day).toBe(closedDay);
    });
});

describe('the switch of ordering', () => {
    it('stops once, says who did it, and starts again', async () => {
        const stop = () =>
            stopOrdering(shop.scope).run({
                input: {
                    ...askedBy(noor),
                    reason: 'Druk',
                    reopensAt: '2099-01-01T12:00:00.000Z',
                },
            });
        await stop();
        expect(await problemOf(stop())).toMatchObject({
            code: ProblemCode.AlreadyDone,
            values: { person: 'Noor' },
        });
        const fresh = { fresh: true };
        expect(await readSettings(SettingGroup.Ordering, fresh)).toMatchObject({
            enabled: false,
        });
        await startOrdering(shop.scope).run({ input: askedBy(noor) });
        expect(await readSettings(SettingGroup.Ordering, fresh)).toMatchObject({
            enabled: true,
            reopensAt: null,
        });
    });
});
