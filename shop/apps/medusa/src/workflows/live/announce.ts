import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import type { LiveChange } from '../../lib/live-change.ts';

export const ANNOUNCE = 'announce';

const announceStep = createStep(
    { async: true, name: 'announce-change' },
    async (change: LiveChange) => new StepResponse(change),
);

export const announce = createWorkflow(
    ANNOUNCE,
    (change: WorkflowData<LiveChange>) =>
        new WorkflowResponse(announceStep(change)),
);
