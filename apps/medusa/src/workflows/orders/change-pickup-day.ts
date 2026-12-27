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
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type {
    ChangedDay,
    PickupService,
    StoredDay,
} from '~/modules/pickup/service';
import { logAction, type LogActionInput } from '~/workflows/access/log-action';
import { idOfActor } from '~/workflows/place/change-state';
import { readPeople } from '~/workflows/settings/read/owner-settings';

import { type AskedAction, orRefuse } from './staff-step';

const LAST_DAY_AHEAD = 365;

export const CHANGED_SETTING = {
    fields: ['otherDays'],
    group: SettingGroup.Hours,
};

export interface DayChange extends ActorInput {
    readonly closing: { readonly reason: string } | null;
    readonly day: Day;
}

export interface DayAnswer {
    readonly day: Day;
    readonly orderIds: readonly string[];
}

interface UndoDay {
    readonly before: StoredDay | null;
    readonly day: Day;
}

export function closedDay(
    stored: StoredDay | null,
    day: Day,
    reason: string,
    person: string | null,
): StoredDay {
    return stored?.closed
        ? stored
        : {
              closed: true,
              closes: stored?.closes ?? null,
              day,
              opens: stored?.opens ?? null,
              person,
              reason: reason || null,
          };
}

export function reopenedDay(
    stored: StoredDay | null,
    person: string | null,
): StoredDay | null {
    if (!stored?.closed) {
        return stored;
    }
    return stored.opens === null || stored.closes === null
        ? null
        : { ...stored, closed: false, person, reason: null };
}

export function requireDayAhead(day: Day): void {
    const today = dayOf(new Date());
    if (day < today || day > addDays(today, LAST_DAY_AHEAD)) {
        throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
}

export async function refuseSameDay(
    scope: MedusaContainer,
    { before, changedBefore }: Pick<ChangedDay, 'before' | 'changedBefore'>,
): Promise<never> {
    const people = await readPeople(scope, [before?.person ?? null]);
    return throwProblem(ProblemCode.AlreadyDone, {
        at: changedBefore?.toISOString() ?? null,
        person: people.get(before?.person ?? '')?.name ?? null,
        state: null,
    });
}

async function changeDay(
    scope: MedusaContainer,
    { actor, closing, day }: DayChange,
): Promise<StepResponse<DayAnswer, UndoDay>> {
    requireDayAhead(day);
    const person = idOfActor(actor);
    const changed = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .saveDay(scope, day, (stored) =>
            closing === null
                ? reopenedDay(stored, person)
                : closedDay(stored, day, closing.reason, person),
        );
    if (!changed.isChanged) {
        return refuseSameDay(scope, changed);
    }
    return new StepResponse(
        { day, orderIds: changed.orderIds },
        { before: changed.before, day },
    );
}

function askedOf({ actor, channel, closing, day }: DayChange): AskedAction {
    return {
        action:
            closing === null
                ? StaffAction.PickupReopen
                : StaffAction.PickupClose,
        actor,
        channel,
        subject: day,
    };
}

export async function checkDayChange(
    scope: MedusaContainer,
    change: DayChange,
): Promise<void> {
    const { closing, day } = change;
    await orRefuse(scope, askedOf(change), async () => {
        requireDayAhead(day);
        const [stored] = await scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupDays({ day }, { take: 1 });
        const wasClosed = stored?.closed ?? false;
        const willBeClosed = closing !== null;
        if (wasClosed === willBeClosed) {
            await refuseSameDay(scope, {
                before: stored ?? null,
                changedBefore: stored?.updated_at ?? null,
            });
        }
    });
}

const changePickupDayStep = createStep(
    'save-pickup-day',
    async (change: DayChange, { container }) =>
        orRefuse(container, askedOf(change), () =>
            changeDay(container, change),
        ),
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PickupService>(PICKUP_MODULE)
                .saveDay(container, undo.day, () => undo.before);
        }
    },
);

export const changePickupDay = createWorkflow(
    'change-pickup-day',
    (input: WorkflowData<DayChange>) => {
        const answer = changePickupDayStep(input);
        emitEventStep({
            eventName: ShopEvent.SettingsChanged,
            data: transform({ input }, () => CHANGED_SETTING),
        });
        logAction(
            transform({ answer, input }, (given): LogActionInput => {
                const { actor, channel, closing, day, key } = given.input;
                const line = {
                    channel,
                    key,
                    person: actor,
                    result: ActionResult.Done,
                    subject: day,
                };
                return closing === null
                    ? {
                          ...line,
                          action: StaffAction.PickupReopen,
                          details: {},
                      }
                    : {
                          ...line,
                          action: StaffAction.PickupClose,
                          details: { orders: given.answer.orderIds.length },
                      };
            }),
        );
        return new WorkflowResponse(answer);
    },
);
