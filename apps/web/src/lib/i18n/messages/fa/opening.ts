import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'اکنون بسته است',
    closedToday: 'امروز بسته است',
    openToday: 'امروز از {opens} تا {closes} باز است',
    openTomorrow: 'فردا از {opens} تا {closes} باز است',
    openUntil: 'اکنون تا {closes} باز است',
    orderBefore: '{opening}. امروز تحویل می‌گیرید؟ قبل از {time} سفارش دهید.',
    orderTomorrow:
        'تحویل از {opens} تا {closes}. همین حالا برای فردا سفارش دهید.',
    pickup: 'تحویل حضوری',
};
