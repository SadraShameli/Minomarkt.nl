import { tz } from '@date-fns/tz';
import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

import { preorderDayText } from '~/lib/dutch';

const inShop = { in: tz(SHOP_TIME_ZONE), locale: nl };

export function shortDateText(moment: Moment): string {
    return format(moment, 'd MMM yyyy', inShop).replace('.', '');
}

export function pickupDayText(day: Day, today: Day): string {
    if (day === today) {
        return 'Vandaag';
    }
    const text = preorderDayText(day);
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
