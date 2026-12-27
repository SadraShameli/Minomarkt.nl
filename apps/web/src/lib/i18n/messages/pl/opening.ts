import type { Translated } from '@minomarkt/shared/translated';

import type { opening as source } from '~/lib/i18n/messages/nl/opening';

export const opening: Translated<typeof source> = {
    closedNow: 'Teraz zamknięte',
    closedToday: 'Dziś zamknięte',
    openToday: 'Dziś otwarte od {opens} do {closes}',
    openTomorrow: 'Jutro otwarte od {opens} do {closes}',
    openUntil: 'Teraz otwarte do {closes}',
    orderBefore: '{opening}. Odbiór dzisiaj? Zamów przed {time}.',
    orderTomorrow: 'Odbiór od {opens} do {closes}. Zamów teraz na jutro.',
    pickup: 'Odbiór jedzenia',
};
