import type { DayHours, OtherDay } from '@minomarkt/shared/shapes/pickup';
import { Weekday } from '@minomarkt/shared/values/order';
import type { OpeningHoursSpecification } from 'schema-dts';

const CLOSED_ALL_DAY = { closes: '00:00', opens: '00:00' } as const;

const SCHEMA_DAYS = {
    [Weekday.Monday]: 'https://schema.org/Monday',
    [Weekday.Tuesday]: 'https://schema.org/Tuesday',
    [Weekday.Wednesday]: 'https://schema.org/Wednesday',
    [Weekday.Thursday]: 'https://schema.org/Thursday',
    [Weekday.Friday]: 'https://schema.org/Friday',
    [Weekday.Saturday]: 'https://schema.org/Saturday',
    [Weekday.Sunday]: 'https://schema.org/Sunday',
} as const satisfies Record<Weekday, string>;

function hoursOf({
    closed,
    closes,
    opens,
}: Pick<DayHours, 'closed' | 'closes' | 'opens'>) {
    return closed || opens === null || closes === null
        ? null
        : { closes, opens };
}

export function weekHours(
    days: readonly DayHours[],
): OpeningHoursSpecification[] {
    return days.flatMap((day): OpeningHoursSpecification[] => {
        const hours = hoursOf(day);
        return hours === null
            ? []
            : [
                  {
                      '@type': 'OpeningHoursSpecification',
                      dayOfWeek: SCHEMA_DAYS[day.weekday],
                      ...hours,
                  },
              ];
    });
}

export function otherHours(
    days: readonly OtherDay[],
): OpeningHoursSpecification[] {
    return days.map((day) => ({
        '@type': 'OpeningHoursSpecification',
        ...(hoursOf(day) ?? CLOSED_ALL_DAY),
        validFrom: day.day,
        validThrough: day.day,
    }));
}
