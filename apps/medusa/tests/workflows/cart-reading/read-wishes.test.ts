import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readWishes } from '~/workflows/cart-reading/read-wishes';

const listCustomerProfiles = vi.fn();
const scope = {
    resolve: () => ({ listCustomerProfiles }),
} as unknown as MedusaContainer;
const customer = { email: null, id: 'cus_1' };

beforeEach(() => {
    listCustomerProfiles.mockReset();
});

describe('what a customer saved', () => {
    it('is nothing for a guest, without a question', async () => {
        expect(await readWishes(scope, { customer: null })).toEqual({
            allergenIdsToAvoid: [],
            preferredTime: null,
        });
        expect(listCustomerProfiles).not.toHaveBeenCalled();
    });

    it('comes from one question', async () => {
        listCustomerProfiles.mockResolvedValue([
            { allergens: ['term_1'], preferred_pickup_time: '18:00' },
        ]);
        expect(await readWishes(scope, { customer })).toEqual({
            allergenIdsToAvoid: ['term_1'],
            preferredTime: '18:00',
        });
        expect(listCustomerProfiles).toHaveBeenCalledOnce();
    });

    it.each([null, '', 'later'])(
        'has no time with the preference %j',
        async (preferred) => {
            listCustomerProfiles.mockResolvedValue([
                { allergens: null, preferred_pickup_time: preferred },
            ]);
            expect(await readWishes(scope, { customer })).toEqual({
                allergenIdsToAvoid: [],
                preferredTime: null,
            });
        },
    );

    it('is nothing without a profile', async () => {
        listCustomerProfiles.mockResolvedValue([]);
        expect(await readWishes(scope, { customer })).toEqual({
            allergenIdsToAvoid: [],
            preferredTime: null,
        });
    });
});
