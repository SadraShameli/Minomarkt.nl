import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { offerAmount } from '~/features/cart/welcome/welcome-state';
import { presentMoment } from '~/lib/present-moment';
import { readPageLinks } from '~/server/content/page-links';
import { readMenu, readSettings } from '~/server/shop';

import { comingOffers, runningOffers, shownOffers } from './shown-offer';

export async function readOffers() {
    const [locale, links, menu, settings] = await Promise.all([
        getLocale(),
        readPageLinks(),
        readMenu(),
        readSettings(),
    ]);
    const offers = isProblem(menu)
        ? []
        : shownOffers(menu, new Date(presentMoment()));
    const welcome =
        !isProblem(settings) && settings.welcome.enabled
            ? {
                  amount: offerAmount(settings.welcome, locale),
                  offer: settings.welcome,
              }
            : null;
    return {
        coming: comingOffers(offers),
        orderUrl: links.order?.address ?? USUAL_ADDRESSES.order,
        running: runningOffers(offers),
        welcome,
    };
}

export type Offers = Awaited<ReturnType<typeof readOffers>>;
