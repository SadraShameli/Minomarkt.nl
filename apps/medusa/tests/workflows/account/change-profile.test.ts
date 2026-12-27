import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { changeProfile } from '~/workflows/account/change-profile';

const failStep = createStep('fail-after-profile', async () => {
    throw new Error('Invented fault');
});

const changeAndFail = createWorkflow('change-profile-and-fail', () => {
    changeProfile({
        change: {
            confirmed_email: null,
            sessions_valid_after: '2027-01-09T12:00:00.000Z',
        },
        customerId: 'cus_1',
    });
    failStep();
    return new WorkflowResponse(undefined);
});

it('puts back only what it changed, with its days as days', async () => {
    const change = vi.fn().mockResolvedValue({
        confirmed_email: 'noor@example.test',
        display_name: 'Noor',
        id: 'cusprof_1',
        sessions_valid_after: new Date('2027-01-01T12:00:00.000Z'),
    });
    const scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue({ changeProfile: change }));
    await expect(changeAndFail(scope).run()).rejects.toThrow('Invented fault');
    expect(change.mock.calls).toEqual([
        [
            'cus_1',
            {
                confirmed_email: null,
                sessions_valid_after: new Date('2027-01-09T12:00:00.000Z'),
            },
        ],
        [
            'cus_1',
            {
                confirmed_email: 'noor@example.test',
                sessions_valid_after: new Date('2027-01-01T12:00:00.000Z'),
            },
        ],
    ]);
});
