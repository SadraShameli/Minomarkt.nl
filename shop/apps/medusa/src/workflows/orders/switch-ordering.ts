import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type {
    StartOrderingInput,
    StopOrderingInput,
} from '@minomarkt/shared/shapes/pickup';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import {
    type SavedSetting,
    SettingOutcome,
    type SystemService,
} from '../../modules/system/service.ts';
import {
    type Fields,
    filledContent,
} from '../../modules/system/settings/change.ts';
import { forgetSettings } from '../../modules/system/settings/read.ts';
import { logAction } from '../access/log-action.ts';
import { idOfActor } from '../place/change-state.ts';
import { readPeople } from '../settings/read/owner-settings.ts';
import { orRefuse } from './staff-step.ts';

type Switched = Pick<OrderingSettings, 'enabled' | 'reopensAt'>;

interface SwitchInput extends StartOrderingInput {
    readonly reason: string;
    readonly wanted: Switched;
}

type UndoSwitch = Pick<SavedSetting, 'previous' | 'version'>;

export function switchedContent(stored: Fields, wanted: Switched): Fields {
    const { enabled } = filledContent(SettingGroup.Ordering, stored);
    return enabled === wanted.enabled ? stored : { ...stored, ...wanted };
}

async function refuseSameSwitch(scope: MedusaContainer): Promise<never> {
    const [last] = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            {
                action: StaffAction.OrderingSwitch,
                result: ActionResult.Done,
            },
            { order: { time: 'DESC' }, take: 1 },
        );
    const people = await readPeople(scope, [last?.person ?? null]);
    return throwProblem(ProblemCode.AlreadyDone, {
        at: last?.time.toISOString() ?? null,
        person: people.get(last?.person ?? '')?.name ?? null,
        state: null,
    });
}

const switchOrderingStep = createStep(
    'switch-ordering',
    async (
        { actor, channel, reason, wanted }: SwitchInput,
        { container },
    ) =>
        orRefuse(
            container,
            {
                action: StaffAction.OrderingSwitch,
                actor,
                channel,
                subject: null,
            },
            async () => {
                const saved = await container
                    .resolve<SystemService>(SYSTEM_MODULE)
                    .changeSetting({
                        change: (stored) => switchedContent(stored, wanted),
                        group: SettingGroup.Ordering,
                        person: idOfActor(actor),
                        reason: reason || null,
                    });
                if (saved.outcome !== SettingOutcome.Saved) {
                    return refuseSameSwitch(container);
                }
                forgetSettings(SettingGroup.Ordering);
                const { fields, previous, version } = saved;
                const undo: UndoSwitch = { previous, version };
                return new StepResponse({ fields: [...fields], version }, undo);
            },
        ),
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<SystemService>(SYSTEM_MODULE)
                .undoSettingChange(SettingGroup.Ordering, undo);
            forgetSettings(SettingGroup.Ordering);
        }
    },
);

function switchOrdering(input: WorkflowData<SwitchInput>) {
    const saved = switchOrderingStep(input);
    emitEventStep({
        eventName: ShopEvent.SettingsChanged,
        data: { fields: saved.fields, group: SettingGroup.Ordering },
    });
    logAction(
        transform({ input, saved }, (given) => ({
            action: StaffAction.OrderingSwitch,
            channel: given.input.channel,
            details: {
                on: given.input.wanted.enabled,
                reopensAt: given.input.wanted.reopensAt,
                versionId: given.saved.version,
            },
            key: given.input.key,
            person: given.input.actor,
            result: ActionResult.Done,
            subject: null,
        })),
    );
    return transform({ saved }, (given) => ({ version: given.saved.version }));
}

export const stopOrdering = createWorkflow(
    'stop-ordering',
    (input: WorkflowData<StopOrderingInput>) =>
        new WorkflowResponse(
            switchOrdering(
                transform({ input }, ({ input: { reopensAt, ...asked } }) => ({
                    ...asked,
                    wanted: { enabled: false, reopensAt },
                })),
            ),
        ),
);

export const startOrdering = createWorkflow(
    'start-ordering',
    (input: WorkflowData<StartOrderingInput>) =>
        new WorkflowResponse(
            switchOrdering(
                transform({ input }, (given) => ({
                    ...given.input,
                    reason: '',
                    wanted: { enabled: true, reopensAt: null },
                })),
            ),
        ),
);
