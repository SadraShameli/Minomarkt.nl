import {
    generateJwtToken,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { REVIEWS_MODULE } from '@minomarkt/medusa/src/modules/reviews/index';
import type { ReviewsService } from '@minomarkt/medusa/src/modules/reviews/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import {
    type Reviewer,
    sendReview,
} from '@minomarkt/medusa/src/workflows/menu/send-review';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import {
    ActorKind,
    Channel,
    ReviewState,
} from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const GUEST: Reviewer = {
    emailKey: 'invented-email-key',
    kind: ActorKind.Guest,
    name: 'Verzonnen Gast',
};

let shop: StartedShop;
let dishId: string;
let number = 0;

function reviewsOf(dish: string) {
    return shop.scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviews({ dish_id: dish });
}

async function makeDish(): Promise<string> {
    number += 1;
    const product = await shop.scope.resolve(Modules.PRODUCT).createProducts({
        status: ProductStatus.PUBLISHED,
        title: `Verzonnen gerecht ${number}`,
    });
    await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .createDishDetails({ product_id: product.id });
    return product.id;
}

async function makeCustomer(): Promise<string> {
    number += 1;
    const customer = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({
            email: `klant-${number}@example.test`,
            first_name: 'Noor',
            last_name: 'Verzonnen',
        });
    return customer.id;
}

async function makeOrder({
    customerId,
    dish = dishId,
    lines = 1,
    state = OrderState.PickedUp,
}: {
    customerId?: string;
    dish?: string;
    lines?: number;
    state?: OrderState;
} = {}) {
    number += 1;
    const key = `invented-key-${number}`;
    const order = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        customer_id: customerId,
        items: Array.from({ length: lines }, () => ({
            product_id: dish,
            quantity: 1,
            title: 'Verzonnen gerecht',
            unit_price: 10,
        })),
    });
    await shop.scope.resolve<OrdersService>(ORDERS_MODULE).createOrderRecords({
        access_key: key,
        channel: Channel.Site,
        order_id: order.id,
        picked_up_at: state === OrderState.PickedUp ? new Date() : null,
        placed_at: new Date(),
        state,
        visible_number: number,
        way_to_pay: WayToPay.Cash,
    });
    return { key, lineIds: (order.items ?? []).map(({ id }) => id) };
}

async function send(
    orderKey?: string,
    actor: Reviewer = GUEST,
    text = 'Lekker en warm.',
) {
    const { result } = await sendReview(shop.scope).run({
        input: {
            actor,
            review: { dishId, orderKey, stars: 4, text },
        },
    });
    return result;
}

async function post(
    body: Record<string, unknown>,
    headers: Record<string, string> = {},
) {
    number += 1;
    const response = await shop.ask('/store/shop/reviews', {
        body: JSON.stringify({
            dishId,
            email: 'gast@example.test',
            name: 'Verzonnen Gast',
            stars: 5,
            text: 'Heel lekker.',
            ...body,
        }),
        headers: {
            'content-type': 'application/json',
            'x-visitor-ip': `192.0.2.${number}`,
            ...headers,
        },
        method: 'POST',
    });
    const answer: unknown = await response.json();
    return { answer, status: response.status };
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    dishId = await makeDish();
});

describe('send-review', () => {
    it('saves a review of anyone, unmarked and waiting', async () => {
        await send();
        expect(await reviewsOf(dishId)).toEqual([
            expect.objectContaining({
                customer_id: null,
                email_key: 'invented-email-key',
                name: 'Verzonnen Gast',
                order_line_id: null,
                stars: 4,
                state: ReviewState.Waiting,
                text: 'Lekker en warm.',
            }),
        ]);
    });

    it('marks a review with the key of a picked up order', async () => {
        const { key, lineIds } = await makeOrder();
        await send(key);
        expect(await reviewsOf(dishId)).toEqual([
            expect.objectContaining({
                order_line_id: lineIds[0],
                state: ReviewState.Waiting,
            }),
        ]);
    });

    it('marks a review of the account that picked up the dish', async () => {
        const customerId = await makeCustomer();
        const { lineIds } = await makeOrder({ customerId });
        await send(undefined, { customerId, kind: ActorKind.Customer });
        expect(await reviewsOf(dishId)).toEqual([
            expect.objectContaining({
                customer_id: customerId,
                email_key: null,
                name: 'Noor',
                order_line_id: lineIds[0],
            }),
        ]);
    });

    it('never marks with the order of another account', async () => {
        await makeOrder({ customerId: await makeCustomer() });
        await send(undefined, {
            customerId: await makeCustomer(),
            kind: ActorKind.Customer,
        });
        const [review] = await reviewsOf(dishId);
        expect(review?.order_line_id).toBeNull();
    });

    it.each([
        OrderState.Received,
        OrderState.Ready,
        OrderState.NotPickedUp,
        OrderState.Cancelled,
    ])('saves a review without mark for an order in %s', async (state) => {
        const { key } = await makeOrder({ state });
        await send(key);
        const [review] = await reviewsOf(dishId);
        expect(review?.order_line_id).toBeNull();
    });

    it('never marks a dish that was not in the order', async () => {
        const { key } = await makeOrder({ dish: await makeDish() });
        await send(key);
        const [review] = await reviewsOf(dishId);
        expect(review?.order_line_id).toBeNull();
    });

    it('gives each order line one mark and keeps later reviews', async () => {
        const { key, lineIds } = await makeOrder({ lines: 2 });
        for (const text of ['Lekker.', 'Weer lekker.', 'Nog steeds lekker.']) {
            await send(key, GUEST, text);
        }
        const marks = (await reviewsOf(dishId)).map(
            (review) => review.order_line_id,
        );
        expect(marks).toHaveLength(3);
        expect(new Set(marks)).toEqual(new Set([...lineIds, null]));
    });

    it('gives one mark when two reviews arrive together', async () => {
        const { key, lineIds } = await makeOrder();
        await Promise.all([
            send(key, GUEST, 'Lekker.'),
            send(key, GUEST, 'Weer lekker.'),
        ]);
        const marks = (await reviewsOf(dishId)).map(
            (review) => review.order_line_id,
        );
        expect(marks).toHaveLength(2);
        expect(new Set(marks)).toEqual(new Set([...lineIds, null]));
    });

    it('keeps the same review only once when it is sent again', async () => {
        const { key, lineIds } = await makeOrder();
        const first = await send(key);
        expect(await Promise.all([send(key), send()])).toEqual([first, first]);
        expect(await reviewsOf(dishId)).toEqual([
            expect.objectContaining({
                id: first.reviewId,
                order_line_id: lineIds[0],
            }),
        ]);
    });

    it('tells with only an id that a review arrived', async () => {
        const emit = vi.spyOn(shop.scope.resolve(Modules.EVENT_BUS), 'emit');
        const { reviewId } = await send();
        const messages = emit.mock.calls.flatMap(([message]) => message);
        emit.mockRestore();
        expect(messages).toContainEqual(
            expect.objectContaining({
                data: { reviewId },
                name: ShopEvent.ReviewReceived,
            }),
        );
    });

    it('saves the alert together with the review', async () => {
        const { reviewId } = await send();
        const alerts = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({
                key: `alert:${AlertKind.ReviewNew}:${reviewId}:dashboard`,
            });
        expect(alerts).toHaveLength(1);
    });

    it('lets the database refuse a second mark on one line', async () => {
        const reviews = shop.scope.resolve<ReviewsService>(REVIEWS_MODULE);
        const { lineIds } = await makeOrder();
        const marked = {
            dish_id: dishId,
            order_line_id: lineIds[0],
            received_at: new Date(),
        };
        await reviews.createReviews(marked);
        await expect(reviews.createReviews(marked)).rejects.toThrow();
        expect(await reviewsOf(dishId)).toHaveLength(1);
    });

    it('refuses a product that is no dish', async () => {
        const product = await shop.scope
            .resolve(Modules.PRODUCT)
            .createProducts({
                status: ProductStatus.PUBLISHED,
                title: 'Verzonnen keuze',
            });
        dishId = product.id;
        const error: unknown = await send().catch((error: unknown) => error);
        expect(readProblem(error)?.code).toBe(ProblemCode.NotFound);
        expect(await reviewsOf(dishId)).toEqual([]);
    });
});

describe('POST /store/shop/reviews', () => {
    it('answers the same for a right, wrong and unusable key', async () => {
        const { key } = await makeOrder();
        const answers = [
            await post({ orderKey: key, text: 'Met de goede sleutel.' }),
            await post({ orderKey: 'invented-wrong-key', text: 'Met foute.' }),
            await post({ orderKey: 'x'.repeat(500), text: 'Met te lange.' }),
            await post({ text: 'Zonder sleutel.' }),
        ];
        expect(new Set(answers.map((each) => JSON.stringify(each)))).toEqual(
            new Set([
                JSON.stringify({ answer: { received: true }, status: 201 }),
            ]),
        );
        expect(await reviewsOf(dishId)).toHaveLength(4);
    });

    it('keeps the address of a guest only as a key', async () => {
        await post({ email: ' Gast@Example.test ' });
        const { emailKey } = personKeys(
            { email: 'gast@example.test' },
            shop.settings.PERSON_KEY,
        );
        const [review] = await reviewsOf(dishId);
        expect(emailKey).toBeDefined();
        expect(review?.email_key).toBe(emailKey);
        expect(JSON.stringify(review)).not.toMatch(/example\.test/i);
    });

    it('saves nothing when the hidden field is filled', async () => {
        expect(await post({ trap: 'https://example.test' })).toEqual({
            answer: { received: true },
            status: 201,
        });
        expect(await reviewsOf(dishId)).toEqual([]);
    });

    it('names every field that is missing or wrong', async () => {
        const { answer } = await post({
            email: 'geen adres',
            name: ' ',
            stars: 6,
            text: 'x'.repeat(2001),
        });
        expect(answer).toEqual({
            code: ProblemCode.DetailsMissing,
            values: {
                fields: expect.arrayContaining([
                    { fault: 'required', field: 'stars' },
                    { fault: 'too_long', field: 'text', maximum: 2000 },
                    { fault: 'required', field: 'name' },
                    { fault: 'invalid', field: 'email' },
                ]) as unknown,
            },
        });
        expect(await reviewsOf(dishId)).toEqual([]);
    });

    it('needs no name or address from a signed-in customer', async () => {
        const customerId = await makeCustomer();
        await shop.scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .createCustomerProfiles({
                customer_id: customerId,
                display_name: 'Verzonnen Naam',
            });
        const token = generateJwtToken(
            {
                actor_id: customerId,
                actor_type: 'customer',
                app_metadata: { customer_id: customerId },
                auth_identity_id: 'authid_invented',
            },
            { expiresIn: '1h', secret: shop.settings.JWT_SECRET },
        );
        const { status } = await post(
            { email: undefined, name: undefined },
            { authorization: `Bearer ${token}` },
        );
        expect(status).toBe(201);
        expect(await reviewsOf(dishId)).toEqual([
            expect.objectContaining({
                customer_id: customerId,
                name: 'Verzonnen Naam',
            }),
        ]);
    });
});
