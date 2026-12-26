import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { dayText } from '@minomarkt/emails/lib/dutch';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, Day } from '@minomarkt/shared/shapes/basics';
import { CloseDayInput, type PickupDay } from '@minomarkt/shared/shapes/pickup';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { openHoursOf } from '../../modules/pickup/times.ts';
import { askConfirmation } from '../../modules/staff/access/confirm.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { checkDayChange, reopenedDay } from '../orders/change-pickup-day.ts';
import { closeDay } from '../orders/close-day.ts';
import { reopenDay } from '../orders/reopen-day.ts';
import {
    type Asker,
    Confirmed,
    orderLine,
    readConfirmed,
} from './confirmation.ts';
import { readPickupDay } from './read/pickup-days.ts';
import {
    type OrderToTell,
    readBookedOn,
    readShortToCollect,
    readToTell,
} from './read/to-tell.ts';

const { reason: ClosingReason } = CloseDayInput.shape;

const Closing = z.strictObject({
    day: Day,
    key: ActionKey,
    reason: ClosingReason,
});

const Reopening = Closing.omit({ reason: true });

export const CloseDayBody = z.union([
    Confirmed,
    z.strictObject({ reason: ClosingReason }),
]);
export type CloseDayBody = z.infer<typeof CloseDayBody>;

export const ReopenDayBody = z.union([Confirmed, z.strictObject({})]);
export type ReopenDayBody = z.infer<typeof ReopenDayBody>;

export interface DayForStaff {
    readonly day: PickupDay;
    readonly toTell: readonly OrderToTell[];
}

export async function readDayForStaff(
    scope: MedusaContainer,
    day: Day,
    orderId: string | null = null,
): Promise<DayForStaff> {
    const [found, toTell] = await Promise.all([
        readPickupDay(scope, day, orderId),
        readToTell(scope, day),
    ]);
    return { day: found, toTell };
}

function requireSameDay(asked: Day, stored: Day): void {
    if (asked !== stored) {
        throwProblem(ProblemCode.NotFound, {});
    }
}

async function closingLines(
    scope: MedusaContainer,
    day: Day,
    reason: string,
): Promise<string[]> {
    const orders = await readShortToCollect(
        scope,
        await readBookedOn(scope, day),
    );
    return [
        `Afhalen sluiten op ${dayText(day)}.`,
        ...(reason === '' ? [] : [`Reden: ${reason}`]),
        orders.length === 0
            ? 'Nog geen bestellingen voor deze dag.'
            : `Al geplande bestellingen (${orders.length}):`,
        ...orders.map(orderLine),
        'Klanten kunnen deze dag niet kiezen voor nieuwe bestellingen.',
        ...(orders.length === 0
            ? []
            : [
                  'Bestaande bestellingen blijven ingepland. Klanten krijgen geen automatisch bericht. Neem zelf contact op.',
              ]),
    ];
}

async function reopeningLines(
    scope: MedusaContainer,
    day: Day,
): Promise<string[]> {
    const [stored] = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupDays({ day }, { take: 1 });
    const after = reopenedDay(stored ?? null, null);
    const open = openHoursOf(day, {
        hours: await readSettings(SettingGroup.Hours),
        otherDays: after === null ? [] : [after],
    });
    return [
        `Sluiting op ${dayText(day)} opheffen.`,
        open === null
            ? 'Let op: volgens de gewone uren is afhalen op deze dag ook dicht.'
            : `Daarna kunnen klanten weer afhalen van ${open.opens} tot ${open.closes}.`,
    ];
}

export async function startClosingDay(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: CloseDayBody,
): Promise<DayForStaff> {
    const act = { actor: actorOf(asker.person), channel: asker.channel };
    if ('confirmation' in body) {
        const closing = await readConfirmed(
            scope,
            asker,
            StaffAction.PickupClose,
            body,
            Closing,
        );
        requireSameDay(day, closing.day);
        await closeDay(scope).run({ input: { ...act, ...closing } });
        return readDayForStaff(scope, day);
    }
    const { reason } = body;
    const key = randomUUID();
    await checkDayChange(scope, { ...act, closing: { reason }, day, key });
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.PickupClose,
        { day, key, reason },
        await closingLines(scope, day, reason),
        { subject: day },
    );
}

export async function startReopeningDay(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: ReopenDayBody,
): Promise<DayForStaff> {
    const act = { actor: actorOf(asker.person), channel: asker.channel };
    if ('confirmation' in body) {
        const reopening = await readConfirmed(
            scope,
            asker,
            StaffAction.PickupReopen,
            body,
            Reopening,
        );
        requireSameDay(day, reopening.day);
        await reopenDay(scope).run({ input: { ...act, ...reopening } });
        return readDayForStaff(scope, day);
    }
    const key = randomUUID();
    await checkDayChange(scope, { ...act, closing: null, day, key });
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.PickupReopen,
        { day, key },
        await reopeningLines(scope, day),
        { subject: day },
    );
}
