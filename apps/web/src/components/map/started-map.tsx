'use client';

import { APIProvider, Map } from '@vis.gl/react-google-maps';
import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';

import { cn } from '~/lib/utils';

import { MAP_BACKGROUND, MAP_STYLES } from './map-colors';
import { PlacePin } from './place-pin';

const LIBRARIES = ['places'];
const LONGEST_LOAD_MS = 15_000;
const FADE_MS = 400;
const FINE_POINTER = '(hover: hover) and (pointer: fine)';

export type Coordinates = { readonly lat: number; readonly lng: number };

type StartedMapProps = {
    readonly apiKey: string;
    readonly center: Coordinates;
    readonly name: string;
    readonly onFail: () => void;
    readonly onGone: () => void;
    readonly onShown: () => void;
    readonly placeId: string;
    readonly zoom: number;
};

export function StartedMap({
    apiKey,
    center,
    name,
    onFail,
    onGone,
    onShown,
    placeId,
    zoom,
}: StartedMapProps) {
    const locale = useLocale();
    const [isDrawn, setIsDrawn] = useState(false);
    const show = useEffectEvent(onShown);
    const leave = useEffectEvent(onGone);

    useEffect(() => () => leave(), []);

    useEffect(() => {
        const timer = isDrawn
            ? window.setTimeout(() => show(), FADE_MS)
            : window.setTimeout(onFail, LONGEST_LOAD_MS);
        return () => window.clearTimeout(timer);
    }, [isDrawn, onFail]);

    return (
        <div
            className={cn(
                'absolute inset-0 transition-opacity duration-400',
                !isDrawn && 'pointer-events-none opacity-0',
            )}
            inert={!isDrawn}
        >
            <APIProvider
                apiKey={apiKey}
                language={locale}
                libraries={LIBRARIES}
                onError={onFail}
                version="weekly"
            >
                <GoogleMap
                    center={center}
                    name={name}
                    onDrawn={() => setIsDrawn(true)}
                    placeId={placeId}
                    zoom={zoom}
                />
            </APIProvider>
        </div>
    );
}

type GoogleMapProps = Pick<
    StartedMapProps,
    'center' | 'name' | 'placeId' | 'zoom'
> & {
    readonly onDrawn: () => void;
};

function GoogleMap({ center, name, onDrawn, placeId, zoom }: GoogleMapProps) {
    const [hasMouse] = useState(() => window.matchMedia(FINE_POINTER).matches);

    return (
        <Map
            backgroundColor={MAP_BACKGROUND}
            className="size-full"
            defaultCenter={center}
            defaultZoom={zoom}
            disableDefaultUI
            gestureHandling={hasMouse ? 'greedy' : 'auto'}
            keyboardShortcuts={false}
            onTilesLoaded={onDrawn}
            scrollwheel={!hasMouse}
            styles={MAP_STYLES}
        >
            <PlacePin fallback={center} name={name} placeId={placeId} />
        </Map>
    );
}
