'use client';

import type { ErrorInfo } from 'next/error';
import { useEffect } from 'react';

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
        <main className="min-h-svh has-[>[role=alert]]:px-gutter has-[>[role=alert]]:pt-[97px] desktop:has-[>[role=alert]]:pt-[148px]">
            <FaultView retry={retry} />
        </main>
    );
}
