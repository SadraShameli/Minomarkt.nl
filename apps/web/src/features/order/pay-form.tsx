'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useRef, useState } from 'react';

import { MessageSource, replaceMessages } from '~/components/messages';
import { PlainLink } from '~/components/page/plain-link';
import { useShopWords } from '~/components/problem-text/shop-words';
import { openAddress } from '~/lib/i18n/open-address';
import { holdPress } from '~/lib/press-guard';
import { useFreshPage } from '~/lib/use-fresh-page';

import { submitPayment } from './actions';
import type { AskedOrder } from './order-address';
import { type CardFieldsHandle, readCardToken } from './pay/card-fields';
import type { CardSettings } from './pay/mollie-script';
import { PayPart } from './pay/pay-part';
import { useWaysHere } from './pay/use-ways-here';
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
    readonly order: AskedOrder;
    readonly privacyUrl: string;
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

export function PayForm({
    card,
    order,
    privacyUrl,
    start,
    totalCents,
    ways: waysOfShop,
}: PayFormProps) {
    const t = useTranslations('order');
    const words = useShopWords();
    const [wished, setWished] = useState(start);
    const { chosen, ways } = useWaysHere(waysOfShop, wished);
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

    async function pay(way: ChosenWay): Promise<boolean> {
        const cardToken = await readCardToken(
            t,
            way,
            cardFields.current,
            showFault,
        );
        if (cardToken === undefined) {
            return false;
        }
        const result = await sendPayment(
            submitPayment,
            {
                cardToken,
                expectedOpenCents: totalCents,
                key: keyFor(way),
                order,
            },
            way,
            t,
            words,
        );
        switch (result.after) {
            case AfterPaying.GoOn: {
                openAddress(result.next);
                return true;
            }
            case AfterPaying.LookAgain: {
                window.location.reload();
                return true;
            }
            case AfterPaying.Stay: {
                if (!result.mayHavePaid) {
                    attempt.current = null;
                }
                showFault(result.text);
                return false;
            }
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
            showFault(words.faults('general'));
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
            aria-label={t('pay.title')}
            method="post"
            noValidate
            onSubmit={submit}
        >
            <PayPart
                card={card}
                cardRef={cardFields}
                chosen={chosen}
                isBlocked={chosen === null}
                isSending={isSending}
                onChoose={setWished}
                place={PayPlace.Order}
                totalCents={totalCents}
                ways={ways}
            >
                <p className="mt-space-20-24 text-16-17">
                    {t.rich('pay.privacy', {
                        link: (text) => (
                            <PlainLink
                                className="link-line-always font-bold"
                                href={privacyUrl}
                                rel="noopener"
                                target="_blank"
                            >
                                {text}
                            </PlainLink>
                        ),
                    })}
                </p>
            </PayPart>
        </form>
    );
}
