import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { expect, it, vi } from 'vitest';

import { GET } from '~/api/store/shop/me/ordered-before/route';

const { paidBefore } = vi.hoisted(() => ({ paidBefore: vi.fn() }));

vi.mock('~/modules/orders/paid-before', () => ({ paidBefore }));
vi.mock('~/modules/people/access/require-customer', () => ({
    requireCustomer: async () => ({ customerId: 'cus_1', email: null }),
}));

it.each([true, false])('answers %o for this account alone', async (is) => {
    const response = { json: vi.fn(), set: vi.fn().mockReturnThis() };
    paidBefore.mockResolvedValue(is);
    await GET(
        { scope: {} } as unknown as AuthenticatedMedusaRequest,
        response as unknown as MedusaResponse,
    );
    expect(response.json).toHaveBeenCalledWith({ orderedBefore: is });
    expect(response.set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(paidBefore).toHaveBeenCalledWith(
        {},
        {
            customerId: 'cus_1',
            emailKey: null,
            exceptOrderId: null,
            phoneKey: null,
        },
    );
});
