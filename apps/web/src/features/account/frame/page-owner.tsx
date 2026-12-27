'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { createContext, type ReactNode, useContext } from 'react';

const PageOwner = createContext<Id | null>(null);

export function PageOf({
    children,
    customerId,
}: {
    readonly children: ReactNode;
    readonly customerId: Id | null;
}) {
    return <PageOwner value={customerId}>{children}</PageOwner>;
}

export function usePageOwner(): Id | null {
    return useContext(PageOwner);
}
