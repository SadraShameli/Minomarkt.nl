import { amountText } from '@minomarkt/emails/lib/dutch';
import { PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { RefundPreview } from '@minomarkt/shared/shapes/refund';
import { RefundWay } from '@minomarkt/shared/values/order';

export type MoneyBack = Pick<
    RefundPreview['payments'][number],
    'amountCents' | 'method' | 'way'
>;

function wayOf({ method, way }: MoneyBack): string {
    if (way === RefundWay.ByHand) {
        return 'zelf teruggeven';
    }
    return method === null
        ? 'via Mollie'
        : `via ${PAY_METHOD_NAMES[method]}`;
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
