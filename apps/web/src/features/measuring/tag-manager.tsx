'use client';

import { ConsentKind } from '@minomarkt/shared/values/people';
import Script from 'next/script';
import { useEffect, useState } from 'react';

import { isAllowed, runsUntilRefused } from '~/features/consent/choice';
import { useConsent } from '~/features/consent/consent';
import { connectMeasure } from '~/lib/measure';

import { pushToDataLayer } from './connect';
import { afterFirstTouch } from './first-touch';
import { followConsent, followRefusals } from './follow-consent';
import { guardPageViews } from './page-views';
import { isPrivateAddress } from './private-address';

const GOOGLE_SCRIPT = 'https://www.googletagmanager.com/gtm.js';

export type TagManagerProps = {
    readonly containerId: string;
    readonly mayLeave: boolean;
    readonly measurementId: string;
    readonly nonce?: string | undefined;
};

let hasStarted = false;

function isPrivatePage(): boolean {
    return (
        window.isPrivateLanding === true ||
        isPrivateAddress(window.location.href)
    );
}

function Started({
    containerId,
    nonce,
}: Pick<TagManagerProps, 'containerId' | 'nonce'>) {
    useEffect(() => {
        if (!hasStarted) {
            hasStarted = true;
            pushToDataLayer({ event: 'gtm.js', 'gtm.start': Date.now() });
        }
    }, []);

    return (
        <Script
            id="tag-manager"
            src={`${GOOGLE_SCRIPT}?${new URLSearchParams({ id: containerId })}`}
            {...(nonce && { nonce })}
        />
    );
}

export function TagManager({
    containerId,
    mayLeave,
    measurementId,
    nonce,
}: TagManagerProps) {
    const consent = useConsent();
    const [isReady, setIsReady] = useState(false);
    const mayMeasure = mayLeave && containerId !== '';
    const isWanted =
        runsUntilRefused(ConsentKind.Statistics, consent) ||
        isAllowed(ConsentKind.Marketing, consent);

    useEffect(() => {
        if (!mayMeasure || isPrivatePage()) {
            connectMeasure(null);
            return;
        }
        const stop = followConsent({
            hasTagManager: () => hasStarted,
            measurementId,
        });
        const timer = window.setTimeout(guardPageViews, 0);
        const stopWaiting = afterFirstTouch(() => setIsReady(true));
        return () => {
            window.clearTimeout(timer);
            stopWaiting();
            stop();
        };
    }, [mayMeasure, measurementId]);

    useEffect(() => followRefusals(), []);

    return (
        isReady &&
        isWanted && <Started containerId={containerId} nonce={nonce} />
    );
}
