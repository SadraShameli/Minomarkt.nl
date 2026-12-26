'use client';

import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '~/lib/utils';

type PinProps = {
    readonly className?: string;
    readonly name: string;
};

export function Pin({ className, name }: PinProps) {
    return (
        <span
            className={cn(
                'relative block size-10 origin-bottom text-primary-500',
                className,
            )}
            data-map-pin=""
        >
            <svg
                aria-hidden
                className="size-full"
                fill="none"
                viewBox="0 0 16 16"
            >
                <path
                    clipRule="evenodd"
                    d="M3.38 10.22 8 16l4.62-5.78A6.3 6.3 0 0 0 14 6.3V6A6 6 0 0 0 2 6v.3a6.3 6.3 0 0 0 1.38 3.92M8 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4"
                    fill="currentColor"
                    fillRule="evenodd"
                />
            </svg>
            <span className="absolute top-[calc(100%+2px)] left-1/2 -translate-x-1/2 text-15 leading-[1.2] font-bold whitespace-nowrap text-primary-950 [-webkit-text-stroke:4px_var(--color-white)] [paint-order:stroke_fill]">
                {name}
            </span>
        </span>
    );
}

type Position = google.maps.LatLng | google.maps.LatLngLiteral;

type PlacePinProps = {
    readonly fallback: google.maps.LatLngLiteral;
    readonly name: string;
    readonly placeId: string;
};

export function PlacePin({ fallback, name, placeId }: PlacePinProps) {
    const map = useMap();
    const places = useMapsLibrary('places');
    const [position, setPosition] = useState<Position | null>(
        placeId === '' ? fallback : null,
    );
    const [layer, setLayer] = useState<HTMLElement | null>(null);

    useEffect(() => {
        if (map === null || places === null || placeId === '') {
            return;
        }
        let isGone = false;
        const findPlace = async (): Promise<void> => {
            const place = new places.Place({ id: placeId });
            const isFound = await place
                .fetchFields({ fields: ['location'] })
                .then(
                    () => true,
                    () => false,
                );
            if (isGone) {
                return;
            }
            const found = isFound ? place.location : null;
            if (found) {
                map.setCenter(found);
            }
            setPosition(found ?? fallback);
        };
        void findPlace();
        return () => {
            isGone = true;
        };
    }, [fallback, map, placeId, places]);

    useEffect(() => {
        if (map === null || position === null) {
            return;
        }
        const element = document.createElement('div');
        element.className = 'absolute -translate-x-1/2 -translate-y-full';
        const overlay = new google.maps.OverlayView();
        overlay.onAdd = () => {
            overlay.getPanes()?.markerLayer.append(element);
        };
        overlay.draw = () => {
            const point = overlay
                .getProjection()
                .fromLatLngToDivPixel(position);
            if (point) {
                element.style.left = `${point.x}px`;
                element.style.top = `${point.y}px`;
            }
        };
        overlay.onRemove = () => {
            element.remove();
        };
        overlay.setMap(map);
        setLayer(element);
        return () => {
            overlay.setMap(null);
        };
    }, [map, position]);

    return layer && createPortal(<Pin name={name} />, layer);
}
