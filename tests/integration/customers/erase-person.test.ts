import { Modules } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { runErasing } from '@minomarkt/medusa/src/workflows/customers/erase-person';
import { PERSON_SOURCES } from '@minomarkt/medusa/src/workflows/customers/erase/index';
import { readPrivacyRequests } from '@minomarkt/medusa/src/workflows/customers/read/privacy-requests';
import {
    ErasePersonInput,
    startErasing,
} from '@minomarkt/medusa/src/workflows/customers/start-erasing';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    Channel,
    PrivacyKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf, questionOf } from './invented-owner.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const LONG = 60_000;

let shop: StartedShop;
let people: PeopleService;
let system: SystemService;
let number = 0;

function newPhone(): string {
    number += 1;
    return `+316${String(10_000_000 + number)}`;
}

async function ask(contact: string): Promise<string> {
    const { id } = await people.createPrivacyRequests({
        contact,
        kind: PrivacyKind.Erase,
        state: PrivacyState.Confirmed,
    });
    return id;
}

async function requestOf(id: string) {
    const [request] = await people.listPrivacyRequests({ id });
    return request;
}

async function letTimePass(id: string): Promise<void> {
    await people.updatePrivacyRequests({
        id,
        next_attempt_at: subDays(new Date(), 1),
    });
}

async function mailWasSent(requestId: string, state: MessageState) {
    await system.addMessages([
        {
            about: [],
            channel: MessageChannel.Email,
            dueAt: new Date(),
            key: `account:${MessageKind.PrivacyErased}:${requestId}`,
            kind: MessageKind.PrivacyErased,
            person: null,
            place: null,
            receiver: null,
            result: null,
            sentAt: null,
            state,
            subject: `privacy_request:${requestId}`,
            values: null,
        },
    ]);
}

async function nameOn(orderId: string): Promise<string> {
    const order = await shop.scope
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { relations: ['shipping_address'] });
    return `${order.shipping_address?.first_name} ${order.shipping_address?.last_name}`;
}

function spoil(name: string) {
    const source = PERSON_SOURCES.find((one) => one.name === name);
    if (!source) {
        throw new Error(`No source ${name}`);
    }
    return vi.spyOn(source, 'erase').mockRejectedValue(new Error('Invented'));
}

beforeAll(async () => {
    shop = await startShop();
    people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
    system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
});

afterAll(() => shop?.stop());

afterEach(() => {
    vi.restoreAllMocks();
});

describe('erasing a person', () => {
    it(
        'scenario 11: waits for an open order, and then runs',
        async () => {
            const phone = newPhone();
            const orderId = await makeOrder(shop.scope, {
                phone,
                state: OrderState.Ready,
            });
            const id = await ask(phone);
            await runErasing(shop.scope, id);
            expect(await requestOf(id)).toMatchObject({
                state: PrivacyState.Waiting,
                waits_for_orders: true,
            });
            expect(await nameOn(orderId)).toBe('Noor Verzonnen');
            const { requests } = await readPrivacyRequests(shop.scope);
            expect(
                requests.find((request) => request.id === id)?.waitsFor,
            ).toHaveLength(1);

            const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
            const [record] = await orders.listOrderRecords({
                order_id: orderId,
            });
            await orders.updateOrderRecords({
                id: record?.id ?? '',
                state: OrderState.PickedUp,
            });
            await runErasing(shop.scope, id);
            expect(await requestOf(id)).toMatchObject({
                contact: null,
                file: null,
                state: PrivacyState.Done,
            });
            expect(await nameOn(orderId)).toBe('Verwijderde klant');
        },
        LONG,
    );

    it(
        'scenario 12: gives the same end when it stops at each source',
        async () => {
            for (const { name } of PERSON_SOURCES) {
                const phone = newPhone();
                const orderId = await makeOrder(shop.scope, { phone });
                const id = await ask(phone);
                spoil(name);
                await runErasing(shop.scope, id);
                const stopped = await requestOf(id);
                expect(stopped?.state).toBe(PrivacyState.Working);
                expect(stopped?.file).not.toContain(phone);
                vi.restoreAllMocks();
                await runErasing(shop.scope, id);
                expect((await requestOf(id))?.state).toBe(PrivacyState.Working);
                await letTimePass(id);
                await runErasing(shop.scope, id);
                expect((await requestOf(id))?.state).toBe(PrivacyState.Done);
                expect(await nameOn(orderId)).toBe('Verwijderde klant');
            }
        },
        5 * LONG,
    );

    it(
        'names the orders to erase in the copy of the old shop',
        async () => {
            const phone = newPhone();
            const oldId = '4321';
            const orderId = await makeOrder(shop.scope, { oldId, phone });
            await makeOrder(shop.scope, { phone });
            const id = await ask(phone);
            await runErasing(shop.scope, id);
            const [record] = await shop.scope
                .resolve<OrdersService>(ORDERS_MODULE)
                .listOrderRecords({ order_id: orderId });
            const { requests } = await readPrivacyRequests(shop.scope);
            expect(
                requests.find((request) => request.id === id)?.oldOrders,
            ).toEqual([String(record?.visible_number)]);
            const order = await shop.scope
                .resolve(Modules.ORDER)
                .retrieveOrder(orderId, { select: ['id', 'metadata'] });
            expect(order.metadata).toEqual({ old_id: oldId });
        },
        LONG,
    );

    it(
        'keeps the address until the mail is gone',
        async () => {
            const email = 'noor.mail@example.test';
            const customerId = await makeCustomer(shop.scope, { email });
            const id = await ask(email);
            await mailWasSent(id, MessageState.Sent);
            await runErasing(shop.scope, id);
            expect((await requestOf(id))?.state).toBe(PrivacyState.Done);
            expect(
                await shop.scope
                    .resolve(Modules.CUSTOMER)
                    .listCustomers({ id: customerId }),
            ).toEqual([]);
        },
        LONG,
    );

    it(
        'gives an alert after 7 days without success',
        async () => {
            const id = await ask(newPhone());
            spoil('brevo');
            await runErasing(shop.scope, id);
            vi.useFakeTimers({
                now: Date.now() + 8 * 24 * 60 * 60_000,
                toFake: ['Date'],
            });
            try {
                await runErasing(shop.scope, id);
            } finally {
                vi.useRealTimers();
            }
            expect((await requestOf(id))?.state).toBe(PrivacyState.Failed);
            expect(
                await system.listMessages({
                    key: `alert:${AlertKind.EraseFailed}:${id}:dashboard`,
                }),
            ).toHaveLength(1);
        },
        LONG,
    );
});

describe('staff who erase', () => {
    it(
        'must tick for a guest, see the name, and ask once',
        async () => {
            const act = {
                channel: Channel.Dashboard,
                person: await makeStaff(shop.scope),
            };
            const contact = newPhone();
            await makeOrder(shop.scope, {
                phone: contact,
                state: OrderState.Ready,
            });
            const start = (input: object) =>
                startErasing(shop.scope, act, ErasePersonInput.parse(input));
            expect(await problemOf(start({ contact }))).toMatchObject({
                values: { fields: [{ field: 'isChecked' }] },
            });
            const { code, lines } = await questionOf(
                start({ contact, isChecked: true }),
            );
            expect(lines[0]).toContain('Noor Verzonnen');
            expect(lines.at(-1)).toContain('niet ongedaan');
            const asked = await startErasing(shop.scope, act, {
                confirmation: code,
            });
            expect(asked.waitsForOrders).toBe(true);
            const again = await questionOf(start({ contact, isChecked: true }));
            const problem = await problemOf(
                startErasing(shop.scope, act, { confirmation: again.code }),
            );
            expect(problem?.code).toBe(ProblemCode.AlreadyDone);
        },
        LONG,
    );
});
