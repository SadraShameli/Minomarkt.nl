import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'Şu an kapalı',
    closedToday: 'Bugün kapalı',
    openToday: 'Bugün {opens}–{closes} arası açık',
    openTomorrow: 'Yarın {opens}–{closes} arası açık',
    openUntil: 'Şu an açık, kapanış {closes}',
    orderBefore:
        '{opening}. Bugün almak ister misin? Şu saatten önce sipariş ver: {time}.',
    orderTomorrow:
        'Gel al saatleri {opens}–{closes}. Yarın için şimdi sipariş ver.',
    pickup: 'Gel al',
};
