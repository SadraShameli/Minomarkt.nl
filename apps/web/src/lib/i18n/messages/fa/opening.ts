import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'اکنون بسته است',
    closedToday: 'امروز بسته است',
    openToday: 'امروز از {opens} تا {closes} باز است',
    openTomorrow: 'فردا از {opens} تا {closes} باز است',
    openUntil: 'اکنون تا {closes} باز است',
    pickup: 'تحویل حضوری',
};
