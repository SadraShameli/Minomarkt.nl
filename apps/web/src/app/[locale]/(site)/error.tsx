'use client';

import type { ErrorInfo } from 'next/error';
import { Suspense, useEffect } from 'react';

import { errorNumber } from '~/lib/error-number';
import { useLeaving } from '~/lib/use-leaving';
import { FaultView } from '~/views/fault/on-demand';

export default function SiteFault({ error, retry }: ErrorInfo) {
    const number = errorNumber(error);
    const isLeaving = useLeaving();

    useEffect(() => {
        if (number === null && !isLeaving) {
            reportError(error);
        }
    }, [error, isLeaving, number]);

    return (
        <main className="has-[>[role=alert]]:px-gutter has-[>[role=alert]]:pt-[97px] desktop:has-[>[role=alert]]:pt-[148px]">
            <Suspense fallback={<div className="min-h-svh" />}>
                {isLeaving ? (
                    <div className="min-h-svh" />
                ) : (
                    <FaultView number={number} retry={retry} />
                )}
            </Suspense>
        </main>
    );
}
