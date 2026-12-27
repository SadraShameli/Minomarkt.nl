import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'Jetzt geschlossen',
    closedToday: 'Heute geschlossen',
    openToday: 'Heute von {opens} bis {closes} geöffnet',
    openTomorrow: 'Morgen von {opens} bis {closes} geöffnet',
    openUntil: 'Jetzt geöffnet bis {closes}',
    pickup: 'Essen abholen',
};
