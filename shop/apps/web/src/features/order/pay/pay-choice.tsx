'use client';

import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import Image, { type StaticImageData } from 'next/image';
import { type Ref, useRef, useState, useSyncExternalStore } from 'react';

import { FieldChoice, FieldTitle } from '~/components/ui/field';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';
import { holdPlace } from '~/lib/hold-place';

import {
    CARD_NOT_POSSIBLE,
    CardFields,
    type CardFieldsHandle,
} from './card-fields';
import applePay from './logos/applepay.svg';
import bancontact from './logos/bancontact.svg';
import creditCard from './logos/creditcard.svg';
import ideal from './logos/ideal-wero.svg';
import payPal from './logos/paypal.svg';
import type { CardSettings } from './mollie-script';
import {
    type ChosenWay,
    optionOf,
    type PayOption,
    payOptions,
    wayOf,
    type WaysThatAreOn,
} from './ways-to-pay';

declare global {
    interface Window {
        ApplePaySession?: { readonly canMakePayments: () => boolean };
    }
}

interface PayChoiceProps {
    readonly card: CardSettings | null;
    readonly cardRef: Ref<CardFieldsHandle>;
    readonly chosen: ChosenWay | null;
    readonly isDisabled: boolean;
    readonly onChoose: (chosen: ChosenWay) => void;
    readonly ways: WaysThatAreOn;
}

interface Look {
    readonly logo: StaticImageData | null;
    readonly title: string;
    readonly width: number;
}

const FOLDING_MS = 600;
const LOGO_HEIGHT = 30;

const LOOKS: Readonly<Record<PayOption, Look>> = {
    [PayMethod.Ideal]: { logo: ideal, title: 'iDEAL | Wero', width: 80 },
    [PayMethod.CreditCard]: { logo: creditCard, title: 'Kaart', width: 40 },
    [PayMethod.Bancontact]: {
        logo: bancontact,
        title: 'Bancontact',
        width: 40,
    },
    [PayMethod.ApplePay]: { logo: applePay, title: 'Apple Pay', width: 40 },
    [PayMethod.PayPal]: { logo: payPal, title: 'PayPal', width: 40 },
    [WayToPay.Cash]: { logo: null, title: 'Contant bij afhalen', width: 0 },
};

const neverChanges = () => () => undefined;

function canUseApplePay(): boolean {
    return window.ApplePaySession?.canMakePayments() ?? false;
}

export function PayChoice({
    card,
    cardRef,
    chosen,
    isDisabled,
    onChoose,
    ways,
}: PayChoiceProps) {
    const group = useRef<HTMLDivElement>(null);
    const [hasCardFailed, setHasCardFailed] = useState(false);
    const hasApplePay = useSyncExternalStore(
        neverChanges,
        canUseApplePay,
        () => false,
    );
    const isCardOff = card === null || hasCardFailed;
    const options = payOptions(ways).filter(
        (option) => option !== PayMethod.ApplePay || hasApplePay,
    );
    const option = chosen === null ? null : optionOf(chosen);

    if (options.length === 0) {
        return (
            <p className="text-18" role="status">
                Er zijn geen beschikbare betaalmethoden. Neem contact op of
                probeer het later opnieuw.
            </p>
        );
    }

    function choose(next: PayOption): void {
        const place = group.current?.querySelector(`[data-pay="${next}"]`);
        const within = group.current?.parentElement;
        if (place && within) {
            holdPlace(place, { duration: FOLDING_MS, within });
        }
        onChoose(wayOf(next));
    }

    return (
        <RadioGroup<PayOption | null>
            aria-label="Betaalmethode"
            disabled={isDisabled}
            onValueChange={(next) => {
                if (next !== null) {
                    choose(next);
                }
            }}
            ref={group}
            value={option}
        >
            {options.map((one) => {
                const { logo, title, width } = LOOKS[one];
                const isCard = one === PayMethod.CreditCard;
                return (
                    <div data-pay={one} key={one}>
                        <FieldChoice>
                            <RadioGroupItem
                                disabled={isCard && isCardOff}
                                value={one}
                            />
                            <FieldTitle>{title}</FieldTitle>
                            {logo !== null && (
                                <Image
                                    alt=""
                                    className="h-size-30 w-auto"
                                    height={LOGO_HEIGHT}
                                    src={logo}
                                    unoptimized
                                    width={width}
                                />
                            )}
                        </FieldChoice>
                        {isCard && isCardOff && (
                            <p
                                className="mt-1.5 px-space-18 text-17"
                                role="status"
                            >
                                {CARD_NOT_POSSIBLE}
                            </p>
                        )}
                        {isCard && card !== null && !hasCardFailed && (
                            <CardFields
                                isShown={option === one}
                                onUnavailable={() => setHasCardFailed(true)}
                                ref={cardRef}
                                settings={card}
                            />
                        )}
                    </div>
                );
            })}
        </RadioGroup>
    );
}
