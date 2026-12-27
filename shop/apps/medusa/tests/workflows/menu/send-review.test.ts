import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { ActorKind } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '../../../src/modules/dish/index.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import { REVIEWS_MODULE } from '../../../src/modules/reviews/index.ts';
import { sendReview } from '../../../src/workflows/menu/send-review.ts';

const calls = vi.hoisted(() => ({
    createReviews: vi.fn(),
    deleteReviews: vi.fn(),
    emit: vi.fn(),
    listReviews: vi.fn(),
}));

vi.mock('@medusajs/medusa/core-flows', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const nothing = (name: string) =>
        sdk.createStep(name, async () => new sdk.StepResponse(null));
    return {
        acquireLockStep: nothing('acquire-lock'),
        emitEventStep: sdk.createStep('emit-event', async (event) => {
            await calls.emit(event);
            return new sdk.StepResponse(null);
        }),
        releaseLockStep: nothing('release-lock'),
    };
});

const REVIEW = { dishId: 'dish', stars: 5, text: 'Verzonnen en lekker.' };

let scope: MedusaContainer;

function send() {
    return sendReview(scope).run({
        input: {
            actor: {
                emailKey: 'invented-key',
                kind: ActorKind.Guest,
                name: 'Noor',
            },
            review: REVIEW,
        },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
    scope.register(
        ContainerRegistrationKeys.QUERY,
        asValue({ graph: async () => ({ data: [{ id: 'dish' }] }) }),
    );
    scope.register(
        DISH_MODULE,
        asValue({ listDishDetails: async () => [{ product_id: 'dish' }] }),
    );
    scope.register(ORDERS_MODULE, asValue({ listOrderRecords: async () => [] }));
    scope.register(PEOPLE_MODULE, asValue({}));
    scope.register(REVIEWS_MODULE, asValue(calls));
    scope.register(
        Modules.LOCKING,
        asValue({ execute: (_: string, work: () => unknown) => work() }),
    );
    calls.listReviews.mockResolvedValue([]);
    calls.createReviews.mockResolvedValue({ id: 'review_1' });
});

it('keeps a review and tells the shop', async () => {
    expect((await send()).result).toEqual({ reviewId: 'review_1' });
    expect(calls.createReviews).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            dish_id: 'dish',
            email_key: 'invented-key',
            stars: 5,
            text: REVIEW.text,
        }),
    );
    expect(calls.emit).toHaveBeenCalledOnce();
});

it('keeps a review once when it is sent again', async () => {
    calls.listReviews.mockResolvedValue([{ id: 'review_1' }]);
    expect((await send()).result).toEqual({ reviewId: 'review_1' });
    expect(calls.listReviews).toHaveBeenCalledWith(
        expect.objectContaining({
            customer_id: null,
            dish_id: 'dish',
            email_key: 'invented-key',
            stars: 5,
            text: REVIEW.text,
        }),
    );
    expect(calls.createReviews).not.toHaveBeenCalled();
    expect(calls.emit).not.toHaveBeenCalled();
});
