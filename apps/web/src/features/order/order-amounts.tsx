import { amountText } from '@minomarkt/shared/amounts';
import { isolated } from '@minomarkt/shared/isolated';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import { useLocale, useTranslations } from 'next-intl';

import { discountText } from '~/lib/extra-amount';

import { AmountRow, TotalRow, VatRow } from './amount-rows';
import type { OrderSums } from './order-contents';

export function OrderAmounts({ sums }: { readonly sums: OrderSums }) {
    const {
        coupons,
        deposit,
        differenceBackCents,
        differenceOnItsWayCents,
        looseSavingCents,
        owedCents,
        pointsCents,
        refundedCents,
        refundOnItsWayCents,
        removed,
        subtotalCents,
        totalCents,
        vat,
    } = sums;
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
            {owedCents > 0 && (
                <AmountRow label={refunds('owed')}>
                    {text(owedCents)}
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
