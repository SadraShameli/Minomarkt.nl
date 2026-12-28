import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readReviewer, submitReview } from '~/features/reviews/review-action';

const { hasCookie, readCustomer, readSession, sendReview } = vi.hoisted(() => ({
    hasCookie: vi.fn(),
    readCustomer: vi.fn(),
    readSession: vi.fn(),
    sendReview: vi.fn(),
}));

vi.mock('next/headers', () => ({
    cookies: () => Promise.resolve({ has: hasCookie }),
}));
vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({ readCustomer, sendReview }));

const REVIEW = { dishId: 'dish', stars: 5, text: 'Heerlijk.', trap: '' };
const GUEST = {
    ...REVIEW,
    email: 'gast@example.test',
    name: 'Verzonnen Gast',
};

beforeEach(() => {
    hasCookie.mockReturnValue(false);
    readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
    readSession.mockResolvedValue(null);
    sendReview.mockResolvedValue({ received: true });
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('submitReview', () => {
    it('passes on the review of a guest with key and hidden field', async () => {
        const form = { ...GUEST, orderKey: 'invented-key', trap: 'spam' };
        await expect(submitReview(form, null)).resolves.toEqual({
            isStaff: false,
            received: true,
        });
        expect(sendReview).toHaveBeenCalledWith(form);
    });

    it('asks a guest for name and address without calling the shop', async () => {
        await expect(submitReview(REVIEW, null)).resolves.toEqual({
            code: ProblemCode.DetailsMissing,
            values: {
                fields: [
                    { fault: DetailFault.Required, field: 'name' },
                    { fault: DetailFault.Required, field: 'email' },
                ],
            },
        });
        expect(sendReview).not.toHaveBeenCalled();
    });

    it('asks a customer for neither', async () => {
        readSession.mockResolvedValue('token');
        await expect(readReviewer()).resolves.toBe('cus_1');
        await submitReview(REVIEW, 'cus_1');
        expect(sendReview).toHaveBeenCalledWith(REVIEW);
    });

    it.each([
        ['another customer', 'cus_2'],
        ['a guest', null],
    ])('sends no review of %s as this customer', async (_, owner) => {
        readSession.mockResolvedValue('token');
        await expect(submitReview(GUEST, owner)).resolves.toMatchObject({
            code: ProblemCode.ChangedMeanwhile,
        });
        expect(sendReview).not.toHaveBeenCalled();
    });

    it('waits while the shop does not say who is signed in', async () => {
        const busy = { code: ProblemCode.Busy, values: {} };
        readSession.mockResolvedValue('token');
        readCustomer.mockResolvedValue(busy);
        await expect(submitReview(REVIEW, 'cus_1')).resolves.toEqual(busy);
        expect(sendReview).not.toHaveBeenCalled();
    });

    it('gives the refusal of the shop', async () => {
        const problem = { code: ProblemCode.NotFound, values: {} };
        sendReview.mockResolvedValue(problem);
        await expect(submitReview(GUEST, null)).resolves.toBe(problem);
    });

    it('knows a browser of staff', async () => {
        hasCookie.mockReturnValue(true);
        await expect(submitReview(GUEST, null)).resolves.toMatchObject({
            isStaff: true,
        });
    });
});
