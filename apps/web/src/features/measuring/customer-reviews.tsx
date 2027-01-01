'use client';

import type { Day } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ConsentKind } from '@minomarkt/shared/values/people';
import { useLocale } from 'next-intl';
import Script from 'next/script';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { isAllowed } from '~/features/consent/choice';
import { useConsent } from '~/features/consent/consent';

import { hasPrivateParameter } from './private-address';

const GOOGLE_SCRIPT = 'https://apis.google.com/js/platform.js';
const QUESTION = 'surveyoptin';
const COUNTRY = 'NL';

type ReviewQuestion = {
    readonly merchant_id: string;
    readonly order_id: string;
    readonly email: string;
    readonly delivery_country: string;
    readonly estimated_delivery_date: string;
};

declare global {
    interface Window {
        ___gcfg?: { readonly lang: Locale };
        gapi?: {
            load: (part: string, ready: () => void) => void;
            surveyoptin?: { render: (question: ReviewQuestion) => void };
        };
    }
}

type Props = {
    readonly mayLeave: boolean;
    readonly merchantId: string;
    readonly order: {
        readonly number: string;
        readonly email: string;
        readonly pickupDay: Day;
        readonly hasFailed: boolean;
    };
    readonly cleanAddress: () => void;
    readonly claimQuestion: () => Promise<boolean>;
};

function reportMissingScript(): void {
    reportError(new Error('The script of Google customer reviews is missing'));
}

export function CustomerReviews({
    claimQuestion,
    cleanAddress,
    mayLeave,
    merchantId,
    order,
}: Props) {
    const locale = useLocale();
    const consent = useConsent();
    const isClaimed = useRef(false);
    const [isAsking, setIsAsking] = useState(false);
    const mayAsk =
        mayLeave &&
        isAllowed(ConsentKind.Marketing, consent) &&
        merchantId !== '' &&
        order.email !== '' &&
        !order.hasFailed;

    const claim = useEffectEvent(async (): Promise<boolean> => {
        cleanAddress();
        if (isClaimed.current || hasPrivateParameter(window.location.href)) {
            return false;
        }
        isClaimed.current = true;
        try {
            const granted = await claimQuestion();
            if (granted) {
                window.___gcfg = { ...window.___gcfg, lang: locale };
            }
            return granted;
        } catch (error) {
            reportError(error);
            return false;
        }
    });

    useEffect(() => {
        if (mayAsk) {
            void claim().then((isGranted) => {
                if (isGranted) {
                    setIsAsking(true);
                }
            });
        }
    }, [mayAsk]);

    const clean = useEffectEvent(cleanAddress);

    useEffect(() => {
        if (isAsking) {
            clean();
        }
    }, [isAsking]);

    function ask(): void {
        cleanAddress();
        window.gapi?.load(QUESTION, () => {
            window.gapi?.surveyoptin?.render({
                merchant_id: merchantId,
                order_id: order.number,
                email: order.email,
                delivery_country: COUNTRY,
                estimated_delivery_date: order.pickupDay,
            });
        });
    }

    return mayAsk && isAsking ? (
        <Script
            onError={reportMissingScript}
            onReady={ask}
            src={GOOGLE_SCRIPT}
        />
    ) : null;
}
