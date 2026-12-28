import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { vi } from 'vitest';

export const flows = {
    confirmVerification: vi.fn(),
    createInvites: vi.fn(),
    deleteInvites: vi.fn(),
    logAction: vi.fn(),
    queueMessage: vi.fn(),
    raiseAlert: vi.fn(),
    refreshInvites: vi.fn(),
    removeUser: vi.fn(),
    requestVerification: vi.fn(),
};

function pretend(name: string, answer: (input: unknown) => unknown) {
    const step = createStep(
        `${name}-step`,
        async (input: Record<string, unknown>) =>
            new StepResponse(await answer(input)),
    );
    return createWorkflow(
        name,
        (input: WorkflowData<Record<string, unknown>>) =>
            new WorkflowResponse(step(input)),
    );
}

const nothing = (name: string) =>
    createStep(name, async () => new StepResponse(null));

export const coreFlows = {
    acquireLockStep: nothing('pretend-acquire-lock'),
    createInvitesWorkflow: pretend('pretend-invites', flows.createInvites),
    deleteInvitesWorkflow: pretend('pretend-uninvite', flows.deleteInvites),
    refreshInviteTokensWorkflow: pretend(
        'pretend-refresh',
        flows.refreshInvites,
    ),
    releaseLockStep: nothing('pretend-release-lock'),
    removeUserAccountWorkflow: pretend('pretend-remove', flows.removeUser),
    requestVerificationWorkflow: pretend(
        'pretend-verification',
        flows.requestVerification,
    ),
};

export const logAction = createStep('log-action', async (line: unknown) => {
    flows.logAction(line);
    return new StepResponse(null);
});

export const queueMessage = createStep(
    'queue-message',
    async (message: unknown) => {
        flows.queueMessage(message);
        return new StepResponse(null);
    },
);

interface RaisedAlert {
    readonly kind: string;
    readonly subject: object;
    readonly values: object;
}

const raiseAlertStep = createStep('raise-alert', async (alert: RaisedAlert) => {
    flows.raiseAlert(alert);
    return new StepResponse(null);
});

export function raiseAlert(kind: string, subject: object, values: object) {
    return raiseAlertStep({ kind, subject, values });
}
