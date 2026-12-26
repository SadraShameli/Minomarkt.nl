'use client';

import { captureException } from '@sentry/nextjs';
import { catchError } from 'next/error';
import { useEffect } from 'react';

function LeftOut({ error }: { readonly error: unknown }) {
    useEffect(() => {
        captureException(error);
    }, [error]);

    return null;
}

export const PlaceBoundary = catchError((_props: object, { error }) => (
    <LeftOut error={error} />
));
