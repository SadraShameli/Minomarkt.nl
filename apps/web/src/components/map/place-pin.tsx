'use client';

import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Pin } from './pin';

type Position = google.maps.LatLng | google.maps.LatLngLiteral;

function makeLayer(): HTMLElement {
    const layer = document.createElement('div');
    layer.className = 'absolute -translate-x-1/2 -translate-y-full';
    return layer;
}

function placeOnMap(
    layer: HTMLElement,
    map: google.maps.Map,
    position: Position,
): () => void {
    const overlay = new google.maps.OverlayView();
    overlay.onAdd = () => {
        overlay.getPanes()?.markerLayer.append(layer);
    };
    overlay.draw = () => {
        const point = overlay.getProjection().fromLatLngToDivPixel(position);
        if (point) {
            layer.style.left = `${point.x}px`;
            layer.style.top = `${point.y}px`;
        }
    };
    overlay.onRemove = () => {
        layer.remove();
    };
    overlay.setMap(map);
    return () => {
        overlay.setMap(null);
    };
}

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
    const [layer] = useState(makeLayer);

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

    useEffect(
        () =>
            map === null || position === null
                ? undefined
                : placeOnMap(layer, map, position),
        [layer, map, position],
    );

    return (
        map !== null &&
        position !== null &&
        createPortal(<Pin name={name} />, layer)
    );
}
