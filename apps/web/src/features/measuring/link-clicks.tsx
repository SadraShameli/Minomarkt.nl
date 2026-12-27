'use client';

import { DeliveryPlace } from '@minomarkt/shared/shapes/measuring';
import { useEffect } from 'react';

import { measureDeliveryClick } from './events';
import { DELIVERY_PLACE_MARK } from './page-types';

type Props = {
    readonly deliveryUrl: string;
};

function hostOf(address: string): string | null {
    return URL.canParse(address) ? new URL(address).hostname : null;
}

function placeOf(link: HTMLAnchorElement): DeliveryPlace {
    const place = link
        .closest(`[${DELIVERY_PLACE_MARK}]`)
        ?.getAttribute(DELIVERY_PLACE_MARK);
    return (
        Object.values(DeliveryPlace).find((known) => known === place) ??
        DeliveryPlace.Other
    );
}

export function LinkClicks({ deliveryUrl }: Props) {
    useEffect(() => {
        const deliveryHost = hostOf(deliveryUrl);
        const noteClick = ({ target }: MouseEvent): void => {
            const link =
                target instanceof Element
                    ? target.closest<HTMLAnchorElement>('a[href]')
                    : null;
            if (link && link.hostname === deliveryHost) {
                measureDeliveryClick(placeOf(link));
            }
        };
        document.addEventListener('click', noteClick);
        return () => document.removeEventListener('click', noteClick);
    }, [deliveryUrl]);

    return null;
}
