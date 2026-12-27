import type {
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import { expect, it, vi } from 'vitest';

import { takeBookingsBack } from '~/workflows/refunds/book-refund';

const { cancel } = vi.hoisted(() => ({ cancel: vi.fn() }));

vi.mock('@medusajs/framework/workflows-sdk', async (original) => ({
    ...(await original<object>()),
    createWorkflow: () => () => ({ cancel }),
}));

it('undoes the booked refunds, the newest first', async () => {
    const [first, second] = ['first', 'second'].map(
        (transactionId) =>
            ({ transactionId }) as unknown as WorkflowTransaction,
    );
    if (!first || !second) {
        throw new Error('The invented bookings are missing.');
    }
    await takeBookingsBack({} as MedusaContainer, [first, second]);
    expect(cancel.mock.calls).toEqual([
        [{ transaction: second }],
        [{ transaction: first }],
    ]);
});
