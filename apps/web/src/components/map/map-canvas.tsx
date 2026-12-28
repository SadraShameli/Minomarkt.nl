'use client';

import { useInView } from 'motion/react';
import { catchError } from 'next/error';
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import { showMissingPart } from '~/components/messages';
import { allowMap, isMapAllowed, useConsent } from '~/features/consent';
import { onDemand, useLatePart } from '~/lib/on-demand';

import { MapWaiting } from './map-waiting';
import type { Coordinates } from './started-map';

const NEAR = '600px 0px';

const startedMap = onDemand(() => import('./started-map'));

interface FaultProps {
    readonly onFail: () => void;
}

function GivenUp({ error, onFail }: FaultProps & { readonly error: unknown }) {
    useEffect(() => {
        reportError(error);
        onFail();
    }, [error, onFail]);

    return null;
}

const MapBoundary = catchError(({ onFail }: FaultProps, { error }) => (
    <GivenUp error={error} onFail={onFail} />
));

export type MapCanvasProps = {
    readonly apiKey: string;
    readonly coordinates: Coordinates | null;
    readonly name: string;
    readonly placeId: string;
    readonly waitsForScroll: boolean;
    readonly zoom: number;
};

function followScroll(change: () => void): () => void {
    window.addEventListener('scroll', change, { passive: true });
    return () => window.removeEventListener('scroll', change);
}

function useHasScrolled(): boolean {
    const hasScrolled = useRef(false);
    return useSyncExternalStore(
        followScroll,
        () => {
            hasScrolled.current ||= window.scrollY > 0;
            return hasScrolled.current;
        },
        () => false,
    );
}

export function MapCanvas({
    apiKey,
    coordinates,
    name,
    placeId,
    waitsForScroll,
    zoom,
}: MapCanvasProps) {
    const canvas = useRef<HTMLDivElement>(null);
    const isNear = useInView(canvas, { margin: NEAR, once: true });
    const hasScrolled = useHasScrolled();
    const isAllowed = isMapAllowed(useConsent());
    const [isAsked, setIsAsked] = useState(false);
    const [hasFailed, setHasFailed] = useState(false);
    const [isReplaced, setIsReplaced] = useState(false);
    const fail = useCallback(() => setHasFailed(true), []);

    const canShow = apiKey !== '' && coordinates !== null;
    const isDue = isNear && (hasScrolled || !waitsForScroll);
    const isStarted = canShow && isAllowed && !hasFailed && (isAsked || isDue);
    const loaded = useLatePart(startedMap, isStarted, fail);

    useEffect(() => {
        if (hasFailed && isAsked) {
            showMissingPart();
        }
    }, [hasFailed, isAsked]);

    const replaceWaiting = (): void => {
        const element = canvas.current;
        if (element?.contains(document.activeElement)) {
            element.focus({ preventScroll: true });
        }
        setIsReplaced(true);
    };

    return (
        <div
            className="relative size-full [&_.gm-style-cc]:hidden! [&_.gmnoprint]:hidden! [&_.gmnoscreen]:hidden! [&_:focus-visible]:-outline-offset-3 [&_a[href*='google.com/maps']]:hidden! [&_a[href*='maps.google.com']]:hidden!"
            ref={canvas}
            tabIndex={-1}
        >
            {!isReplaced && (
                <MapWaiting
                    canShow={canShow}
                    isLoading={isStarted}
                    name={name}
                    onShow={() => {
                        setHasFailed(false);
                        setIsAsked(true);
                        allowMap();
                    }}
                />
            )}
            {isStarted && loaded && (
                <MapBoundary onFail={fail}>
                    <loaded.StartedMap
                        apiKey={apiKey}
                        center={coordinates}
                        name={name}
                        onFail={fail}
                        onGone={() => setIsReplaced(false)}
                        onShown={replaceWaiting}
                        placeId={placeId}
                        zoom={zoom}
                    />
                </MapBoundary>
            )}
        </div>
    );
}
