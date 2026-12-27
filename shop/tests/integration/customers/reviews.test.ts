import { randomUUID } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { AmountPart } from '@minomarkt/shared/values/order';
import { Channel, ReviewState } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { REVIEWS_MODULE } from '../../../apps/medusa/src/modules/reviews/index.ts';
import type { ReviewsService } from '../../../apps/medusa/src/modules/reviews/service.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import {
    handleReview,
    HandleReviewInput,
} from '../../../apps/medusa/src/workflows/customers/handle-review.ts';
import {
    readReviews,
    ReviewQuestion,
} from '../../../apps/medusa/src/workflows/customers/read/reviews.ts';
import {
    tellForgottenReviews,
    tellNewReview,
} from '../../../apps/medusa/src/workflows/customers/tell-new-review.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf } from './invented-owner.ts';
import { makeOrder } from './invented-people.ts';

let shop: StartedShop;
let reviews: ReviewsService;
let owner: StaffPerson;
let dishId: string;
let reviewId: string;

function handle(body: HandleReviewInput, person = owner) {
    return handleReview(
        shop.scope,
        { channel: Channel.Dashboard, person },
        reviewId,
        body,
    );
}

async function review() {
    const [row] = await reviews.listReviews({ id: reviewId });
    return row;
}

async function answeredAt(): Promise<string | null> {
    return (await review())?.answered_at?.toISOString() ?? null;
}

const APPROVE = { seen: ReviewState.Waiting, state: ReviewState.Approved };
const REFUSE = { seen: ReviewState.Waiting, state: ReviewState.Refused };

beforeAll(async () => {
    shop = await startShop();
    reviews = shop.scope.resolve<ReviewsService>(REVIEWS_MODULE);
    owner = await makeStaff(shop.scope);
});

afterAll(() => shop?.stop());

beforeEach(async () => {
    const dish = await shop.scope
        .resolve(Modules.PRODUCT)
        .createProducts({ title: 'Verzonnen gerecht' });
    dishId = dish.id;
    const { id } = await reviews.createReviews({
        dish_id: dishId,
        name: 'Verzonnen Gast',
        received_at: new Date(),
        stars: 4,
        text: 'Lekker en warm.',
    });
    reviewId = id;
});

describe('deciding about a review', () => {
    it('approves once, tells the site and writes one line', async () => {
        const emit = vi.spyOn(shop.scope.resolve(Modules.EVENT_BUS), 'emit');
        await handle(APPROVE);
        const events = emit.mock.calls
            .flatMap(([messages]) => messages)
            .filter(({ name }) => name === ShopEvent.DishChanged);
        emit.mockRestore();
        expect(events.map(({ data }) => data)).toEqual([
            { categoryIds: [], dishIds: [dishId], packageIds: [] },
        ]);
        expect(await review()).toMatchObject({
            person: owner.id,
            state: ReviewState.Approved,
            text: 'Lekker en warm.',
        });
        const logs = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({
                action: StaffAction.ReviewHandle,
                result: ActionResult.Done,
                subject: reviewId,
            });
        expect(logs).toHaveLength(1);
    });

    it('lets one of two decisions at once win', async () => {
        const answers = await Promise.all([
            problemOf(handle(APPROVE)),
            problemOf(handle(REFUSE)),
        ]);
        const refused = answers.filter((answer) => answer !== null);
        expect(refused).toHaveLength(1);
        expect(refused[0]).toMatchObject({
            code: ProblemCode.ChangedMeanwhile,
            values: { person: owner.name, state: (await review())?.state },
        });
    });

    it('goes back to waiting', async () => {
        await handle(REFUSE);
        await handle({
            seen: ReviewState.Refused,
            state: ReviewState.Waiting,
        });
        expect(await review()).toMatchObject({
            decided_at: null,
            state: ReviewState.Waiting,
        });
    });

    it('takes no text, stars or name', () => {
        for (const field of ['name', 'stars', 'text']) {
            expect(
                HandleReviewInput.safeParse({ ...APPROVE, [field]: 'x' })
                    .success,
            ).toBe(false);
        }
    });
});

describe('answering a review', () => {
    it('saves, changes and removes one answer', async () => {
        await handle({ answer: 'Dank je wel!', seen: null });
        expect((await review())?.answer).toBe('Dank je wel!');
        await handle({ answer: null, seen: await answeredAt() });
        expect(await review()).toMatchObject({
            answer: null,
            answered_at: null,
            state: ReviewState.Waiting,
        });
    });

    it('keeps the first of two answers at once', async () => {
        const answers = await Promise.all([
            problemOf(handle({ answer: 'Van de een', seen: null })),
            problemOf(handle({ answer: 'Van de ander', seen: null })),
        ]);
        expect(
            answers.flatMap((answer) => (answer ? [answer.code] : [])),
        ).toEqual([ProblemCode.ChangedMeanwhile]);
        const winner = answers[0] === null ? 'Van de een' : 'Van de ander';
        expect((await review())?.answer).toBe(winner);
    });

    it('removes no answer that was changed meanwhile', async () => {
        await handle({ answer: 'Eerste', seen: null });
        const seen = await answeredAt();
        await handle({ answer: 'Tweede', seen });
        const problem = await problemOf(handle({ answer: null, seen }));
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
        expect((await review())?.answer).toBe('Tweede');
    });
});

describe('reading reviews', () => {
    it('scenario 9: marks a real buyer and names a dish that is gone', async () => {
        const orderId = await makeOrder(shop.scope, {});
        const lineId = `item_${randomUUID()}`;
        await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderLineAmounts({
                amount: 1,
                coupon_cents: 0,
                gross_cents: 1000,
                line_item_id: lineId,
                name: 'Verzonnen gerecht',
                net_cents: 1000,
                order_id: orderId,
                package_cents: 0,
                part: AmountPart.Goods,
                points_cents: 0,
                vat_cents: 83,
                vat_rate: 900,
            });
        await reviews.updateReviews({ id: reviewId, order_line_id: lineId });
        await shop.scope
            .resolve(Modules.PRODUCT)
            .softDeleteProducts([dishId]);
        const found = await readReviews(
            shop.scope,
            ReviewQuestion.parse({ dish: dishId, stars: '4' }),
        );
        expect(found.reviews).toMatchObject([
            {
                dish: { name: 'Verzonnen gerecht' },
                order: { id: orderId },
                realBuyer: true,
            },
        ]);
    });

    it('names every dish with a review once for the filter', async () => {
        await reviews.createReviews({
            dish_id: dishId,
            name: 'Verzonnen Gast',
            received_at: new Date(),
            stars: 5,
            text: 'Nog een keer.',
        });
        const { dishes } = await readReviews(
            shop.scope,
            ReviewQuestion.parse({}),
        );
        expect(dishes.filter(({ id }) => id === dishId)).toEqual([
            { id: dishId, name: 'Verzonnen gerecht' },
        ]);
    });
});

describe('the alert about a new review', () => {
    it('goes out once, also when the event was lost', async () => {
        await tellForgottenReviews(shop.scope);
        await tellNewReview(shop.scope, reviewId);
        await tellNewReview(shop.scope, reviewId);
        const alerts = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({
                key: `alert:${AlertKind.ReviewNew}:${reviewId}:dashboard`,
            });
        expect(alerts).toHaveLength(1);
    });
});
