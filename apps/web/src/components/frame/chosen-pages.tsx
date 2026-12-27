'use client';

import { createContext, type ReactNode, useContext } from 'react';

import { type PageAddresses, USUAL_ADDRESSES } from './page-addresses';

const Addresses = createContext<PageAddresses>(USUAL_ADDRESSES);

export function ChosenPages({
    addresses,
    children,
}: {
    readonly addresses: PageAddresses;
    readonly children: ReactNode;
}) {
    return <Addresses value={addresses}>{children}</Addresses>;
}

export function useChosenPages(): PageAddresses {
    return useContext(Addresses);
}
