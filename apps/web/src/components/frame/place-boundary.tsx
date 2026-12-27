'use client';

import { catchError } from 'next/error';
import { type ReactNode, Suspense, useEffect } from 'react';

function LeftOut({ error }: { readonly error: unknown }) {
    useEffect(() => {
        reportError(error);
    }, [error]);

    return null;
}

export const FaultBoundary = catchError((_props: object, { error }) => (
    <LeftOut error={error} />
));

export function PlaceBoundary({ children }: { children: ReactNode }) {
    return (
        <FaultBoundary>
            <Suspense fallback={null}>{children}</Suspense>
        </FaultBoundary>
    );
}
