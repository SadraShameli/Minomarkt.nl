import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    DELETE,
    GET as GET_ONE,
    POST as CHANGE,
} from '../../../../../src/api/admin/shop/coupons/[id]/route.ts';
import { POST as STOP } from '../../../../../src/api/admin/shop/coupons/[id]/stop/route.ts';
import {
    GET,
    POST,
} from '../../../../../src/api/admin/shop/coupons/route.ts';
import { readProblem } from '../../../../../src/lib/problem.ts';
import { inventStored } from '../../../../admin/components/coupons/invent-coupon.ts';

const calls = vi.hoisted(() => ({
    readCoupon: vi.fn(),
    readCoupons: vi.fn(),
    requireStaff: vi.fn(),
    startChangingCoupon: vi.fn(),
    startDeletingCoupon: vi.fn(),
    startMakingCoupon: vi.fn(),
    startStoppingCoupon: vi.fn(),
}));

vi.mock('../../../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff: calls.requireStaff,
}));
vi.mock(
    import('../../../../../src/workflows/customers/read/coupons.ts'),
    async (importOriginal) => ({
        ...(await importOriginal()),
        readCoupon: calls.readCoupon,
        readCoupons: calls.readCoupons,
    }),
);
vi.mock(
    import('../../../../../src/workflows/customers/start-coupon.ts'),
    async (importOriginal) => ({
        ...(await importOriginal()),
        startChangingCoupon: calls.startChangingCoupon,
        startDeletingCoupon: calls.startDeletingCoupon,
        startMakingCoupon: calls.startMakingCoupon,
        startStoppingCoupon: calls.startStoppingCoupon,
    }),
);

type Handler = typeof GET | typeof STOP;

const OWNER = { id: 'staff_1' };
const ACT = { channel: 'dashboard', person: OWNER };
const response = { json: vi.fn() } as unknown as MedusaResponse;

function ask(
    handler: Handler,
    request: { body?: unknown; query?: unknown } = {},
): Promise<void> {
    return handler(
        {
            params: { id: 'promo_1' },
            query: {},
            scope: {},
            ...request,
        } as unknown as AuthenticatedMedusaRequest,
        response,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.requireStaff.mockResolvedValue(OWNER);
});

describe('the addresses of coupons', () => {
    it.each([
        ['list', GET, StaffAction.CouponMake],
        ['one', GET_ONE, StaffAction.CouponMake],
        ['stop', STOP, StaffAction.CouponStop],
        ['delete', DELETE, StaffAction.CouponRemove],
    ])('ask who it is: %s', async (_name, handler, action) => {
        await ask(handler);
        expect(calls.requireStaff).toHaveBeenCalledWith({}, undefined, action);
    });

    it('do nothing for somebody who may not', async () => {
        calls.requireStaff.mockRejectedValue(new Error('not allowed'));
        for (const handler of [GET, GET_ONE, POST, CHANGE, STOP, DELETE]) {
            await expect(ask(handler)).rejects.toThrow('not allowed');
        }
        const { requireStaff: _, ...work } = calls;
        for (const start of Object.values(work)) {
            expect(start).not.toHaveBeenCalled();
        }
    });

    it('pass on what the list is asked for', async () => {
        await ask(GET, { query: { page: '2', state: 'active', words: 'tien' } });
        expect(calls.readCoupons).toHaveBeenCalledWith(
            {},
            { page: 2, state: 'active', words: 'tien' },
        );
    });

    it('take every field of a new coupon', async () => {
        const coupon = inventStored(
            {},
            { notWithOffers: true, onlyCategoryIds: ['pcat_pizza'] },
        );
        await ask(POST, { body: coupon });
        expect(calls.startMakingCoupon).toHaveBeenCalledWith({}, ACT, coupon);
    });

    it('take a change, or only the answer to the question', async () => {
        const body = {
            coupon: inventStored(),
            seen: 'seen_1',
            switchOn: true,
        };
        await ask(CHANGE, { body });
        await ask(CHANGE, { body: { confirmation: 'invented-code' } });
        expect(
            calls.startChangingCoupon.mock.calls.map((given) => given.at(-1)),
        ).toEqual([body, { confirmation: 'invented-code' }]);
    });

    it('name the wrong field', async () => {
        const problem = await ask(POST, {
            body: { ...inventStored(), code: 'x' },
        }).then(() => null, readProblem);
        expect(problem).toEqual({
            code: 'details_missing',
            values: { fields: [{ fault: 'invalid', field: 'code' }] },
        });
    });
});
