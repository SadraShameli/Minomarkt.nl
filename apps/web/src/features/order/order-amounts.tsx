import { amountText } from '@minomarkt/shared/amounts';
import { percentText } from '@minomarkt/shared/format';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ComponentType, ReactNode } from 'react';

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

export function vatLabel(rate: number): string {
    return `waarvan ${percentText(rate)} btw`;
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
                    'min-w-[5em] shrink-0 py-1 text-right large-text:ml-auto large-text:min-w-0',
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

export function TotalRow({ children }: Pick<AmountRowProps, 'children'>) {
    return (
        <div className="mt-space-11-12 flex items-baseline justify-between gap-space-11-12 border-t-2 border-current/22 pt-space-14-16 pb-1 text-22-24 font-extrabold large-text:flex-wrap">
            <dt>Totaal</dt>
            <dd className="min-w-[3.4em] shrink-0 text-right text-30-36 leading-none tracking-[-0.02em] large-text:ml-auto large-text:min-w-0">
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
    return (
        <dl className="text-17-19 tabular-nums">
            <AmountRow label="Subtotaal">{amountText(subtotalCents)}</AmountRow>
            {deposit.cents > 0 && (
                <AmountRow
                    isSmall={deposit.isInside}
                    label={
                        deposit.isInside ? 'waarvan statiegeld' : 'Statiegeld'
                    }
                >
                    {amountText(deposit.cents)}
                </AmountRow>
            )}
            {looseSavingCents > 0 && (
                <AmountRow label="Pakketkorting">
                    -{amountText(looseSavingCents)}
                </AmountRow>
            )}
            {coupons.map(({ cents, code }) => (
                <AmountRow
                    key={code}
                    label={`Kortingscode ${code.toUpperCase()}`}
                >
                    -{amountText(cents)}
                </AmountRow>
            ))}
            {pointsCents > 0 && (
                <AmountRow label="Mino Punten">
                    -{amountText(pointsCents)}
                </AmountRow>
            )}
            <TotalRow>{amountText(totalCents)}</TotalRow>
            {vat.map(({ cents, rate }) => (
                <AmountRow isSmall key={rate} label={vatLabel(rate)}>
                    {amountText(cents)}
                </AmountRow>
            ))}
            {refundedCents > 0 && (
                <AmountRow label="Terugbetaald">
                    {amountText(refundedCents)}
                </AmountRow>
            )}
            {refundOnItsWayCents > 0 && (
                <AmountRow label="Terugbetaling onderweg">
                    {amountText(refundOnItsWayCents)}
                </AmountRow>
            )}
        </dl>
    );
}
