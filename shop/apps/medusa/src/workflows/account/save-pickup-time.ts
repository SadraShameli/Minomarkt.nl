import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { PickupSettings } from '@minomarkt/shared/settings/pickup';
import type { PreferredTime } from '@minomarkt/shared/shapes/account';
import type { ClockTime } from '@minomarkt/shared/shapes/basics';
import type { ActorKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

const MINUTES_PER_HOUR = 60;

export interface SavePickupTimeInput {
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly wish: PreferredTime;
}

function minutesOf(time: ClockTime): number {
    const [hours = 0, minutes = 0] = time.split(':').map(Number);
    return hours * MINUTES_PER_HOUR + minutes;
}

function clockTimeOf(minutes: number): ClockTime {
    return [Math.floor(minutes / MINUTES_PER_HOUR), minutes % MINUTES_PER_HOUR]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');
}

export function offeredTimes(
    { groups }: HoursSettings,
    { slotMinutes }: Pick<PickupSettings, 'slotMinutes'>,
): ClockTime[] {
    const open = (
        groups.find(({ isPickup }) => isPickup)?.days ?? []
    ).flatMap(({ closed, closes, opens }) =>
        closed || opens === null || closes === null
            ? []
            : [{ closes: minutesOf(closes), opens: minutesOf(opens) }],
    );
    if (open.length === 0) {
        return [];
    }
    const first = Math.min(...open.map(({ opens }) => opens));
    const last = Math.max(...open.map(({ closes }) => closes)) - slotMinutes;
    const times: ClockTime[] = [];
    for (let start = first; start <= last; start += slotMinutes) {
        times.push(clockTimeOf(start));
    }
    return times;
}

export async function readOfferedTimes(): Promise<ClockTime[]> {
    const [hours, pickup] = await Promise.all([
        readSettings(SettingGroup.Hours),
        readSettings(SettingGroup.Pickup),
    ]);
    return offeredTimes(hours, pickup);
}

export function keepOffered(
    time: string | null | undefined,
    offered: readonly ClockTime[],
): ClockTime | null {
    return offered.find((candidate) => candidate === time) ?? null;
}

const savePickupTimeStep = createStep(
    'save-preferred-pickup-time',
    async (
        { actor: { customerId }, wish }: SavePickupTimeInput,
        { container },
    ) => {
        const time = keepOffered(wish.time, await readOfferedTimes());
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { preferred_pickup_time: time });
        const saved: PreferredTime = { time };
        return new StepResponse(saved, {
            customerId,
            time: before.preferred_pickup_time,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(undo.customerId, {
                    preferred_pickup_time: undo.time,
                });
        }
    },
);

export const savePickupTime = createWorkflow(
    'save-pickup-time',
    (input: WorkflowData<SavePickupTimeInput>) =>
        new WorkflowResponse(savePickupTimeStep(input)),
);
