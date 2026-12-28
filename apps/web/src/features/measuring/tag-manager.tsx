'use client';

import { ConsentKind } from '@minomarkt/shared/values/people';
import { GoogleTagManager } from '@next/third-parties/google';
import { useEffect, useState } from 'react';

import { isAllowed, runsUntilRefused } from '~/features/consent/choice';
import { useConsent } from '~/features/consent/consent';
import { connectMeasure } from '~/lib/measure';

import { pushToDataLayer } from './connect';
import { followConsent, followRefusals } from './follow-consent';
import { guardPageViews } from './page-views';
import { isPrivateAddress } from './private-address';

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
        hasStarted = true;
    }, []);

    return <GoogleTagManager gtmId={containerId} {...(nonce && { nonce })} />;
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
        if (nonce) {
            pushToDataLayer({ script_nonce: nonce });
        }
        const stop = followConsent({
            hasTagManager: () => hasStarted,
            measurementId,
        });
        const timer = window.setTimeout(() => {
            guardPageViews();
            setIsReady(true);
        }, 0);
        return () => {
            window.clearTimeout(timer);
            stop();
        };
    }, [mayMeasure, measurementId, nonce]);

    useEffect(() => followRefusals(), []);

    return (
        isReady &&
        isWanted && <Started containerId={containerId} nonce={nonce} />
    );
}
