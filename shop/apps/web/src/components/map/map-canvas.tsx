'use client';

import { APIProvider, Map } from '@vis.gl/react-google-maps';
import { useInView } from 'motion/react';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import { showMissingPart } from '~/components/messages';
import { allowMap, isMapAllowed, useConsent } from '~/features/consent';
import { cn } from '~/lib/utils';

import { MAP_BACKGROUND, MAP_STYLES } from './map-colors';
import { MapWaiting } from './map-waiting';
import { PlacePin } from './pin';

const LIBRARIES = ['places'];
const LONGEST_LOAD_MS = 15_000;
const FADE_MS = 400;
const NEAR = '600px 0px';
const FINE_POINTER = '(hover: hover) and (pointer: fine)';

type Coordinates = { readonly lat: number; readonly lng: number };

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
    const isStarted =
        canShow && isAllowed && !hasFailed && (isAsked || isDue);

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
            {isStarted && coordinates !== null && (
                <StartedMap
                    apiKey={apiKey}
                    center={coordinates}
                    name={name}
                    onFail={fail}
                    onGone={() => setIsReplaced(false)}
                    onShown={replaceWaiting}
                    placeId={placeId}
                    zoom={zoom}
                />
            )}
        </div>
    );
}

type StartedMapProps = Pick<
    MapCanvasProps,
    'apiKey' | 'name' | 'placeId' | 'zoom'
> & {
    readonly center: Coordinates;
    readonly onFail: () => void;
    readonly onGone: () => void;
    readonly onShown: () => void;
};

function StartedMap({
    apiKey,
    center,
    name,
    onFail,
    onGone,
    onShown,
    placeId,
    zoom,
}: StartedMapProps) {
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
                'absolute inset-0 transition-opacity duration-400 motion-reduce:transition-none',
                !isDrawn && 'pointer-events-none opacity-0',
            )}
            inert={!isDrawn}
        >
            <APIProvider
                apiKey={apiKey}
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

type GoogleMapProps = Pick<MapCanvasProps, 'name' | 'placeId' | 'zoom'> & {
    readonly center: Coordinates;
    readonly onDrawn: () => void;
};

function GoogleMap({ center, name, onDrawn, placeId, zoom }: GoogleMapProps) {
    const [hasMouse] = useState(
        () => window.matchMedia(FINE_POINTER).matches,
    );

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
