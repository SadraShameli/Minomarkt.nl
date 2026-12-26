import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { captureException } from '@sentry/nextjs';

import {
    type Consent,
    currentConsent,
    isAllowed,
    runsUntilRefused,
} from '~/features/consent/choice';
import {
    beforeStatisticsStop,
    onConsentChange,
} from '~/features/consent/consent';
import { connectMeasure } from '~/lib/measure';

import { startClarity, stopClarity } from './clarity';
import { sendToDataLayer } from './connect';
import type { ConsentSignals } from './early';
import { holdHits } from './held-hits';
import { readVisitorNumber } from './order-measuring';

const REFUSAL_ADDRESS = '/api/measuring/refusal';

export function signalsOf(consent: Consent): ConsentSignals {
    const ads = isAllowed(ConsentKind.Marketing, consent)
        ? 'granted'
        : 'denied';
    return {
        ad_personalization: ads,
        ad_storage: ads,
        ad_user_data: ads,
        analytics_storage: runsUntilRefused(ConsentKind.Statistics, consent)
            ? 'granted'
            : 'denied',
        functionality_storage: 'granted',
        personalization_storage: ads,
        security_storage: 'granted',
    };
}

function tellRefusal(): void {
    const clientId = readVisitorNumber(document.cookie);
    if (clientId === null) {
        return;
    }
    void fetch(REFUSAL_ADDRESS, {
        body: JSON.stringify({ clientId }),
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        method: 'POST',
    }).catch(captureException);
}

export function followRefusals(): () => void {
    return beforeStatisticsStop(tellRefusal);
}

export function followConsent({
    hasTagManager,
    measurementId,
}: {
    readonly hasTagManager: () => boolean;
    readonly measurementId: string;
}): () => void {
    let told = JSON.stringify(signalsOf(currentConsent()));
    let isRefused = !runsUntilRefused(ConsentKind.Statistics);

    const switchGoogle = (isOff: boolean): void => {
        if (measurementId !== '') {
            window[`ga-disable-${measurementId}`] = isOff;
        }
    };
    const tellSignals = (consent: Consent): void => {
        const signals = signalsOf(consent);
        const text = JSON.stringify(signals);
        if (text !== told) {
            told = text;
            window.gtag?.('consent', 'update', signals);
        }
    };
    const refuse = (): void => {
        if (isRefused) {
            return;
        }
        isRefused = true;
        switchGoogle(true);
        tellSignals({
            ...currentConsent(),
            statistics: MeasuringChoice.Refused,
        });
        stopClarity();
        holdHits(true);
    };
    const follow = (): void => {
        const consent = currentConsent();
        if (runsUntilRefused(ConsentKind.Statistics, consent)) {
            const wasRefused = isRefused;
            isRefused = false;
            if (wasRefused) {
                switchGoogle(false);
                holdHits(false);
            }
            tellSignals(consent);
            connectMeasure(sendToDataLayer);
            if (wasRefused && hasTagManager()) {
                window.gtag?.('event', 'page_view');
            }
            if (isAllowed(ConsentKind.Statistics, consent)) {
                startClarity();
            }
        } else {
            refuse();
            tellSignals(consent);
        }
    };

    if (isRefused) {
        connectMeasure(null);
    } else {
        follow();
    }
    const stops = [beforeStatisticsStop(refuse), onConsentChange(follow)];
    return () => {
        for (const stop of stops) {
            stop();
        }
    };
}
