import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';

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
import { apiRoutes } from '~/lib/routes';
import { urlOf } from '~/lib/url-of';

import { startClarity, stopClarity } from './clarity';
import { sendToDataLayer } from './connect';
import type { ConsentSignals } from './early';
import { readVisitorNumber } from './order-measuring';

const HIT_PATH = '/g/collect';
const CLARITY_HOST = '.clarity.ms';
const NOTHING = 204;

let isHolding = false;
let isGuarded = false;

function isHit(address: string): boolean {
    const url = urlOf(address, window.location.href);
    return (
        url !== null &&
        (url.pathname.endsWith(HIT_PATH) || url.hostname.endsWith(CLARITY_HOST))
    );
}

function guardRequests(): void {
    const send = window.fetch.bind(window);
    const guarded = (
        request: RequestInfo | URL,
        options?: RequestInit,
    ): Promise<Response> => {
        const address = request instanceof Request ? request.url : request;
        return isHolding && isHit(String(address))
            ? Promise.resolve(new Response(null, { status: NOTHING }))
            : send(request, options);
    };
    Object.assign(window, {
        fetch: Object.assign(guarded, {
            preconnect: window.fetch.preconnect,
        }),
    });
    if ('sendBeacon' in navigator) {
        const beacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = (address, content) =>
            (isHolding && isHit(String(address))) || beacon(address, content);
    }
}

function holdHits(holds: boolean): void {
    isHolding = holds;
    if (holds && !isGuarded) {
        isGuarded = true;
        guardRequests();
    }
}

function signalsOf(consent: Consent): ConsentSignals {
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
    void fetch(apiRoutes.refusal, {
        body: JSON.stringify({ clientId }),
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        method: 'POST',
    }).catch(reportError);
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
