import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, expect, it, vi } from 'vitest';

import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
} from '~/workflows/catalogue/staff-work';

const calls = vi.hoisted(() => ({ logAction: vi.fn(), writeLog: vi.fn() }));

vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            calls.logAction(line);
            return new sdk.StepResponse(null);
        }),
    };
});

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));

const PERSON: StaffPerson = {
    email: 'eigenaar@example.test',
    id: 'staff_1',
    name: 'Verzonnen Eigenaar',
    role: Role.Owner,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_1',
};

const saveStep = createStep(
    'invented-save',
    async () =>
        new StepResponse({
            fields: ['title'],
            id: 'prod_1',
            madeIds: ['catver_1'],
        }),
);

const save = createWorkflow('invented-work', (input: CatalogueAct) => {
    const saved = saveStep();
    logCatalogue(CatalogueWork.SaveDish, input, {
        fields: saved.fields,
        subject: saved.id,
        versionIds: saved.madeIds,
    });
    return new WorkflowResponse(saved.id);
});

let scope: MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
});

it('writes who did what, and gives the result', async () => {
    const result = await runAsStaff(
        scope,
        PERSON,
        { subject: 'prod_1' },
        (act) => save(scope).run({ input: act }),
    );
    expect(result).toBe('prod_1');
    expect(calls.logAction).toHaveBeenCalledExactlyOnceWith({
        action: StaffAction.CatalogueEdit,
        channel: 'dashboard',
        details: {
            fields: ['title'],
            versionId: 'catver_1',
            work: 'save-dish',
        },
        key: expect.any(String) as unknown,
        person: {
            kind: 'staff',
            name: 'Verzonnen Eigenaar',
            role: Role.Owner,
            staffId: 'staff_1',
        },
        result: 'done',
        subject: 'prod_1',
    });
});

it('writes a failure under the action that was asked', async () => {
    const work = runAsStaff(
        scope,
        PERSON,
        { action: StaffAction.DishStock, subject: 'prod_1' },
        async () => {
            throw new Error('Invented fault');
        },
    );
    await expect(work).rejects.toThrow('Invented fault');
    expect(calls.writeLog).toHaveBeenCalledExactlyOnceWith(
        scope,
        expect.objectContaining({
            action: StaffAction.DishStock,
            result: 'failed',
            subject: 'prod_1',
        }),
    );
});
