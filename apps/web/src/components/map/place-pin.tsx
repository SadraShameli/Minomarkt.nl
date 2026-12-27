'use client';

import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Pin } from './pin';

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
