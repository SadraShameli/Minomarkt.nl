'use client';

import type { ErrorInfo } from 'next/error';
import { Suspense, useEffect } from 'react';

import { errorNumber } from '~/lib/error-number';
import { FaultView } from '~/views/fault/on-demand';

export default function SiteFault({ error, retry }: ErrorInfo) {
    const number = errorNumber(error);

    useEffect(() => {
        if (number === null) {
            reportError(error);
        }
    }, [error, number]);

    return (
        <main className="has-[>[role=alert]]:px-gutter has-[>[role=alert]]:pt-[97px] desktop:has-[>[role=alert]]:pt-[148px]">
            <Suspense fallback={<div className="min-h-svh" />}>
                <FaultView number={number} retry={retry} />
            </Suspense>
        </main>
    );
}
