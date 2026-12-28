'use client';

import { createContext, type ReactNode, useContext } from 'react';

import type { ShownOrder } from './shown-order';

export interface Pictures {
    readonly coin: ReactNode;
    readonly openings: Readonly<Record<ShownOrder['drawing'], ReactNode>>;
    readonly place: ReactNode;
    readonly steps: Readonly<
        Record<ShownOrder['steps'][number]['drawing'], ReactNode>
    >;
}

const NO_PICTURES: Pictures = {
    coin: null,
    openings: { clock: null, 'filled-bag': null },
    place: null,
    steps: { 'account-phone': null, bag: null, grill: null, wrap: null },
};

const OrderPictures = createContext(NO_PICTURES);

export function PicturesOfOrder({
    children,
    pictures,
}: {
    readonly children: ReactNode;
    readonly pictures: Pictures;
}) {
    return <OrderPictures value={pictures}>{children}</OrderPictures>;
}

export function usePictures(): Pictures {
    return useContext(OrderPictures);
}
