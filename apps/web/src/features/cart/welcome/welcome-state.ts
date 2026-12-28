import { amountText } from '@minomarkt/shared/amounts';
import { dateText, percentText } from '@minomarkt/shared/format';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';

import type { Translator } from '~/lib/i18n/translator';

export const WelcomeState = {
    Applied: 'applied',
    Available: 'available',
    Used: 'used',
} as const;

export type WelcomeState = (typeof WelcomeState)[keyof typeof WelcomeState];

export type Offer = Extract<SiteSettings['welcome'], { enabled: true }>;

export function offerAmount(
    {
        amountCents,
        percentHundredths,
    }: Pick<Offer, 'amountCents' | 'percentHundredths'>,
    locale: Locale,
): string {
    return percentHundredths === null
        ? amountText(amountCents ?? 0, { locale })
        : percentText(percentHundredths, locale);
}

export function conditionsOf(
    { endsOn, minimumCents }: Pick<Offer, 'endsOn' | 'minimumCents'>,
    t: Translator<'cart.welcome'>,
    locale: Locale,
): string[] {
    return [
        t('conditions.first'),
        ...(minimumCents
            ? [
                  t('conditions.minimum', {
                      amount: amountText(minimumCents, { locale }),
                  }),
              ]
            : []),
        ...(endsOn === null
            ? []
            : [t('conditions.until', { date: dateText(endsOn, locale) })]),
        t('conditions.last'),
    ];
}

export function welcomeState({
    hasOrderedBefore,
    isApplied,
}: {
    readonly hasOrderedBefore: boolean;
    readonly isApplied: boolean;
}): WelcomeState {
    if (hasOrderedBefore) {
        return WelcomeState.Used;
    }
    return isApplied ? WelcomeState.Applied : WelcomeState.Available;
}
