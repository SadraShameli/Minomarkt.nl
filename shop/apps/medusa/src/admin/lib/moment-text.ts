import { SHOP_TIME_ZONE } from '@minomarkt/shared/dates';

const format = new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: SHOP_TIME_ZONE,
});

export function momentText(moment: string): string {
    return format.format(new Date(moment));
}
