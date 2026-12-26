'use client';

import { captureException } from '@sentry/nextjs';
import { catchError } from 'next/error';
import { type ReactNode, Suspense, useEffect } from 'react';

function LeftOut({ error }: { readonly error: unknown }) {
    useEffect(() => {
        captureException(error);
    }, [error]);

    return null;
}

const Boundary = catchError((_props: object, { error }) => (
    <LeftOut error={error} />
));

export function PlaceBoundary({ children }: { children: ReactNode }) {
    return (
        <Boundary>
            <Suspense fallback={null}>{children}</Suspense>
        </Boundary>
    );
}
