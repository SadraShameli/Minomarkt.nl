import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import type { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { PickupSettings } from '@minomarkt/shared/settings/pickup';
import type { ClockTime, Day, Id } from '@minomarkt/shared/shapes/basics';
import type { PickupDay, PickupTime } from '@minomarkt/shared/shapes/pickup';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupDay as StoredPickupDay } from '../../../modules/pickup/models/pickup-day.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import {
    daysToOffer,
    type OfferedDay,
    type OfferedTime,
    openHoursOf,
    type PickupRules,
} from '../../../modules/pickup/times.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import { readPeople } from '../../settings/read/owner-settings.ts';

export type DayRow = InferTypeOf<typeof StoredPickupDay>;

export interface PlannedDay {
    readonly closed: boolean;
    readonly closes: ClockTime | null;
    readonly day: Day;
    readonly opens: ClockTime | null;
    readonly person: NamedPerson | null;
    readonly reason: string;
}

export interface PickupDaysForStaff {
    readonly days: readonly PickupDay[];
    readonly planned: readonly PlannedDay[];
    readonly settings: PickupSettings;
}

export interface DayFacts {
    readonly hours: HoursSettings;
    readonly offered: readonly OfferedDay[];
    readonly people: ReadonlyMap<string, NamedPerson>;
    readonly stored: readonly DayRow[];
}

function pickupOf(scope: MedusaContainer): PickupService {
    return scope.resolve<PickupService>(PICKUP_MODULE);
}

async function readRules(): Promise<PickupRules> {
    const [pickup, hours] = await Promise.all([
        readSettings(SettingGroup.Pickup),
        readSettings(SettingGroup.Hours),
    ]);
    return { hours, pickup };
}

function timeForStaff({
    end,
    endsAt,
    maximum,
    start,
    startsAt,
    state,
    taken,
}: OfferedTime): PickupTime {
    return {
        end,
        endsAt: endsAt.toISOString(),
        places: { maximum, taken },
        start,
        startsAt: startsAt.toISOString(),
        state,
    };
}

function personOf(
    { person }: Pick<DayRow, 'person'>,
    people: DayFacts['people'],
): NamedPerson | null {
    return person === null ? null : (people.get(person) ?? null);
}

export function dayForStaff(
    day: Day,
    { hours, offered, people, stored }: DayFacts,
): PickupDay {
    const open = openHoursOf(day, { hours, otherDays: stored });
    const own = stored.find((row) => row.day === day);
    return {
        closed: open === null,
        closes: open?.closes ?? null,
        closing: own?.closed
            ? { person: personOf(own, people), reason: own.reason ?? '' }
            : null,
        day,
        opens: open?.opens ?? null,
        times:
            offered
                .find((one) => one.day === day)
                ?.times.map(timeForStaff) ?? [],
    };
}

async function readDaysFor(
    scope: MedusaContainer,
    days: readonly Day[],
    onlyDay: Day | null,
    orderId: Id | null,
): Promise<PickupDay[]> {
    const rules = await readRules();
    const [offered, stored] = await Promise.all([
        pickupOf(scope).readDays({
            ...rules,
            leaveOut: orderId === null ? null : { orderId },
            onlyDay,
        }),
        pickupOf(scope).listPickupDays({ day: [...days] }),
    ]);
    const people = await readPeople(
        scope,
        stored.map(({ person }) => person),
    );
    const facts = { hours: rules.hours, offered, people, stored };
    return days.map((day) => dayForStaff(day, facts));
}

export async function readPickupDay(
    scope: MedusaContainer,
    day: Day,
    orderId: Id | null = null,
): Promise<PickupDay> {
    const [found] = await readDaysFor(scope, [day], day, orderId);
    if (!found) {
        throw new Error(`Pickup day ${day} could not be read.`);
    }
    return found;
}

export async function readFreeTimes(
    scope: MedusaContainer,
    day: Day,
    orderId: Id | null = null,
): Promise<PickupTime[]> {
    const { times } = await readPickupDay(scope, day, orderId);
    return times.filter(({ state }) => state === PickupTimeState.Free);
}

export async function readClosings(
    scope: MedusaContainer,
): Promise<PlannedDay[]> {
    const stored = await pickupOf(scope).listPickupDays(
        { day: { $gte: dayOf(new Date()) } },
        { order: { day: 'ASC' } },
    );
    const people = await readPeople(
        scope,
        stored.map(({ person }) => person),
    );
    return stored.map((row) => ({
        closed: row.closed,
        closes: row.closes,
        day: row.day,
        opens: row.opens,
        person: personOf(row, people),
        reason: row.reason ?? '',
    }));
}

export async function readPickupDays(
    scope: MedusaContainer,
): Promise<PickupDaysForStaff> {
    const settings = await readSettings(SettingGroup.Pickup);
    const [days, planned] = await Promise.all([
        readDaysFor(
            scope,
            daysToOffer(new Date(), settings.daysAhead, null),
            null,
            null,
        ),
        readClosings(scope),
    ]);
    return { days, planned, settings };
}
