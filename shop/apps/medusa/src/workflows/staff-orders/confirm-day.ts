import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { dayText } from '@minomarkt/emails/lib/dutch';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, Day } from '@minomarkt/shared/shapes/basics';
import { CloseDayInput, type PickupDay } from '@minomarkt/shared/shapes/pickup';
import { Channel } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { openHoursOf } from '~/modules/pickup/times';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';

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

const MOST_IN_A_MESSAGE = 8;

export const { reason: ClosingReason } = CloseDayInput.shape;

const Closing = z.strictObject({
    day: Day,
    key: ActionKey,
    reason: ClosingReason,
});
type Closing = z.infer<typeof Closing>;

const Reopening = Closing.omit({ reason: true });
type Reopening = z.infer<typeof Reopening>;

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

export async function closingLines(
    scope: MedusaContainer,
    { channel }: Pick<Asker, 'channel'>,
    day: Day,
    reason: string,
): Promise<string[]> {
    const orders = await readShortToCollect(
        scope,
        await readBookedOn(scope, day),
    );
    const named =
        channel === Channel.Telegram
            ? orders.slice(0, MOST_IN_A_MESSAGE)
            : orders;
    const left = orders.length - named.length;
    return [
        `Afhalen sluiten op ${dayText(day)}.`,
        ...(reason === '' ? [] : [`Reden: ${reason}`]),
        orders.length === 0
            ? 'Nog geen bestellingen voor deze dag.'
            : `Al geplande bestellingen (${orders.length}):`,
        ...named.map(orderLine),
        ...(left === 0 ? [] : [`… en nog ${left}`]),
        'Klanten kunnen deze dag niet kiezen voor nieuwe bestellingen.',
        ...(orders.length === 0
            ? []
            : [
                  'Bestaande bestellingen blijven ingepland. Klanten krijgen geen automatisch bericht. Neem zelf contact op.',
              ]),
    ];
}

export async function reopeningLines(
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

function actOf({ channel, person }: Asker) {
    return { actor: actorOf(person), channel };
}

export async function askToClose(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    reason: string,
): Promise<never> {
    const key = randomUUID();
    await checkDayChange(scope, {
        ...actOf(asker),
        closing: { reason },
        day,
        key,
    });
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.PickupClose,
        { day, key, reason },
        await closingLines(scope, asker, day, reason),
        { subject: day },
    );
}

export async function askToReopen(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
): Promise<never> {
    const key = randomUUID();
    await checkDayChange(scope, {
        ...actOf(asker),
        closing: null,
        day,
        key,
    });
    return askConfirmation(
        scope,
        asker.person,
        StaffAction.PickupReopen,
        { day, key },
        await reopeningLines(scope, day),
        { subject: day },
    );
}

export async function carryOutClosing(
    scope: MedusaContainer,
    asker: Asker,
    content: unknown,
): Promise<Closing> {
    const closing = Closing.parse(content);
    await closeDay(scope).run({ input: { ...actOf(asker), ...closing } });
    return closing;
}

export async function carryOutReopening(
    scope: MedusaContainer,
    asker: Asker,
    content: unknown,
): Promise<Reopening> {
    const reopening = Reopening.parse(content);
    await reopenDay(scope).run({ input: { ...actOf(asker), ...reopening } });
    return reopening;
}

export async function startClosingDay(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: CloseDayBody,
): Promise<DayForStaff> {
    if ('confirmation' in body) {
        const closing = await readConfirmed(
            scope,
            asker,
            StaffAction.PickupClose,
            body,
            Closing,
        );
        requireSameDay(day, closing.day);
        await carryOutClosing(scope, asker, closing);
        return readDayForStaff(scope, day);
    }
    return askToClose(scope, asker, day, body.reason);
}

export async function startReopeningDay(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: ReopenDayBody,
): Promise<DayForStaff> {
    const confirmed = Confirmed.safeParse(body);
    if (confirmed.success) {
        const reopening = await readConfirmed(
            scope,
            asker,
            StaffAction.PickupReopen,
            confirmed.data,
            Reopening,
        );
        requireSameDay(day, reopening.day);
        await carryOutReopening(scope, asker, reopening);
        return readDayForStaff(scope, day);
    }
    return askToReopen(scope, asker, day);
}
