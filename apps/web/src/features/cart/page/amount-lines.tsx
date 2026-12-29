'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AmountPart } from '@minomarkt/shared/values/order';
import { AnimatePresence } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';

import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { useCart } from '~/features/cart/cart-provider';
import { AmountRow, TotalRow, vatPerRate, VatRow } from '~/features/order';
import { discountText } from '~/lib/extra-amount';

import { FoldingRow } from './folding-item';

function Amount({
    cents,
    isDiscount = false,
}: {
    readonly cents: Cents;
    readonly isDiscount?: boolean;
}) {
    const locale = useLocale();

    return (
        <WaitingPart>
            <GlidingNumber>
                {isDiscount
                    ? discountText(cents, locale)
                    : amountText(cents, { locale })}
            </GlidingNumber>
        </WaitingPart>
    );
}

function DishAmount({ cents }: { readonly cents: Cents }) {
    const { waitsForGoods } = useCart();

    return (
        <Waiting isWaiting={waitsForGoods} render={<span />}>
            <Amount cents={cents} />
        </Waiting>
    );
}

export function AmountLines({
    cart: { amounts, coupons },
}: {
    readonly cart: Pick<CartView, 'amounts' | 'coupons'>;
}) {
    const t = useTranslations('common.amounts');
    const cartWords = useTranslations('cart');
    const { waitsForTotal, waitsForVat } = useCart();
    const { depositCents, goodsCents, lines, total } = amounts;
    const isDepositInside = lines.every(
        ({ part }) => part !== AmountPart.Deposit,
    );

    return (
        <Waiting isWaiting={waitsForTotal}>
            <dl className="text-17-19 tabular-nums">
                <AmountRow label={t('subtotal')}>
                    <DishAmount cents={goodsCents - total.packageCents} />
                </AmountRow>
                {depositCents > 0 && (
                    <AmountRow
                        isSmall={isDepositInside}
                        label={t(isDepositInside ? 'depositInside' : 'deposit')}
                    >
                        <DishAmount cents={depositCents} />
                    </AmountRow>
                )}
                <AnimatePresence initial={false}>
                    {coupons.map(({ code, pieces, savingCents }) => (
                        <AmountRow
                            as={FoldingRow}
                            key={code}
                            label={
                                pieces === null
                                    ? t('coupon', { code: code.toUpperCase() })
                                    : cartWords('couponFor', {
                                          code: code.toUpperCase(),
                                          pieces,
                                      })
                            }
                        >
                            <Amount cents={savingCents} isDiscount />
                        </AmountRow>
                    ))}
                    {total.pointsCents > 0 && (
                        <AmountRow
                            as={FoldingRow}
                            key="points"
                            label={t('points')}
                        >
                            <Amount cents={total.pointsCents} isDiscount />
                        </AmountRow>
                    )}
                </AnimatePresence>
                <TotalRow>
                    <Amount cents={total.netCents} />
                </TotalRow>
                {vatPerRate(amounts).map(({ cents, rate }) => (
                    <VatRow key={rate} rate={rate}>
                        <Waiting isWaiting={waitsForVat} render={<span />}>
                            <Amount cents={cents} />
                        </Waiting>
                    </VatRow>
                ))}
            </dl>
        </Waiting>
    );
}
