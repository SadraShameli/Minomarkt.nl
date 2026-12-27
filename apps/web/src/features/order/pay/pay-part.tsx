'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode, Ref } from 'react';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';

import type { CardFieldsHandle } from './card-fields';
import type { CardSettings } from './mollie-script';
import { PayChoice } from './pay-choice';
import {
    type ChosenWay,
    lastButtonText,
    payOptions,
    type PayPlace,
    type WaysThatAreOn,
} from './ways-to-pay';

function LastButton({
    chosen,
    isDisabled,
    isSending,
    place,
    totalCents,
}: {
    readonly chosen: ChosenWay | null;
    readonly isDisabled: boolean;
    readonly isSending: boolean;
    readonly place: PayPlace;
    readonly totalCents: number;
}) {
    const locale = useLocale();
    const t = useTranslations('order');
    const common = useTranslations('common');

    return (
        <div className="mt-space-26-32 grid gap-space-16-20 border-t-2 border-primary-100 pt-space-26-32 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-5">
            <p className="flex items-baseline justify-between leading-[1.1] desktop:block">
                {t('pay.total')}{' '}
                <strong className="text-[27px] font-extrabold tracking-[-0.02em] tabular-nums desktop:mt-2.5 desktop:block desktop:text-[36px]">
                    {amountText(totalCents, { locale })}
                </strong>
            </p>
            <Button
                aria-disabled={isSending || undefined}
                disabled={isDisabled}
                onClick={(event) => {
                    if (isSending) {
                        event.preventDefault();
                    }
                }}
                type="submit"
            >
                {isSending ? (
                    <>
                        <Spinner className="size-size-22-24 border-3" />
                        {common('wait')}
                    </>
                ) : (
                    lastButtonText(t, place, totalCents, chosen)
                )}
            </Button>
        </div>
    );
}

interface PayPartProps {
    readonly card: CardSettings | null;
    readonly cardRef: Ref<CardFieldsHandle>;
    readonly children?: ReactNode;
    readonly chosen: ChosenWay | null;
    readonly isBlocked?: boolean;
    readonly isSending: boolean;
    readonly onChoose: (chosen: ChosenWay) => void;
    readonly place: PayPlace;
    readonly totalCents: number;
    readonly ways: WaysThatAreOn;
}

export function PayPart({
    card,
    cardRef,
    children,
    chosen,
    isBlocked = false,
    isSending,
    onChoose,
    place,
    totalCents,
    ways,
}: PayPartProps) {
    const mustPay = totalCents > 0;
    const cannotPay = mustPay && payOptions(ways).length === 0;
    return (
        <>
            {mustPay && (
                <PayChoice
                    card={card}
                    cardRef={cardRef}
                    chosen={chosen}
                    isDisabled={isSending}
                    onChoose={onChoose}
                    ways={ways}
                />
            )}
            {children}
            <LastButton
                chosen={chosen}
                isDisabled={isBlocked || cannotPay}
                isSending={isSending}
                place={place}
                totalCents={totalCents}
            />
        </>
    );
}
