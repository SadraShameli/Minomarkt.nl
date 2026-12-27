import { keptTogether } from '@minomarkt/shared/amounts';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Locale } from '@minomarkt/shared/values/locale';

import type { Step } from '~/components/page/step-list';
import { pickupWindowText } from '~/features/pickup-status';
import type { Translator } from '~/lib/i18n/translator';

export type PickupSettings = Pick<SiteSettings, 'company' | 'pickup'>;

export interface PickupWords {
    readonly common: Translator<'common'>;
    readonly locale: Locale;
    readonly t: Translator<'dish'>;
}

type StepTexts = Omit<Step, 'drawing'>;

export function pickupTexts(
    { company, pickup }: PickupSettings,
    { common, locale, t }: PickupWords,
): Readonly<Record<'collect' | 'moment', StepTexts>> {
    const { city, locality, postcode, street } = company.address;
    const place = [locality, street, [postcode, city].filter(Boolean).join(' ')]
        .filter(Boolean)
        .join(', ');

    return {
        collect: {
            text: t('pickup.collect.text', {
                place: keptTogether(place || SHOP_NAME, locale),
            }),
            title: t('pickup.collect.title'),
        },
        moment: {
            text: pickupWindowText(pickup, common),
            title: t('pickup.moment'),
        },
    };
}
