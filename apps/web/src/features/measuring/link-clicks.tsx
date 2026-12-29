'use client';

import { DeliveryPlace } from '@minomarkt/shared/values/measuring';
import { useEffect } from 'react';

import { urlOf } from '~/lib/url-of';

import { measureDeliveryClick } from './events';
import { DELIVERY_PLACE_MARK } from './page-types';

const BEFORE_REACT = { capture: true } as const;
const DELIVERY_PLACE = `[${DELIVERY_PLACE_MARK}]`;

type Props = {
    readonly deliveryUrl: string;
};

function hostOf(address: string): string | null {
    return urlOf(address)?.hostname ?? null;
}

function placeOf(link: HTMLAnchorElement): DeliveryPlace {
    const place = link
        .closest(DELIVERY_PLACE)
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
            if (link?.hostname === deliveryHost) {
                measureDeliveryClick(placeOf(link));
            }
        };
        window.addEventListener('click', noteClick, BEFORE_REACT);
        return () =>
            window.removeEventListener('click', noteClick, BEFORE_REACT);
    }, [deliveryUrl]);

    return null;
}
