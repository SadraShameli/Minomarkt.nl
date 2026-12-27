import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'Зараз зачинено',
    closedToday: 'Сьогодні зачинено',
    openToday: 'Сьогодні відчинено з {opens} до {closes}',
    openTomorrow: 'Завтра відчинено з {opens} до {closes}',
    openUntil: 'Зараз відчинено до {closes}',
    orderBefore: '{opening}. Забрати сьогодні? Замовляйте до {time}.',
    orderTomorrow:
        'Самовивіз з {opens} до {closes}. Замовляйте зараз на завтра.',
    pickup: 'Самовивіз їжі',
};
