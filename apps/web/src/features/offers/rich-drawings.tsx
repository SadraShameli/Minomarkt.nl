'use client';

import { nearPart } from '~/lib/near-part';

export const RichBurger = nearPart(
    async () =>
        (await import('~/components/drawings/account-burger')).AccountBurger,
);

export const RichPizza = nearPart(
    async () =>
        (await import('~/components/drawings/missing-pizza')).MissingPizza,
);

export const RichTurkishPizza = nearPart(
    async () =>
        (await import('~/components/drawings/missing-turkish-pizza'))
            .MissingTurkishPizza,
);
