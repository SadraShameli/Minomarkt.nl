'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AmountPart } from '@minomarkt/shared/values/order';
import { AnimatePresence } from 'motion/react';

import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import { useCart } from '~/features/cart/cart-provider';
import { AmountRow, TotalRow, vatLabel, vatPerRate } from '~/features/order';

import { FoldingRow } from './folding-item';

function couponLabel({ code, pieces }: CartView['coupons'][number]): string {
    const label = `Kortingscode ${code.toUpperCase()}`;
    return pieces === null
        ? label
        : `${label} voor ${pieces} ${pieces === 1 ? 'product' : 'producten'}`;
}

function Amount({
    cents,
    isDiscount = false,
}: {
    readonly cents: Cents;
    readonly isDiscount?: boolean;
}) {
    return (
        <WaitingPart>
            <GlidingNumber>
                {`${isDiscount ? '-' : ''}${amountText(cents)}`}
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
    const { waitsForTotal } = useCart();
    const { depositCents, goodsCents, lines, total } = amounts;
    const isDepositInside = !lines.some(
        ({ part }) => part === AmountPart.Deposit,
    );

    return (
        <Waiting isWaiting={waitsForTotal}>
            <dl className="text-17-19 tabular-nums">
                <AmountRow label="Subtotaal">
                    <DishAmount cents={goodsCents - total.packageCents} />
                </AmountRow>
                {depositCents > 0 && (
                    <AmountRow
                        isSmall={isDepositInside}
                        label={
                            isDepositInside
                                ? 'waarvan statiegeld'
                                : 'Statiegeld'
                        }
                    >
                        <DishAmount cents={depositCents} />
                    </AmountRow>
                )}
                <AnimatePresence initial={false}>
                    {coupons.map((coupon) => (
                        <AmountRow
                            as={FoldingRow}
                            key={coupon.code}
                            label={couponLabel(coupon)}
                        >
                            <Amount cents={coupon.savingCents} isDiscount />
                        </AmountRow>
                    ))}
                    {total.pointsCents > 0 && (
                        <AmountRow
                            as={FoldingRow}
                            key="points"
                            label="Mino Punten"
                        >
                            <Amount cents={total.pointsCents} isDiscount />
                        </AmountRow>
                    )}
                </AnimatePresence>
                <TotalRow>
                    <Amount cents={total.netCents} />
                </TotalRow>
                {vatPerRate(amounts).map(({ cents, rate }) => (
                    <AmountRow isSmall key={rate} label={vatLabel(rate)}>
                        <Amount cents={cents} />
                    </AmountRow>
                ))}
            </dl>
        </Waiting>
    );
}
