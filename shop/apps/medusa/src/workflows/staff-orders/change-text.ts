import { amountText } from '@minomarkt/emails/lib/dutch';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';

import { moneyBackText } from './refund-text.ts';

export type MoneyOfChange = Pick<
    ChangePreview,
    'differenceCents' | 'new' | 'old' | 'paidCents' | 'refunds' | 'way'
>;

export function needsNewLink(
    { new: after, paidCents, refunds, way, differenceCents }: MoneyOfChange,
    state: OrderState,
): boolean {
    return state === OrderState.WaitingForPayment
        ? after.total.netCents > paidCents
        : way === WayToPay.Online &&
              refunds.length === 0 &&
              differenceCents > 0;
}

export function changeMoneyText(
    {
        differenceCents,
        new: after,
        old: before,
        paidCents,
        refunds,
        way,
    }: MoneyOfChange,
    state: OrderState,
): string {
    const newCents = after.total.netCents;
    if (state === OrderState.WaitingForPayment) {
        return newCents > paidCents
            ? `Nieuwe betaallink voor ${amountText(newCents - paidCents)}. De oude link sluit.`
            : 'De klant hoeft niets meer te betalen.';
    }
    if (refunds.length > 0) {
        const back = moneyBackText(
            refunds.map((refund) => ({ ...refund, method: null })),
        );
        return `De klant krijgt terug: ${back}.`;
    }
    if (paidCents === 0 && way === WayToPay.Cash) {
        return `Te betalen bij het afhalen: ${amountText(newCents)} (was ${amountText(before.total.netCents)}).`;
    }
    if (differenceCents === 0) {
        return 'Het bedrag blijft gelijk.';
    }
    if (differenceCents < 0) {
        return `De bestelling wordt ${amountText(-differenceCents)} goedkoper.`;
    }
    return `De klant betaalt ${amountText(differenceCents)} bij. Dat gaat ${
        way === WayToPay.Online ? 'met een betaallink' : 'bij het afhalen'
    }.`;
}

export function lostPackageTexts({
    lostPackages,
}: Pick<ChangePreview, 'lostPackages'>): string[] {
    return lostPackages.map(
        ({ name, savingCents }) =>
            `${name} is niet meer compleet. De pakketkorting van ${amountText(savingCents)} vervalt.`,
    );
}
