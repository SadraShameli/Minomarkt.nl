import { MedusaError } from '@medusajs/framework/utils';
import { describe, expect, it, vi } from 'vitest';

import { againWhenShort } from '~/workflows/cart/again-when-short';

const SHORT = new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    'Some variant does not have the required inventory',
    MedusaError.Codes.INSUFFICIENT_INVENTORY,
);

describe('a cart that Medusa finds too large for the stock', () => {
    it('is asked once more, so that our own check names the dish', async () => {
        const refusal = new Error('Our refusal');
        const change = vi
            .fn<() => Promise<string>>()
            .mockRejectedValueOnce(SHORT)
            .mockRejectedValueOnce(refusal);
        await expect(againWhenShort(change)).rejects.toBe(refusal);
        expect(change).toHaveBeenCalledTimes(2);
    });

    it('does not ask again for another fault, or without one', async () => {
        const fault = new Error('Invented fault');
        const broken = vi.fn(async () => {
            throw fault;
        });
        await expect(againWhenShort(broken)).rejects.toBe(fault);
        expect(broken).toHaveBeenCalledOnce();
        const change = vi.fn(async () => 'done');
        expect(await againWhenShort(change)).toBe('done');
        expect(change).toHaveBeenCalledOnce();
    });
});
