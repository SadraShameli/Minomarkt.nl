import type { MedusaContainer } from '@medusajs/framework/types';
import { dayText } from '@minomarkt/shared/format';
import { ActionKey, Day } from '@minomarkt/shared/shapes/basics';
import { CloseDayInput, type PickupDay } from '@minomarkt/shared/shapes/pickup';
import { Channel } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { openHoursOf } from '~/modules/pickup/times';
import { askConfirmation } from '~/modules/staff/access/confirm';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import {
    changePickupDay,
    checkDayChange,
    reopenedDay,
} from '~/workflows/orders/change-pickup-day';

import { type Asker, askThenDo, Confirmed, orderLine } from './confirmation';
import { readPickupDay } from './read/pickup-days';
import {
    type OrderToTell,
    readBookedOn,
    readShortToCollect,
    readToTell,
} from './read/to-tell';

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
    const [[stored], hours] = await Promise.all([
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupDays({ day }, { take: 1 }),
        readSettings(SettingGroup.Hours),
    ]);
    const after = reopenedDay(stored ?? null, null);
    const open = openHoursOf(day, {
        hours,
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
    const key = crypto.randomUUID();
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
    const key = crypto.randomUUID();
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
    const { reason, ...asked } = closing;
    await changePickupDay(scope).run({
        input: { ...actOf(asker), ...asked, closing: { reason } },
    });
    return closing;
}

export async function carryOutReopening(
    scope: MedusaContainer,
    asker: Asker,
    content: unknown,
): Promise<Reopening> {
    const reopening = Reopening.parse(content);
    await changePickupDay(scope).run({
        input: { ...actOf(asker), ...reopening, closing: null },
    });
    return reopening;
}

export async function startClosingDay(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: CloseDayBody,
): Promise<DayForStaff> {
    await askThenDo(scope, asker, body, {
        action: StaffAction.PickupClose,
        ask: ({ reason }) => askToClose(scope, asker, day, reason),
        carryOut: (stored) => carryOutClosing(scope, asker, stored),
        isSame: (stored) => stored.day === day,
        stored: Closing,
    });
    return readDayForStaff(scope, day);
}

export async function startReopeningDay(
    scope: MedusaContainer,
    asker: Asker,
    day: Day,
    body: ReopenDayBody,
): Promise<DayForStaff> {
    await askThenDo(scope, asker, body, {
        action: StaffAction.PickupReopen,
        ask: () => askToReopen(scope, asker, day),
        carryOut: (stored) => carryOutReopening(scope, asker, stored),
        isSame: (stored) => stored.day === day,
        stored: Reopening,
    });
    return readDayForStaff(scope, day);
}
