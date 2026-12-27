import { amountText } from '@minomarkt/shared/amounts';
import { percentText } from '@minomarkt/shared/format';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentType, ReactNode } from 'react';

import { discountText } from '~/lib/extra-amount';
import { cn } from '~/lib/utils';

import { orderSums } from './order-contents';

interface AmountRowProps {
    readonly as?: ComponentType<{
        readonly children: ReactNode;
        readonly className?: string;
    }>;
    readonly children: ReactNode;
    readonly isSmall?: boolean;
    readonly label: string;
}

export function AmountRow({
    as: Row,
    children,
    isSmall = false,
    label,
}: AmountRowProps) {
    const className = cn(
        'flex justify-between gap-space-16-20 large-text:flex-wrap large-text:gap-y-0',
        isSmall && 'text-16-17',
    );
    const row = (
        <>
            <dt className="py-1 text-balance">{label}</dt>
            <dd
                className={cn(
                    'min-w-[5em] shrink-0 py-1 text-end large-text:ms-auto large-text:min-w-0',
                    isSmall ? 'font-medium' : 'font-bold',
                )}
            >
                {children}
            </dd>
        </>
    );
    return Row ? (
        <Row className={className}>{row}</Row>
    ) : (
        <div className={className}>{row}</div>
    );
}

export function VatRow({
    children,
    rate,
}: Pick<AmountRowProps, 'children'> & { readonly rate: number }) {
    const locale = useLocale();
    const t = useTranslations('common.amounts');

    return (
        <AmountRow
            isSmall
            label={t('vatInside', { percent: percentText(rate, locale) })}
        >
            {children}
        </AmountRow>
    );
}

export function TotalRow({ children }: Pick<AmountRowProps, 'children'>) {
    const t = useTranslations('common.amounts');

    return (
        <div className="mt-space-11-12 flex items-baseline justify-between gap-space-11-12 border-t-2 border-current/22 pt-space-14-16 pb-1 text-22-24 font-extrabold large-text:flex-wrap">
            <dt>{t('total')}</dt>
            <dd className="min-w-[3.4em] shrink-0 text-end text-30-36 leading-none tracking-[-0.02em] large-text:ms-auto large-text:min-w-0">
                {children}
            </dd>
        </div>
    );
}

export function OrderAmounts({ view }: { readonly view: OrderView }) {
    const {
        coupons,
        deposit,
        looseSavingCents,
        pointsCents,
        refundedCents,
        refundOnItsWayCents,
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
                <AmountRow label={refunds('done')}>
                    {text(refundedCents)}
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
