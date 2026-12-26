'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AmountPart } from '@minomarkt/shared/values/order';

import { GlidingNumber, Waiting, WaitingPart } from '~/components/page/waiting';
import {
    AmountRow,
    TotalRow,
    vatLabel,
    vatPerRate,
} from '~/features/order';

import { useCart } from '../cart-provider';

function couponLabel({
    code,
    pieces,
}: CartView['coupons'][number]): string {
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
    const { changesDishes } = useCart();

    return (
        <Waiting isWaiting={changesDishes} render={<span />}>
            <Amount cents={cents} />
        </Waiting>
    );
}

export function AmountLines({
    cart: { amounts, coupons },
}: {
    readonly cart: Pick<CartView, 'amounts' | 'coupons'>;
}) {
    const { isWaiting } = useCart();
    const { depositCents, goodsCents, lines, total } = amounts;
    const isDepositInside = !lines.some(
        ({ part }) => part === AmountPart.Deposit,
    );

    return (
        <Waiting isWaiting={isWaiting}>
            <dl className="text-19 tabular-nums">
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
                {coupons.map((coupon) => (
                    <AmountRow key={coupon.code} label={couponLabel(coupon)}>
                        <Amount cents={coupon.savingCents} isDiscount />
                    </AmountRow>
                ))}
                {total.pointsCents > 0 && (
                    <AmountRow label="Mino Punten">
                        <Amount cents={total.pointsCents} isDiscount />
                    </AmountRow>
                )}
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
