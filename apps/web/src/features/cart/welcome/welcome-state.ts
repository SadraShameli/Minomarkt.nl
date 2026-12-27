import { amountText } from '@minomarkt/shared/amounts';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { dayInYearText } from '~/lib/dutch';

export const WelcomeState = {
    Applied: 'applied',
    Available: 'available',
    Used: 'used',
} as const;

export type WelcomeState = (typeof WelcomeState)[keyof typeof WelcomeState];

export type Offer = Extract<SiteSettings['welcome'], { enabled: true }>;

const HUNDREDTHS = 100;

const percentages = new Intl.NumberFormat('nl-NL');

export function offerAmount({
    amountCents,
    percentHundredths,
}: Pick<Offer, 'amountCents' | 'percentHundredths'>): string {
    return percentHundredths === null
        ? amountText(amountCents ?? 0)
        : `${percentages.format(percentHundredths / HUNDREDTHS)}%`;
}

export function conditionsOf({
    endsOn,
    minimumCents,
}: Pick<Offer, 'endsOn' | 'minimumCents'>): string[] {
    return [
        'Geldt voor je eerste online bestelling bij Mino.',
        ...(minimumCents
            ? [`Vanaf ${amountText(minimumCents)} aan producten.`]
            : []),
        ...(endsOn === null
            ? []
            : [`Geldig tot en met ${dayInYearText(endsOn)}.`]),
        'Alleen bij online bestellen en afhalen, niet in combinatie met andere kortingscodes.',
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
