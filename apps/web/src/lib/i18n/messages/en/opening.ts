import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'Closed now',
    closedToday: 'Closed today',
    openToday: 'Open today from {opens} to {closes}',
    openTomorrow: 'Open tomorrow from {opens} to {closes}',
    openUntil: 'Open now until {closes}',
    orderBefore: '{opening}. Picking up today? Order before {time}.',
    orderTomorrow: 'Pickup from {opens} to {closes}. Order now for tomorrow.',
    pickup: 'Food pickup',
};
