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
import { dayText } from '@minomarkt/shared/format';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import { BookingState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { isHeld } from '~/modules/pickup/count';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService, StoredDay } from '~/modules/pickup/service';
import { chosenTimeOf } from '~/modules/pickup/times';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import { logAction } from '~/workflows/access/log-action';
import { requireSameState, stateOf } from '~/workflows/catalogue/state-of';
import {
    CHANGED_SETTING,
    refuseSameDay,
    requireDayAhead,
} from '~/workflows/orders/change-pickup-day';
import { orRefuse } from '~/workflows/orders/staff-step';
import { idOfActor } from '~/workflows/place/change-state';
import {
    type DayForStaff,
    readDayForStaff,
} from '~/workflows/staff-orders/confirm-day';
import {
    type Asker,
    Confirmed,
    orderLine,
    readConfirmed,
} from '~/workflows/staff-orders/confirmation';
import { readShortToCollect } from '~/workflows/staff-orders/read/to-tell';

import { fitsHours } from './fits-hours';

const OwnHours = z
    .strictObject({ closes: ClockTime, opens: ClockTime })
    .refine(({ closes, opens }) => opens < closes, { path: ['closes'] })
    .nullable();

export type OwnHours = z.infer<typeof OwnHours>;

export const DayHoursBody = z.union([
    Confirmed,
    z.strictObject({ hours: OwnHours, seen: OwnHours }),
]);

export type DayHoursBody = z.infer<typeof DayHoursBody>;

const Asked = z.strictObject({
    day: Day,
    hours: OwnHours,
    key: ActionKey,
    seen: OwnHours,
});

export interface SetDayHoursInput extends ActorInput {
    readonly day: Day;
    readonly hours: OwnHours;
    readonly seen: OwnHours;
}

function requireSeenHours(
    stored: Pick<StoredDay, 'closes' | 'opens'> | null,
    seen: OwnHours,
): void {
    requireSameState(
        [stored?.opens ?? null, stored?.closes ?? null],
        stateOf([seen?.opens ?? null, seen?.closes ?? null]),
    );
}

export function dayWithHours(
    stored: StoredDay | null,
    day: Day,
    hours: OwnHours,
    person: string | null,
): StoredDay | null {
    const opens = hours?.opens ?? null;
    const closes = hours?.closes ?? null;
    if (
        (stored?.opens ?? null) === opens &&
        (stored?.closes ?? null) === closes
    ) {
        return stored;
    }
    if (stored?.closed) {
        return { ...stored, closes, opens };
    }
    return hours === null
        ? null
        : { closed: false, ...hours, day, person, reason: null };
}

async function readOutside(
    scope: MedusaContainer,
    { day, hours, seen }: Pick<SetDayHoursInput, 'day' | 'hours' | 'seen'>,
): Promise<string[]> {
    const pickup = scope.resolve<PickupService>(PICKUP_MODULE);
    const [stored] = await pickup.listPickupDays({ day }, { take: 1 });
    requireSeenHours(stored ?? null, seen);
    if (stored?.closed) {
        return [];
    }
    const now = new Date();
    const [weekly, bookings] = await Promise.all([
        readSettings(SettingGroup.Hours, { fresh: true }),
        pickup.listPickupBookings(
            {
                day,
                order_id: { $ne: null },
                starts_at: { $gt: now },
                state: BookingState.Active,
            },
            { order: { starts_at: 'ASC' }, take: null },
        ),
    ]);
    const otherDays = hours === null ? [] : [{ closed: false, day, ...hours }];
    return bookings.flatMap((booking) =>
        booking.order_id !== null &&
        isHeld(booking, now) &&
        !fitsHours(
            chosenTimeOf({
                endsAt: booking.ends_at,
                startsAt: booking.starts_at,
            }),
            weekly,
            otherDays,
        )
            ? [booking.order_id]
            : [],
    );
}

const saveHoursStep = createStep(
    'save-day-hours',
    async (
        { actor, channel, day, hours, seen }: SetDayHoursInput,
        { container },
    ) =>
        orRefuse(
            container,
            {
                action: StaffAction.PickupHours,
                actor,
                channel,
                subject: day,
            },
            async () => {
                requireDayAhead(day);
                const outside = await readOutside(container, {
                    day,
                    hours,
                    seen,
                });
                const changed = await container
                    .resolve<PickupService>(PICKUP_MODULE)
                    .saveDay(container, day, (stored) => {
                        requireSeenHours(stored, seen);
                        return dayWithHours(
                            stored,
                            day,
                            hours,
                            idOfActor(actor),
                        );
                    });
                if (!changed.isChanged) {
                    return refuseSameDay(container, changed);
                }
                return new StepResponse(
                    { outside: outside.length },
                    { before: changed.before, day },
                );
            },
        ),
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PickupService>(PICKUP_MODULE)
                .saveDay(container, undo.day, () => undo.before);
        }
    },
);

const setDayHours = createWorkflow(
    'set-day-hours',
    (input: WorkflowData<SetDayHoursInput>) => {
        const saved = saveHoursStep(input);
        emitEventStep({
            data: transform({ input }, () => CHANGED_SETTING),
            eventName: ShopEvent.SettingsChanged,
        });
        logAction(
            transform({ input, saved }, (given) => ({
                action: StaffAction.PickupHours,
                channel: given.input.channel,
                details: {
                    closes: given.input.hours?.closes ?? null,
                    opens: given.input.hours?.opens ?? null,
                    orders: given.saved.outside,
                },
                key: given.input.key,
                person: given.input.actor,
                result: ActionResult.Done,
                subject: given.input.day,
            })),
        );
        return new WorkflowResponse(saved);
    },
);

export async function startDayHours(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: DayHoursBody,
): Promise<DayForStaff> {
    const act = { actor: actorOf(asker.person), channel: asker.channel };
    const action = StaffAction.PickupHours;
    const asked =
        'confirmation' in body
            ? await readConfirmed(scope, asker, action, body, Asked)
            : {
                  day,
                  hours: body.hours,
                  key: crypto.randomUUID(),
                  seen: body.seen,
              };
    if (asked.day !== day) {
        throwProblem(ProblemCode.NotFound, {});
    }
    if (!('confirmation' in body)) {
        const orders = await readShortToCollect(
            scope,
            await readOutside(scope, asked),
        );
        if (orders.length > 0) {
            return askConfirmation(
                scope,
                asker.person,
                action,
                asked,
                [
                    `Deze bestellingen op ${dayText(day)} vallen buiten de nieuwe tijden (${orders.length}):`,
                    ...orders.map(orderLine),
                    'Ze blijven ingepland. Klanten krijgen geen automatisch bericht. Neem zelf contact op.',
                ],
                { subject: day },
            );
        }
    }
    await setDayHours(scope).run({ input: { ...act, ...asked } });
    return readDayForStaff(scope, day);
}
