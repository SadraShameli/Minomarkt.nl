'use client';

import type { CoolingOffAnswer } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { ReactNode, Ref } from 'react';

import type { CardFieldsHandle } from './card-fields';
import { LastButton } from './last-button';
import type { CardSettings } from './mollie-script';
import { OrderConditions } from './order-conditions';
import { PayChoice } from './pay-choice';
import { type Seller, SellerDetails } from './seller-details';
import {
    type ChosenWay,
    payOptions,
    type PayPlace,
    type WaysThatAreOn,
} from './ways-to-pay';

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
