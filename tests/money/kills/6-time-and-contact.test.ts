import { Modules } from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { changeContact } from '@minomarkt/medusa/src/workflows/orders/change-contact';
import { delayOrder } from '@minomarkt/medusa/src/workflows/orders/delay-order';
import { readUnfollowed } from '@minomarkt/medusa/src/workflows/orders/finish-follow';
import { moveOrder } from '@minomarkt/medusa/src/workflows/orders/move-order';
import { readLines } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import { setVatRate } from '@minomarkt/medusa/src/workflows/vat/set-vat-rate';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    BookingState,
    OrderState,
    VatClass,
    VatDay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop, TestDish } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import { readMessages } from '../watch.ts';
import { LONG_TEST, stopBeforeEveryWrite } from './every-write.ts';
import { orderUpTo } from './stocked-order.ts';

const DISH_CENTS = 1950;
const OLD_RATE = 900;
const NEW_RATE = 1000;
const ORDERS_PER_SLOT = 50;
const DELAY_IN_MS = 15 * 60_000;

const NEW_DAY = addDays(dayOf(new Date()), 4);
const LAST_OLD_DAY = addDays(dayOf(new Date()), 3);

const CONTACT = {
    email: null,
    firstName: 'Bep',
    lastName: 'Voorbeeld',
    phone: '0600000021',
};

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;

function timeOn(day: Day) {
    return { day, end: '19:15', start: '19:00' };
}

function received(pickup = shop.nextTime()): Promise<string> {
    return orderUpTo(
        shop,
        owner,
        { dishes: [{ dishId: dish.id }], pickup },
        WayToPay.Online,
        OrderState.Received,
    );
}

async function startOf(orderId: string): Promise<Date> {
    const [booking] = await shop.scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({
            order_id: orderId,
            state: BookingState.Active,
        });
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking.starts_at;
}

async function peopleOf(
    orderId: string,
    action: StaffAction,
): Promise<(string | null)[]> {
    const lines = await shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs({ action, subject: orderId });
    return lines.map(({ person }) => person);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: DISH_CENTS });
    await shop.changeSettings(SettingGroup.Pickup, {
        ordersPerSlot: ORDERS_PER_SLOT,
    });
    await shop.changeSettings(SettingGroup.Ordering, {
        vatDay: VatDay.PickupDay,
    });
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, smsEnabled: true }),
        encryptedKeys: { birdKey: encryptText('bk_eu1_invented') },
        group: SettingGroup.Keys,
        person: null,
    });
    forgetSettings(SettingGroup.Keys);
    await setVatRate(shop.scope).run({
        input: {
            ...askedBy(owner),
            rate: NEW_RATE,
            validFrom: NEW_DAY,
            vatClass: VatClass.Low,
        },
    });
});

afterAll(() => shop.stop());

describe('an action on an order that stops before any write', () => {
    it(
        'a delay moves it once, tells it once and is logged once',
        async () => {
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, start }, { runJob }) => {
                    const isMoved =
                        (await startOf(orderId)).getTime() !== start.getTime();
                    await runJob();
                    if (!isMoved) {
                        expect(
                            await peopleOf(orderId, StaffAction.OrderDelay),
                        ).toEqual([]);
                        await delayOrder(shop.scope).run({
                            input: {
                                ...askedBy(owner),
                                orderId,
                                seenStart: start.toISOString(),
                            },
                        });
                    }
                    expect((await startOf(orderId)).getTime()).toBe(
                        start.getTime() + DELAY_IN_MS,
                    );
                    expect(
                        await peopleOf(orderId, StaffAction.OrderDelay),
                    ).toEqual([owner.staffId]);
                    expect(
                        await readMessages(
                            shop,
                            orderId,
                            MessageKind.OrderDelayedSms,
                        ),
                    ).toHaveLength(1);
                },
                make: async () => {
                    const orderId = await received();
                    const start = await startOf(orderId);
                    return {
                        asked: {
                            action: StoppedAction.DelayOrder,
                            input: {
                                ...askedBy(owner),
                                orderId,
                                seenStart: start.toISOString(),
                            },
                        },
                        orderId,
                        start,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'a move to a day with another VAT rate books that rate once',
        async () => {
            const moveOf = (orderId: string) => ({
                ...askedBy(owner),
                orderId,
                otherPreorderDay: false,
                overTheLimit: false,
                pickup: timeOn(NEW_DAY),
            });
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId }, { runJob }) => {
                    const isMoved = dayOf(await startOf(orderId)) === NEW_DAY;
                    await runJob();
                    if (!isMoved) {
                        await moveOrder(shop.scope).run({
                            input: moveOf(orderId),
                        });
                    }
                    expect(dayOf(await startOf(orderId))).toBe(NEW_DAY);
                    expect(
                        await peopleOf(orderId, StaffAction.OrderMove),
                    ).toEqual([owner.staffId]);
                    expect(
                        (await readLines(shop.scope, orderId)).map(
                            ({ vatRate }) => vatRate,
                        ),
                    ).toEqual([NEW_RATE]);
                    const sums = await shop.scope
                        .resolve<LedgerService>(LEDGER_MODULE)
                        .readSums(orderId);
                    expect(
                        new Map(
                            sums.map(({ netCents, vatRate }) => [
                                vatRate,
                                netCents,
                            ]),
                        ),
                    ).toEqual(
                        new Map([
                            [OLD_RATE, 0],
                            [NEW_RATE, DISH_CENTS],
                        ]),
                    );
                    expect(await shop.checkMoney(orderId)).toMatchObject({
                        openCents: 0,
                        paidCents: DISH_CENTS,
                    });
                },
                make: async () => {
                    const orderId = await received(timeOn(LAST_OLD_DAY));
                    return {
                        asked: {
                            action: StoppedAction.MoveOrder,
                            input: moveOf(orderId),
                        },
                        orderId,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'a new contact follows everywhere and is logged once',
        async () => {
            const readContact = (orderId: string) =>
                shop.scope.resolve(Modules.ORDER).retrieveOrder(orderId, {
                    relations: ['shipping_address'],
                });
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId }, { runJob }) => {
                    const { shipping_address: address } =
                        await readContact(orderId);
                    await runJob();
                    if (address?.first_name !== CONTACT.firstName) {
                        await changeContact(shop.scope, {
                            ...askedBy(owner),
                            contact: CONTACT,
                            orderId,
                        });
                    }
                    const order = await readContact(orderId);
                    expect(order.email).toBeNull();
                    expect(order.shipping_address).toMatchObject({
                        first_name: CONTACT.firstName,
                        last_name: CONTACT.lastName,
                        phone: CONTACT.phone,
                    });
                    expect(JSON.stringify(order.metadata)).not.toContain(
                        CONTACT.firstName,
                    );
                    const [record] = await shop.scope
                        .resolve<OrdersService>(ORDERS_MODULE)
                        .listOrderRecords({ order_id: orderId });
                    expect(record).toMatchObject({
                        email_key: null,
                        phone_key: personKeys(CONTACT).phoneKey,
                    });
                    expect(
                        await peopleOf(orderId, StaffAction.OrderChange),
                    ).toEqual([owner.staffId]);
                },
                make: async () => {
                    const orderId = await received();
                    return {
                        asked: {
                            action: StoppedAction.ChangeContact,
                            input: {
                                ...askedBy(owner),
                                contact: CONTACT,
                                orderId,
                            },
                        },
                        orderId,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );
});

it('never writes a line for an order that nobody moved here', async () => {
    const orderId = await received();
    const pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    const [booking] = await pickup.listPickupBookings({ order_id: orderId });
    expect(booking?.last_move).toBeNull();
    await shop.scope
        .resolve(Modules.ORDER)
        .updateOrders(orderId, { metadata: { note: 'invented' } });
    const { contacts, moves } = await readUnfollowed(shop.scope, orderId);
    expect([...contacts, ...moves]).toEqual([]);
});
