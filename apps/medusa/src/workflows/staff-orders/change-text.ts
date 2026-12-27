import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type {
    ChangePreview,
    RefundPreview,
} from '@minomarkt/shared/shapes/refund';
import {
    OrderState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';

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
        return newCents < before.total.netCents
            ? 'De klant krijgt hiervoor geen geld terug: de bank heeft het al teruggehaald.'
            : 'Het bedrag blijft gelijk.';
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

export type MoneyBack = Pick<
    RefundPreview['payments'][number],
    'amountCents' | 'method' | 'way'
>;

function wayOf({ method, way }: MoneyBack): string {
    if (way === RefundWay.ByHand) {
        return 'zelf teruggeven';
    }
    return method === null ? 'via Mollie' : `via ${PAY_METHOD_NAMES[method]}`;
}

export function moneyBackText(payments: readonly MoneyBack[]): string {
    const perWay = new Map<string, Cents>();
    for (const payment of payments) {
        const way = wayOf(payment);
        perWay.set(way, (perWay.get(way) ?? 0) + payment.amountCents);
    }
    return [...perWay]
        .map(([way, cents]) => `${amountText(cents)} ${way}`)
        .join(', ');
}
