'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import { OrderPageLink } from '~/components/page/order-page-link';
import { GlidingNumber } from '~/components/page/waiting';
import { Button } from '~/components/ui/button';
import { AmountField } from '~/features/menu';

interface WindowFootProps {
    readonly amountLabel: string;
    readonly back?: ReactNode;
    readonly isSending: boolean;
    readonly most: number;
    readonly onPieces: (pieces: number) => void;
    readonly pieceCents: Cents;
    readonly pieces: number;
    readonly submitText: string;
}

interface ClosedFootProps {
    readonly reason: string | null;
    readonly totalCents: Cents | null;
}

export function WindowFoot({
    amountLabel,
    back,
    isSending,
    most,
    onPieces,
    pieceCents,
    pieces,
    submitText,
}: WindowFootProps) {
    const totalCents = pieceCents * pieces;

    return (
        <>
            {back}
            <AmountField
                amount={pieces}
                label={amountLabel}
                most={most}
                onChange={onPieces}
            />
            <Button
                aria-disabled={isSending}
                className="h-(--stepper-size) min-w-0 flex-auto leading-[1.1] whitespace-normal max-desktop:gap-[7px] max-desktop:px-[11px] max-desktop:text-[16px] max-[380px]:flex-wrap max-[380px]:gap-x-1.5 max-[380px]:gap-y-0 max-[380px]:px-2 max-[380px]:text-[15px] narrow:gap-2 narrow:px-3 narrow:text-[18px]"
                type="submit"
            >
                <span>{submitText}</span>
                <span className="font-extrabold tabular-nums">
                    <GlidingNumber>{amountText(totalCents)}</GlidingNumber>
                </span>
            </Button>
            <p aria-live="polite" className="sr-only">
                {amountText(totalCents)}
            </p>
        </>
    );
}

export function ClosedFoot({ reason, totalCents }: ClosedFootProps) {
    return (
        <div className="flex flex-auto flex-wrap items-center justify-between gap-x-space-16-20 gap-y-2">
            <p className="min-w-0 text-15-16 leading-[1.1] font-semibold">
                {reason}
                {totalCents !== null && (
                    <span className="block text-[24px] font-extrabold tracking-[-0.02em] tabular-nums desktop:text-30-36">
                        {amountText(totalCents)}
                    </span>
                )}
            </p>
            <OrderPageLink size="bar">Bekijk alle gerechten</OrderPageLink>
        </div>
    );
}
