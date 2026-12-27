import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { Day } from '@minomarkt/shared/shapes/basics';

export function pickupDayText(day: Day, today: Day): string {
    if (day === today) {
        return 'Vandaag';
    }
    const text = dayWithoutYearText(day);
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
