import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { startTimes } from '@minomarkt/shared/pickup-steps';
import type { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { PickupSettings } from '@minomarkt/shared/settings/pickup';
import type { PreferredTime } from '@minomarkt/shared/shapes/account';
import type { ClockTime } from '@minomarkt/shared/shapes/basics';
import type { ActorKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readSettings } from '~/modules/system/settings/read';

import { changeProfile } from './change-profile.ts';

export interface SavePickupTimeInput {
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly wish: PreferredTime;
}

export function offeredTimes(
    { groups }: HoursSettings,
    { slotMinutes }: Pick<PickupSettings, 'slotMinutes'>,
): ClockTime[] {
    const days = groups.find(({ isPickup }) => isPickup)?.days ?? [];
    const times = days.flatMap(({ closed, closes, opens }) =>
        closed || opens === null || closes === null
            ? []
            : startTimes({ closes, opens }, slotMinutes),
    );
    return [...new Set(times)].toSorted();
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

const readOfferedWish = createStep(
    'read-offered-pickup-time',
    async ({ time }: PreferredTime): Promise<StepResponse<PreferredTime>> =>
        new StepResponse({ time: keepOffered(time, await readOfferedTimes()) }),
);

export const savePickupTime = createWorkflow(
    'save-pickup-time',
    (input: WorkflowData<SavePickupTimeInput>) => {
        const wish = readOfferedWish(input.wish);
        changeProfile({
            change: { preferred_pickup_time: wish.time },
            customerId: input.actor.customerId,
        });
        return new WorkflowResponse(wish);
    },
);
