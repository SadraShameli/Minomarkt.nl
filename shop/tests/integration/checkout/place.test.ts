import { randomUUID } from 'node:crypto';

import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { addDays, dayOf } from '@minomarkt/shared/dates';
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

const DETAILS: CartDetails = {
    email: 'anna@example.test',
    firstName: 'Anna',
    phone: '0612345678',
};

const Tables = z.array(z.object({ name: z.string() }));
const Found = z.object({ rows: z.array(z.object({ found: z.boolean() })) });

let shop: StartedShop;
let dishId: string;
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

async function send(cartId: string, body: object, visitor = nextVisitor()) {
    const response = await shop.ask(`/store/shop/cart/${cartId}/place`, {
        body: JSON.stringify(body),
        headers: {
            'content-type': 'application/json',
            'x-visitor-ip': visitor,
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
    const [dish] = await shop.scope
        .resolve(Modules.PRODUCT)
        .listProducts({ status: 'published' }, { take: 1 });
    dishId = dish?.id ?? '';
    const taxes = shop.scope.resolve(Modules.TAX);
    const [low] = await taxes.listTaxRates({ code: VatClass.Low });
    await taxes.createTaxRateRules({
        reference: 'product',
        reference_id: dishId,
        tax_rate_id: low?.id ?? '',
    });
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
        expect(await tablesWith(order.orderId)).not.toEqual([]);
        expect(await tablesWith(TOKEN)).toEqual([]);
        expect(shop.server.lastOutput).not.toContain(TOKEN);
        expect(shop.worker.lastOutput).not.toContain(TOKEN);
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

    it('is ordering_off while ordering is off', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const cartId = await newCart();
        const setting = await system.createSettings({
            content: { enabled: false },
            group: SettingGroup.Ordering,
        });
        try {
            expect(await refusalOf(cartId)).toBe(ProblemCode.OrderingOff);
        } finally {
            await system.deleteSettings(setting.id);
        }
    });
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
