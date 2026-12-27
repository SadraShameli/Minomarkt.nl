import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { endSessions } from '../account/customer-token.ts';
import { CorrectionWork } from './correction-input.ts';
import { type CorrectionBase, logCorrection } from './correction-line.ts';

export const signOutEverywhere = createWorkflow(
    'sign-out-everywhere',
    (input: WorkflowData<CorrectionBase>) => {
        endSessions(input.customerId);
        logCorrection(input, CorrectionWork.SignOut);
        return new WorkflowResponse(input.customerId);
    },
);
