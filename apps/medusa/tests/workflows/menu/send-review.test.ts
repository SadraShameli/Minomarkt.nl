import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { ActorKind } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '~/modules/dish/index';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import { sendReview } from '~/workflows/menu/send-review';

const calls = vi.hoisted(() => ({
    createReviews: vi.fn(),
    deleteReviews: vi.fn(),
    emit: vi.fn(),
    listReviews: vi.fn(),
    raiseAlert: vi.fn(),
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

vi.mock('~/workflows/customers/read/reviews', () => ({
    showReviews: async () => [
        {
            dish: { id: 'dish', name: 'Verzonnen gerecht' },
            name: 'Noor',
            realBuyer: false,
            stars: 5,
            text: 'Verzonnen en lekker.',
        },
    ],
}));
vi.mock('~/workflows/messages/dish-photos', () => ({
    readDishPhotos: async () => new Map(),
}));
vi.mock('~/workflows/messages/raise-alert', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep(
        'raise-alert',
        async (alert: Record<string, unknown>) => {
            await calls.raiseAlert(alert);
            return new sdk.StepResponse(null);
        },
    );
    return {
        raiseAlert: (kind: string, subject: object, values: object) =>
            step({ kind, subject, values }),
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
    scope.register(
        ORDERS_MODULE,
        asValue({ listOrderRecords: async () => [] }),
    );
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
    expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith({
        kind: 'review_new',
        subject: { id: 'review_1', type: 'review' },
        values: expect.objectContaining({
            name: 'Noor',
            reviewId: 'review_1',
            stars: 5,
        }) as unknown,
    });
});

it('keeps no review that the shop is not told about', async () => {
    calls.raiseAlert.mockRejectedValue(new Error('Invented fault'));
    await expect(send()).rejects.toThrow('Invented fault');
    expect(calls.deleteReviews).toHaveBeenCalledExactlyOnceWith('review_1');
    expect(calls.emit).not.toHaveBeenCalled();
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
    expect(calls.raiseAlert).not.toHaveBeenCalled();
});
