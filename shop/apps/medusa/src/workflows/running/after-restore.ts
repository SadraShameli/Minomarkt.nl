import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { JobOutcome, runJobOnce } from '../../lib/jobs/run-job.ts';
import { withRedis } from '../../lib/redis.ts';
import { DOCUMENTS_MODULE } from '../../modules/documents/index.ts';
import type { DocumentsService } from '../../modules/documents/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { forgetSettings } from '../../modules/system/settings/read.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';
import { SYNC_PAYMENTS } from '../payments/sync-payments.ts';
import { restart } from '../system/restart.ts';
import { type PaymentToFind, readMissingPayments } from './missing-payments.ts';
import { writeErrorSettings } from './write-error-settings.ts';

export const NUMBERS_SKIPPED = 100;

const SKIP_ORDER_NUMBERS = `
    select setval(counter, nextval(counter) + ?)
    from (
        select pg_get_serial_sequence('"order"', 'display_id')::regclass
            as counter
    ) as numbers
`;

export interface AfterRestoreInput {
    readonly restoredAt: Moment;
}

async function setJobsStopped(
    scope: MedusaContainer,
    jobsStopped: boolean,
): Promise<void> {
    await scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, jobsStopped }),
        group: SettingGroup.Running,
        person: null,
    });
    forgetSettings(SettingGroup.Running);
}

const emptyRedisStep = createStep(
    { maxRetries: 0, name: 'empty-redis' },
    async () => {
        await withRedis((redis) => redis.send('FLUSHDB', []));
        return new StepResponse(null);
    },
);

const stopJobsStep = createStep(
    { maxRetries: 0, name: 'stop-jobs' },
    async (_: AfterRestoreInput, { container }) => {
        await setJobsStopped(container, true);
        return new StepResponse(null);
    },
);

const skipNumbersStep = createStep(
    { maxRetries: 0, name: 'skip-numbers' },
    async (_: AfterRestoreInput, { container }) => {
        await container
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .raw(SKIP_ORDER_NUMBERS, [NUMBERS_SKIPPED]);
        await container
            .resolve<DocumentsService>(DOCUMENTS_MODULE)
            .skipNumbers(container, NUMBERS_SKIPPED);
        return new StepResponse(null);
    },
);

const findMissingPaymentsStep = createStep(
    { maxRetries: 0, name: 'find-missing-payments' },
    async ({ restoredAt }: AfterRestoreInput, { container }) =>
        new StepResponse(
            await readMissingPayments(container, new Date(restoredAt)),
        ),
);

const bookPaymentsStep = createStep(
    { maxRetries: 0, name: 'book-payments' },
    async (_: AfterRestoreInput, { container }) => {
        const { outcome } = await runJobOnce(container, SYNC_PAYMENTS);
        if (outcome !== JobOutcome.Done && outcome !== JobOutcome.AlreadyRan) {
            throw new Error(
                'The payments were not booked. The jobs stay off; start this command again',
            );
        }
        return new StepResponse(null);
    },
);

interface TellInput extends AfterRestoreInput {
    readonly missing: readonly PaymentToFind[];
}

const tellStaffStep = createStep(
    { maxRetries: 0, name: 'tell-staff-of-payments' },
    async ({ missing, restoredAt }: TellInput, { container }) => {
        if (missing.length > 0) {
            await raiseAlertAlone(container).run({
                input: {
                    kind: AlertKind.RestoreCheck,
                    subject: {
                        id: new Date(restoredAt).getTime().toString(36),
                        type: 'restore',
                    },
                    values: { payments: missing.length },
                },
            });
        }
        return new StepResponse(null);
    },
);

const startJobsStep = createStep(
    { maxRetries: 0, name: 'start-jobs' },
    async (_: AfterRestoreInput, { container }) => {
        await writeErrorSettings();
        await setJobsStopped(container, false);
        return new StepResponse(null);
    },
);

export const afterRestore = createWorkflow(
    'after-restore',
    (input: WorkflowData<AfterRestoreInput>) => {
        emptyRedisStep();
        stopJobsStep(input);
        skipNumbersStep(input);
        const missing = findMissingPaymentsStep(input);
        bookPaymentsStep(input);
        tellStaffStep({ missing, restoredAt: input.restoredAt });
        startJobsStep(input);
        restart.runAsStep({
            input: transform({ input }, ({ input: { restoredAt } }) => ({
                actor: { kind: ActorKind.System },
                channel: Channel.System,
                key: `after-restore:${restoredAt}`,
            })),
        });
        return new WorkflowResponse(missing);
    },
);
