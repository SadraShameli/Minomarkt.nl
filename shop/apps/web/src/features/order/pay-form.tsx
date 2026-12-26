'use client';

import type { CoolingOffAnswer } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { PayMethod } from '@minomarkt/shared/values/order';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { MessageSource, replaceMessages } from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { holdPress } from '~/lib/press-guard';

import { submitPayment } from './actions';
import type { AskedOrder } from './order-address';
import type { CardFieldsHandle } from './pay/card-fields';
import type { CardSettings } from './pay/mollie-script';
import { PayPart } from './pay/pay-part';
import type { Seller } from './pay/seller-details';
import {
    type ChosenWay,
    optionOf,
    type PayOption,
    PayPlace,
    type WaysThatAreOn,
} from './pay/ways-to-pay';
import { AfterPaying, sendPayment } from './send-payment';

interface PayFormProps {
    readonly card: CardSettings | null;
    readonly coolingOff: CoolingOffAnswer;
    readonly order: AskedOrder;
    readonly pickup: ChosenTime | null;
    readonly privacyUrl: string;
    readonly seller: Seller;
    readonly start: ChosenWay | null;
    readonly totalCents: number;
    readonly ways: WaysThatAreOn;
}

interface Attempt {
    readonly key: string;
    readonly option: PayOption;
}

function showFault(text: string | null): void {
    replaceMessages(
        MessageSource.Checkout,
        text === null ? [] : [{ kind: 'error', text }],
    );
}

function useFreshPage(): void {
    useEffect(() => {
        const readAgain = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                window.location.reload();
            }
        };
        window.addEventListener('pageshow', readAgain);
        return () => {
            window.removeEventListener('pageshow', readAgain);
        };
    }, []);
}

export function PayForm({
    card,
    coolingOff,
    order,
    pickup,
    privacyUrl,
    seller,
    start,
    totalCents,
    ways,
}: PayFormProps) {
    const [chosen, setChosen] = useState(start);
    const [isSending, setIsSending] = useState(false);
    const cardFields = useRef<CardFieldsHandle>(null);
    const attempt = useRef<Attempt | null>(null);
    useFreshPage();

    function keyFor(way: ChosenWay): string {
        const option = optionOf(way);
        if (attempt.current?.option !== option) {
            attempt.current = { key: crypto.randomUUID(), option };
        }
        return attempt.current.key;
    }

    async function readCardToken(
        way: ChosenWay,
    ): Promise<string | null | undefined> {
        if (way.method !== PayMethod.CreditCard) {
            return null;
        }
        const answer = await cardFields.current?.askToken();
        if (answer?.token) {
            return answer.token;
        }
        showFault(answer?.fault ?? GENERAL_FAULT);
        return undefined;
    }

    async function pay(way: ChosenWay): Promise<boolean> {
        const cardToken = await readCardToken(way);
        if (cardToken === undefined) {
            return false;
        }
        const result = await sendPayment(
            submitPayment,
            { cardToken, key: keyFor(way), order },
            way,
        );
        switch (result.after) {
            case AfterPaying.GoOn:
                window.location.assign(result.next);
                return true;
            case AfterPaying.LookAgain:
                window.location.reload();
                return true;
            case AfterPaying.Stay:
                if (!result.mayHavePaid) {
                    attempt.current = null;
                }
                showFault(result.text);
                return false;
        }
    }

    async function send(way: ChosenWay): Promise<void> {
        const release = holdPress();
        setIsSending(true);
        showFault(null);
        let isLeaving = false;
        try {
            isLeaving = await pay(way);
        } catch (error) {
            reportError(error);
            showFault(GENERAL_FAULT);
        } finally {
            release();
            if (!isLeaving) {
                setIsSending(false);
            }
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!isSending && chosen !== null) {
            void send(chosen);
        }
    }

    return (
        <form
            aria-busy={isSending}
            aria-label="Betaling afronden"
            method="post"
            noValidate
            onSubmit={submit}
        >
            <PayPart
                card={card}
                cardRef={cardFields}
                chosen={chosen}
                coolingOff={coolingOff}
                isBlocked={chosen === null}
                isSending={isSending}
                onChoose={setChosen}
                pickup={pickup}
                place={PayPlace.Order}
                seller={seller}
                totalCents={totalCents}
                ways={ways}
            >
                <p className="mt-space-24 text-17">
                    Door verder te gaan ga je akkoord met ons{' '}
                    <a
                        className="font-bold link-line-always"
                        href={privacyUrl}
                        rel="noopener"
                        target="_blank"
                    >
                        privacybeleid
                    </a>
                    .
                </p>
            </PayPart>
        </form>
    );
}
