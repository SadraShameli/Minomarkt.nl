import { randomUUID } from 'node:crypto';

import {
    ContainerRegistrationKeys,
    generateJwtToken,
    Modules,
} from '@medusajs/framework/utils';
import { addDays, addMinutes, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode, ShopProblem } from '@minomarkt/shared/problems';
import type { CartDetails } from '@minomarkt/shared/shapes/cart';
import { PlacedOrder } from '@minomarkt/shared/shapes/order';
import {
    PayMethod,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { DISH_MODULE } from '../../../apps/medusa/src/modules/dish/index.ts';
import type { DishService } from '../../../apps/medusa/src/modules/dish/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import { TimeRule } from '../../../apps/medusa/src/modules/pickup/times.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { readSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import loadCatalogue from '../../../apps/medusa/src/start-data/020-catalogue.ts';
import { addDish } from '../../../apps/medusa/src/workflows/cart/add-dish.ts';
import { calculateCart } from '../../../apps/medusa/src/workflows/cart/apply-amounts.ts';
import { makeCart } from '../../../apps/medusa/src/workflows/cart/make-cart.ts';
import { readCart } from '../../../apps/medusa/src/workflows/cart/read-cart.ts';
import { setDetails } from '../../../apps/medusa/src/workflows/cart/set-details.ts';
import { type StartedShop, startShop } from '../start.ts';

const TOKEN = 'tkn_InventedCardToken1042';
const TOO_MANY = 429;
const TRIES = 5;
const LONGEST_LOCK_MS = 60_000;

const DETAILS: CartDetails = {
    email: 'anna@example.test',
    firstName: 'Anna',
    phone: '0612345678',
};

const Tables = z.array(z.object({ name: z.string() }));
const Found = z.object({ rows: z.array(z.object({ found: z.boolean() })) });

let shop: StartedShop;
let dishId: string;
let otherDishId: string;
let times = 0;
let visitors = 0;

function nextTime() {
    times += 1;
    return {
        day: addDays(dayOf(new Date()), (times % 5) + 1),
        end: `${13 + (times % 7)}:15`,
        start: `${13 + (times % 7)}:00`,
    };
}

function nextVisitor(): string {
    visitors += 1;
    return `203.0.113.${visitors}`;
}

function guest() {
    return {
        actor: { kind: ActorKind.Guest },
        channel: Channel.Site,
        key: randomUUID(),
    };
}

async function newCart({
    details = DETAILS,
    pieces = 2,
}: {
    details?: CartDetails;
    pieces?: number;
} = {}): Promise<string> {
    const { result } = await makeCart(shop.scope).run({ input: guest() });
    const { cartId } = result;
    if (pieces > 0) {
        await addDish(shop.scope).run({
            input: { ...guest(), cartId, choices: [], dishId, pieces },
        });
    }
    await setDetails(shop.scope).run({
        input: { ...guest(), cartId, details },
    });
    return cartId;
}

async function bodyFor(cartId: string, changes: object = {}) {
    const { amounts } = await calculateCart(
        shop.scope,
        await readCart(shop.scope, cartId),
    );
    return {
        agreedChanges: [],
        cardToken: null,
        expectedTotalCents: amounts.total.netCents,
        key: randomUUID(),
        measuring: null,
        method: null,
        orderPass: null,
        origin: { detail: '', source: 'direct' },
        pickup: nextTime(),
        pickupConfirmed: true,
        way: WayToPay.Cash,
        ...changes,
    };
}

async function whileOrdering<Result>(
    content: object,
    work: () => Promise<Result>,
): Promise<Result> {
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    const setting = await system.createSettings({
        content: { ...content },
        group: SettingGroup.Ordering,
    });
    try {
        return await work();
    } finally {
        await system.deleteSettings(setting.id);
    }
}

async function whileDish<Result>(
    id: string,
    changes: { available?: boolean; order_until?: Date; preorder_day?: string },
    work: () => Promise<Result>,
): Promise<Result> {
    const dishes = shop.scope.resolve<DishService>(DISH_MODULE);
    const [before] = await dishes.listDishDetails({ product_id: id });
    if (!before) {
        throw new Error(`Dish ${id} has no details`);
    }
    const { available, order_until, preorder_day } = before;
    await dishes.updateDishDetails({ id: before.id, ...changes });
    try {
        return await work();
    } finally {
        await dishes.updateDishDetails({
            id: before.id,
            available,
            order_until,
            preorder_day,
        });
    }
}

async function send(
    cartId: string,
    body: object,
    visitor = nextVisitor(),
    headers: Readonly<Record<string, string>> = {},
) {
    const response = await shop.ask(`/store/shop/cart/${cartId}/place`, {
        body: JSON.stringify(body),
        headers: {
            'content-type': 'application/json',
            'x-visitor-ip': visitor,
            ...headers,
        },
        method: 'POST',
    });
    return { answer: await response.json(), status: response.status };
}

async function refusalOf(cartId: string, changes: object = {}) {
    const { answer } = await send(cartId, await bodyFor(cartId, changes));
    return ShopProblem.parse(answer).code;
}

async function tablesWith(text: string): Promise<string[]> {
    const database = shop.scope.resolve(
        ContainerRegistrationKeys.PG_CONNECTION,
    );
    const tables = Tables.parse(
        await database('information_schema.tables')
            .select({ name: 'table_name' })
            .where({ table_schema: 'public', table_type: 'BASE TABLE' }),
    );
    const holding: string[] = [];
    for (const { name } of tables) {
        const { rows } = Found.parse(
            await database.raw(
                'select exists (select 1 from ?? as t where t::text like ?) as found',
                [name, `%${text}%`],
            ),
        );
        if (rows[0]?.found) {
            holding.push(name);
        }
    }
    return holding;
}

beforeAll(async () => {
    shop = await startShop();
    await loadCatalogue({ container: shop.scope, args: [] });
    const products = shop.scope.resolve(Modules.PRODUCT);
    const [dish, otherDish] = await products.listProducts(
        { status: 'published' },
        { take: 2 },
    );
    dishId = dish?.id ?? '';
    otherDishId = otherDish?.id ?? '';
    await products.updateProducts(dishId, { weight: 2000 });
    const taxes = shop.scope.resolve(Modules.TAX);
    const [low] = await taxes.listTaxRates({ code: VatClass.Low });
    await taxes.createTaxRateRules(
        [dishId, otherDishId].map((reference_id) => ({
            reference: 'product',
            reference_id,
            tax_rate_id: low?.id ?? '',
        })),
    );
});

afterAll(() => shop.stop());

describe('ordering through the address', () => {
    it('gives one order for two presses', async () => {
        const cartId = await newCart();
        const body = await bodyFor(cartId);
        const answers = await Promise.all([
            send(cartId, body),
            send(cartId, body),
        ]);
        const [first, second] = answers.map(({ answer }) =>
            PlacedOrder.parse(answer),
        );
        expect(second).toEqual(first);
        expect(first?.payAddress).toBeNull();
    });

    it('keeps the order when Mollie gives no answer, and the card token nowhere', async () => {
        const cartId = await newCart();
        const { answer, status } = await send(
            cartId,
            await bodyFor(cartId, {
                cardToken: TOKEN,
                method: PayMethod.CreditCard,
                way: WayToPay.Online,
            }),
        );
        expect(status).toBe(200);
        const order = PlacedOrder.parse(answer);
        expect(order.payAddress).toBeNull();
        const attempts = await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listMolliePayments({ order_id: order.orderId });
        expect(attempts.map(({ method }) => method)).toEqual([
            PayMethod.CreditCard,
        ]);
        expect(await tablesWith(order.orderId)).toContain('mollie_payment');
        expect(await tablesWith(TOKEN)).toEqual([]);
        expect(shop.server.lastOutput).not.toContain(TOKEN);
        expect(shop.worker.lastOutput).not.toContain(TOKEN);
    });

    it('takes the cart of an account only from its customer', async () => {
        const customer = await shop.scope
            .resolve(Modules.CUSTOMER)
            .createCustomers({
                email: 'account@example.test',
                has_account: true,
            });
        const cartId = await newCart();
        await shop.scope
            .resolve(Modules.CART)
            .updateCarts(cartId, { customer_id: customer.id });
        const body = await bodyFor(cartId);
        const token = generateJwtToken(
            {
                actor_id: customer.id,
                actor_type: 'customer',
                app_metadata: { customer_id: customer.id },
                auth_identity_id: 'authid_invented',
            },
            { expiresIn: '1h', secret: shop.settings.JWT_SECRET },
        );
        expect((await send(cartId, body)).answer).toMatchObject({
            code: ProblemCode.NotFound,
        });
        const { answer } = await send(cartId, body, nextVisitor(), {
            authorization: `Bearer ${token}`,
        });
        expect(PlacedOrder.safeParse(answer).success).toBe(true);
    });

    it('never takes who asks, or a place over the limit, from the body', async () => {
        const chosen = nextTime();
        const pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
        const rules = {
            hours: await readSettings(SettingGroup.Hours),
            pickup: await readSettings(SettingGroup.Pickup),
        };
        for (let at = 0; at < rules.pickup.ordersPerSlot; at += 1) {
            await pickup.take(shop.scope, {
                ...rules,
                holdUntil: null,
                mayGoOver: null,
                owner: { cartId: `cart_${randomUUID()}` },
                wanted: { chosen, onlyDay: null, rule: TimeRule.Offered },
            });
        }
        expect(
            await refusalOf(await newCart(), {
                actor: {
                    kind: ActorKind.Staff,
                    name: 'Eigenaar',
                    role: 'owner',
                    staffId: 'staff_invented',
                },
                channel: Channel.Dashboard,
                overTheLimit: true,
                pickup: chosen,
            }),
        ).toBe(ProblemCode.TimeFull);
    });
});

describe('a refusal', () => {
    it.each<[ProblemCode, object]>([
        [ProblemCode.PickupNotConfirmed, { pickupConfirmed: false }],
        [ProblemCode.TimeMissing, { pickup: null }],
        [ProblemCode.TimeInvalid, { pickup: { day: 'soon' } }],
        [
            ProblemCode.TimeNotOffered,
            { pickup: { day: '2027-01-01', end: '03:15', start: '03:00' } },
        ],
        [ProblemCode.TotalChanged, { expectedTotalCents: 1 }],
        [
            ProblemCode.PaymentNotPossible,
            { method: PayMethod.PayPal, way: WayToPay.Online },
        ],
        [ProblemCode.DetailsMissing, { way: WayToPay.Online }],
    ])('is %s', async (code, changes) => {
        expect(await refusalOf(await newCart(), changes)).toBe(code);
    });

    it.each<[ProblemCode, CartDetails]>([
        [ProblemCode.DetailsMissing, { ...DETAILS, firstName: ' ' }],
        [ProblemCode.InvalidPhone, { ...DETAILS, phone: '12' }],
        [ProblemCode.InvalidEmail, { ...DETAILS, email: 'anna' }],
    ])('is %s for wrong details', async (code, details) => {
        expect(await refusalOf(await newCart({ details }))).toBe(code);
    });

    it('is cart_empty without a dish', async () => {
        expect(await refusalOf(await newCart({ pieces: 0 }))).toBe(
            ProblemCode.CartEmpty,
        );
    });

    it('is not_found for a cart that is not there', async () => {
        const body = await bodyFor(await newCart());
        const { answer } = await send('cart_unknown', body);
        expect(answer).toMatchObject({ code: ProblemCode.NotFound });
    });

    it.each<[ProblemCode, object]>([
        [ProblemCode.OrderingOff, { enabled: false }],
        [ProblemCode.TooManyItems, { maxItems: 1, maxPerDish: 1 }],
        [ProblemCode.TooManyOfDish, { maxPerDish: 1 }],
        [ProblemCode.TooHeavy, { maxWeightKg: 3 }],
    ])('is %s when the settings say so', async (code, content) => {
        const cartId = await newCart();
        const body = await bodyFor(cartId);
        const { answer } = await whileOrdering(content, () =>
            send(cartId, body),
        );
        expect(answer).toMatchObject({ code });
    });

    const tomorrow = addDays(dayOf(new Date()), 1);

    it.each([
        [ProblemCode.DishOff, { available: false }],
        [
            ProblemCode.PreorderTooLate,
            { order_until: new Date(0), preorder_day: tomorrow },
        ],
    ])('is %s when the dish changed', async (code, changes) => {
        const cartId = await newCart();
        const body = await bodyFor(cartId);
        const { answer } = await whileDish(dishId, changes, () =>
            send(cartId, body),
        );
        expect(answer).toMatchObject({ code });
    });

    it('is preorder_other_day with two days', async () => {
        const cartId = await newCart();
        await addDish(shop.scope).run({
            input: {
                ...guest(),
                cartId,
                choices: [],
                dishId: otherDishId,
                pieces: 1,
            },
        });
        const body = await bodyFor(cartId);
        const order_until = addMinutes(new Date(), 60);
        const { answer } = await whileDish(
            dishId,
            { order_until, preorder_day: tomorrow },
            () =>
                whileDish(
                    otherDishId,
                    { order_until, preorder_day: addDays(tomorrow, 1) },
                    () => send(cartId, body),
                ),
        );
        expect(answer).toMatchObject({ code: ProblemCode.PreorderOtherDay });
    });

    it(
        'is busy while somebody else holds the cart',
        async () => {
            const cartId = await newCart();
            const body = await bodyFor(cartId);
            const locking = shop.scope.resolve(Modules.LOCKING);
            const ownerId = randomUUID();
            await locking.acquire(cartId, { expire: 60, ownerId });
            try {
                const { answer } = await send(cartId, body);
                expect(answer).toMatchObject({ code: ProblemCode.Busy });
            } finally {
                await locking.release(cartId, { ownerId });
            }
        },
        LONGEST_LOCK_MS,
    );
});

describe('the limit on ordering', () => {
    it('counts orders and not mistakes', async () => {
        const visitor = nextVisitor();
        const wrong = await newCart();
        const mistake = await bodyFor(wrong, { pickupConfirmed: false });
        for (let at = 0; at <= TRIES; at += 1) {
            const { answer } = await send(wrong, mistake, visitor);
            expect(answer).toMatchObject({
                code: ProblemCode.PickupNotConfirmed,
            });
        }
        for (let at = 0; at < TRIES; at += 1) {
            const cartId = await newCart();
            const { status } = await send(
                cartId,
                await bodyFor(cartId),
                visitor,
            );
            expect(status).toBe(200);
        }
        const last = await newCart();
        const { answer, status } = await send(
            last,
            await bodyFor(last),
            visitor,
        );
        expect(status).toBe(TOO_MANY);
        expect(answer).toMatchObject({ code: ProblemCode.TooManyAttempts });
    });
});
