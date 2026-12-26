'use client';

import { captureException } from '@sentry/nextjs';
import { catchError, type ErrorInfo } from 'next/error';
import { useEffect } from 'react';

interface FailedBlock {
    readonly name: string;
}

function ReportedBlock({
    error,
    name,
}: FailedBlock & { readonly error: unknown }) {
    useEffect(() => {
        captureException(
            new Error(`The block ${name} failed`, { cause: error }),
        );
    }, [error, name]);

    return null;
}

function LeaveOut({ name }: FailedBlock, { error }: ErrorInfo) {
    return <ReportedBlock error={error} name={name} />;
}

export const BlockBoundary = catchError(LeaveOut);
