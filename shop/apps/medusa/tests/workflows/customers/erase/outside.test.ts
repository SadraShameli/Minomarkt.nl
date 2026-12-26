import type { MedusaContainer } from '@medusajs/framework/types';
import { describe, expect, it, vi } from 'vitest';

import { measuring } from '../../../../src/workflows/customers/erase/outside.ts';
import type { PersonData } from '../../../../src/workflows/customers/erase/source.ts';

const { forgetMeasuring } = vi.hoisted(() => ({ forgetMeasuring: vi.fn() }));

vi.mock('../../../../src/workflows/measuring/forget.ts', () => ({
    forgetMeasuring,
}));
vi.mock('../../../../src/workflows/newsletter/forget-contact.ts', () => ({
    forgetContact: vi.fn(),
}));

const scope = {} as MedusaContainer;
const PERSON: PersonData = {
    customerIds: [],
    emails: [],
    orderIds: ['order_1', 'order_2'],
    ownEmails: [],
    ownPhones: [],
    phones: [],
};

describe('the measuring values', () => {
    it('are done when Algolia has forgotten the visitor', async () => {
        forgetMeasuring.mockResolvedValue({ isForgotten: true, status: null });
        expect(await measuring.erase(scope, PERSON)).toEqual({
            erased: 2,
            isDone: true,
        });
        expect(forgetMeasuring).toHaveBeenCalledWith(scope, PERSON.orderIds);
    });

    it('are not done while Algolia fails', async () => {
        forgetMeasuring.mockResolvedValue({ isForgotten: false, status: 503 });
        expect((await measuring.erase(scope, PERSON)).isDone).toBe(false);
    });
});
