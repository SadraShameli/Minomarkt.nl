'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { CoolingOffAnswer } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { ReactNode, Ref } from 'react';

import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';

import type { CardFieldsHandle } from './card-fields';
import type { CardSettings } from './mollie-script';
import { OrderConditions } from './order-conditions';
import { PayChoice } from './pay-choice';
import { type Seller, SellerDetails } from './seller-details';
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
    return (
        <div className="mt-space-20-24 grid gap-3 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-5">
            <p className="flex items-baseline justify-between leading-[1.1] desktop:block">
                Totaal inclusief btw{' '}
                <strong className="text-[27px] font-extrabold tracking-[-0.02em] tabular-nums desktop:block desktop:text-[36px]">
                    {amountText(totalCents)}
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
                        Even geduld
                    </>
                ) : (
                    lastButtonText(place, totalCents, chosen)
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
    readonly coolingOff: CoolingOffAnswer;
    readonly isBlocked?: boolean;
    readonly isSending: boolean;
    readonly onChoose: (chosen: ChosenWay) => void;
    readonly pickup: ChosenTime | null;
    readonly place: PayPlace;
    readonly seller: Seller;
    readonly totalCents: number;
    readonly ways: WaysThatAreOn;
}

export function PayPart({
    card,
    cardRef,
    children,
    chosen,
    coolingOff,
    isBlocked = false,
    isSending,
    onChoose,
    pickup,
    place,
    seller,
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
            <OrderConditions
                chosen={chosen}
                contact={seller}
                coolingOff={coolingOff}
                pickup={pickup}
                totalCents={totalCents}
            />
            <SellerDetails seller={seller} />
        </>
    );
}
