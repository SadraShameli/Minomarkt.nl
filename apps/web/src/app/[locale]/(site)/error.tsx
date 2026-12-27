'use client';

import type { ErrorInfo } from 'next/error';
import { Suspense, useEffect } from 'react';

import { FaultView } from '~/views/fault/on-demand';

function isReportedByServer(error: unknown): boolean {
    return error instanceof Error && 'digest' in error;
}

export default function SiteFault({ error, retry }: ErrorInfo) {
    useEffect(() => {
        if (!isReportedByServer(error)) {
            reportError(error);
        }
    }, [error]);

    return (
        <main className="has-[>[role=alert]]:px-gutter has-[>[role=alert]]:pt-[97px] desktop:has-[>[role=alert]]:pt-[148px]">
            <Suspense fallback={<div className="min-h-svh" />}>
                <FaultView retry={retry} />
            </Suspense>
        </main>
    );
}
