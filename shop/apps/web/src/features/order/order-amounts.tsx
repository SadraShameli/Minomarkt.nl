import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ReactNode } from 'react';

import { amountText } from '~/lib/dutch';
import { cn } from '~/lib/utils';

import { orderSums } from './order-contents';

const HUNDREDTHS = 100;

const percentages = new Intl.NumberFormat('nl-NL');

interface RowProps {
    readonly children: ReactNode;
    readonly isSmall?: boolean;
    readonly label: string;
}

function Row({ children, isSmall = false, label }: RowProps) {
    return (
        <div
            className={cn(
                'flex justify-between gap-space-20 py-1 large-text:flex-wrap large-text:gap-y-0',
                isSmall && 'text-17',
            )}
        >
            <dt className="text-balance">{label}</dt>
            <dd
                className={cn(
                    'min-w-[5em] shrink-0 text-right large-text:ml-auto large-text:min-w-0',
                    isSmall ? 'font-medium' : 'font-bold',
                )}
            >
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
        <dl className="text-19 tabular-nums">
            <Row label="Subtotaal">{amountText(subtotalCents)}</Row>
            {deposit.cents > 0 && (
                <Row
                    isSmall={deposit.isInside}
                    label={
                        deposit.isInside ? 'waarvan statiegeld' : 'Statiegeld'
                    }
                >
                    {amountText(deposit.cents)}
                </Row>
            )}
            {looseSavingCents > 0 && (
                <Row label="Pakketkorting">
                    -{amountText(looseSavingCents)}
                </Row>
            )}
            {coupons.map(({ cents, code }) => (
                <Row key={code} label={`Kortingscode ${code.toUpperCase()}`}>
                    -{amountText(cents)}
                </Row>
            ))}
            {pointsCents > 0 && (
                <Row label="Mino Punten">-{amountText(pointsCents)}</Row>
            )}
            <div className="mt-space-12 flex items-baseline justify-between gap-space-12 border-t-2 border-current/22 pt-space-16 text-24 font-extrabold large-text:flex-wrap">
                <dt>Totaal</dt>
                <dd className="min-w-[3.4em] shrink-0 text-right text-36 leading-none tracking-[-0.02em] large-text:ml-auto large-text:min-w-0">
                    {amountText(totalCents)}
                </dd>
            </div>
            {vat.map(({ cents, rate }) => (
                <Row
                    isSmall
                    key={rate}
                    label={`waarvan ${percentages.format(rate / HUNDREDTHS)}% btw`}
                >
                    {amountText(cents)}
                </Row>
            ))}
            {refundedCents > 0 && (
                <Row label="Terugbetaald">{amountText(refundedCents)}</Row>
            )}
            {refundOnItsWayCents > 0 && (
                <Row label="Terugbetaling onderweg">
                    {amountText(refundOnItsWayCents)}
                </Row>
            )}
        </dl>
    );
}
