import { amountText } from '@minomarkt/shared/amounts';
import { isolated } from '@minomarkt/shared/isolated';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { useLocale, useTranslations } from 'next-intl';

import { discountText } from '~/lib/extra-amount';

import { AmountRow, TotalRow, VatRow } from './amount-rows';
import { orderSums } from './order-contents';

export function OrderAmounts({ view }: { readonly view: OrderView }) {
    const {
        coupons,
        deposit,
        differenceBackCents,
        differenceOnItsWayCents,
        looseSavingCents,
        pointsCents,
        refundedCents,
        refundOnItsWayCents,
        removed,
        subtotalCents,
        totalCents,
        vat,
    } = orderSums(view);
    const locale = useLocale();
    const t = useTranslations('common.amounts');
    const refunds = useTranslations('order.refunds');
    const text = (cents: Cents) => amountText(cents, { locale });
    return (
        <dl className="text-17-19 tabular-nums">
            <AmountRow label={t('subtotal')}>{text(subtotalCents)}</AmountRow>
            {removed.map(({ cents, name }) => (
                <AmountRow
                    key={name}
                    label={refunds('removed', { name: isolated(name, locale) })}
                >
                    {text(cents)}
                </AmountRow>
            ))}
            {deposit.cents > 0 && (
                <AmountRow
                    isSmall={deposit.isInside}
                    label={t(deposit.isInside ? 'depositInside' : 'deposit')}
                >
                    {text(deposit.cents)}
                </AmountRow>
            )}
            {looseSavingCents > 0 && (
                <AmountRow label={t('packageDiscount')}>
                    {discountText(looseSavingCents, locale)}
                </AmountRow>
            )}
            {coupons.map(({ cents, code }) => (
                <AmountRow
                    key={code}
                    label={t('coupon', { code: code.toUpperCase() })}
                >
                    {discountText(cents, locale)}
                </AmountRow>
            ))}
            {pointsCents > 0 && (
                <AmountRow label={t('points')}>
                    {discountText(pointsCents, locale)}
                </AmountRow>
            )}
            <TotalRow>{text(totalCents)}</TotalRow>
            {vat.map(({ cents, rate }) => (
                <VatRow key={rate} rate={rate}>
                    {text(cents)}
                </VatRow>
            ))}
            {refundedCents > 0 && (
                <>
                    <AmountRow label={refunds('done')}>
                        {text(refundedCents)}
                    </AmountRow>
                    <AmountRow label={refunds('left')}>
                        {text(totalCents - refundedCents)}
                    </AmountRow>
                </>
            )}
            {differenceBackCents > 0 && (
                <AmountRow label={refunds('difference')}>
                    {text(differenceBackCents)}
                </AmountRow>
            )}
            {differenceOnItsWayCents > 0 && (
                <AmountRow label={refunds('differenceOnItsWay')}>
                    {text(differenceOnItsWayCents)}
                </AmountRow>
            )}
            {view.owedCents > 0 && (
                <AmountRow label={refunds('owed')}>
                    {text(view.owedCents)}
                </AmountRow>
            )}
            {refundOnItsWayCents > 0 && (
                <AmountRow label={refunds('onItsWay')}>
                    {text(refundOnItsWayCents)}
                </AmountRow>
            )}
        </dl>
    );
}
