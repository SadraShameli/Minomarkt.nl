import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'مغلق الآن',
    closedToday: 'مغلق اليوم',
    openToday: 'مفتوح اليوم من {opens} إلى {closes}',
    openTomorrow: 'مفتوح غدًا من {opens} إلى {closes}',
    openUntil: 'مفتوح الآن حتى {closes}',
    pickup: 'استلام الطعام',
};
