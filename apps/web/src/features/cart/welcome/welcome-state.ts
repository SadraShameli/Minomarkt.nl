import { amountText } from '@minomarkt/shared/amounts';
import { dateText, percentText } from '@minomarkt/shared/format';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

export const WelcomeState = {
    Applied: 'applied',
    Available: 'available',
    Used: 'used',
} as const;

export type WelcomeState = (typeof WelcomeState)[keyof typeof WelcomeState];

export type Offer = Extract<SiteSettings['welcome'], { enabled: true }>;

export function offerAmount({
    amountCents,
    percentHundredths,
}: Pick<Offer, 'amountCents' | 'percentHundredths'>): string {
    return percentHundredths === null
        ? amountText(amountCents ?? 0)
        : percentText(percentHundredths);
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
            : [`Geldig tot en met ${dateText(endsOn)}.`]),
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
