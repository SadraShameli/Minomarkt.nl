'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type SubmitEvent, useRef, useState } from 'react';

import { MessageSource, replaceMessages } from '~/components/messages';
import { PlainLink } from '~/components/page/plain-link';
import { useShopWords } from '~/components/problem-text/shop-words';
import { holdPress } from '~/lib/press-guard';
import { KeyOwner } from '~/lib/query/query-keys';

import { submitPayment } from './actions';
import type { AskedOrder } from './order-address';
import { type CardFieldsHandle, readCardToken } from './pay/card-fields';
import type { CardSettings } from './pay/mollie-script';
import { useOpenPayment } from './pay/open-payment';
import { PayPart } from './pay/pay-part';
import { PaymentRecovery } from './pay/payment-recovery';
import { useWaysHere } from './pay/use-ways-here';
import {
    type ChosenWay,
    optionOf,
    type PayOption,
    PayPlace,
    type WaysThatAreOn,
} from './pay/ways-to-pay';
import { AfterPaying, type PaymentResult, sendPayment } from './send-payment';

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
    const client = useQueryClient();
    const mutationKey = [KeyOwner.Order, order.number, 'pay'];
    const [wished, setWished] = useState(start);
    const { chosen, ways } = useWaysHere(waysOfShop, wished);
    const cardFields = useRef<CardFieldsHandle>(null);
    const attempt = useRef<Attempt | null>(null);
    const { openPayment, recovery } = useOpenPayment();

    function keyFor(way: ChosenWay): string {
        const option = optionOf(way);
        if (attempt.current?.option !== option) {
            attempt.current = { key: crypto.randomUUID(), option };
        }
        return attempt.current.key;
    }

    async function pay(way: ChosenWay): Promise<PaymentResult | null> {
        const cardToken = await readCardToken(
            t,
            way,
            cardFields.current,
            showFault,
        );
        return cardToken === undefined
            ? null
            : sendPayment(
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
    }

    const { data, isPending, mutate } = useMutation({
        mutationFn: async (way: ChosenWay) => {
            const release = holdPress();
            try {
                return await pay(way);
            } finally {
                release();
            }
        },
        mutationKey,
        networkMode: 'always',
        onError: (error) => {
            reportError(error);
            showFault(words.faults('general'));
        },
        onMutate: () => showFault(null),
        onSuccess: async (result) => {
            switch (result?.after) {
                case AfterPaying.GoOn: {
                    await openPayment(result.next, order);
                    break;
                }
                case AfterPaying.LookAgain: {
                    window.location.reload();
                    break;
                }
                case AfterPaying.Stay: {
                    if (!result.mayHavePaid) {
                        attempt.current = null;
                    }
                    showFault(result.text);
                    break;
                }
                case undefined:
            }
        },
    });
    const isLeaving = data ? data.after !== AfterPaying.Stay : false;
    const isSending = isPending || isLeaving;

    function submit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (
            chosen !== null &&
            !isLeaving &&
            client.isMutating({ mutationKey }) === 0
        ) {
            mutate(chosen);
        }
    }

    return (
        <>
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
            <PaymentRecovery order={recovery} />
        </>
    );
}
