'use client';

import { createContext, type ReactNode, useContext } from 'react';

export interface KnownVisitor {
    readonly isSignedIn: boolean;
    readonly showsPoints: boolean;
}

const VisitorContext = createContext<KnownVisitor>({
    isSignedIn: false,
    showsPoints: false,
});

export function KnownVisitorPlace({
    children,
    visitor,
}: {
    readonly children: ReactNode;
    readonly visitor: KnownVisitor;
}) {
    return <VisitorContext value={visitor}>{children}</VisitorContext>;
}

export function useKnownVisitor(): KnownVisitor {
    return useContext(VisitorContext);
}
