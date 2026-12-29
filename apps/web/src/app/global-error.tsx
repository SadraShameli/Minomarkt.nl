'use client';

import './globals.css';

import { directionOf } from '@minomarkt/shared/values/locale';
import type { ErrorInfo } from 'next/error';
import { useEffect } from 'react';

import { PressesReady } from '~/components/frame/presses-ready';
import { ErrorNumber } from '~/components/page/error-number';
import { Button } from '~/components/ui/button';
import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';
import { errorNumber } from '~/lib/error-number';
import { pageFaults } from '~/lib/i18n/page-faults';
import { useLeaving } from '~/lib/use-leaving';
import { useRetry } from '~/lib/use-retry';

export default function GlobalError({ error, retry }: ErrorInfo) {
    const faults = pageFaults();
    const { locale, title } = faults;
    const number = errorNumber(error);
    const { isRetrying, isWaiting, tryAgain } = useRetry(retry);
    const isLeaving = useLeaving();

    useEffect(() => {
        if (number === null && !isLeaving) {
            reportError(error);
        }
    }, [error, isLeaving, number]);

    return (
        <html className={LETTERS} dir={directionOf(locale)} lang={locale}>
            <head>
                <OtherLetters locale={locale} />
            </head>
            <body>
                <title>{title}</title>
                {!isLeaving && (
                    <main className="mx-auto flex min-h-dvh max-w-prose flex-col items-center justify-center gap-space-20-24 px-space-16-20 text-center">
                        <h1 className="text-27-32 font-extrabold desktop:text-40-48">
                            {faults.general}
                        </h1>
                        <div>
                            <Button
                                aria-busy={isRetrying}
                                aria-disabled={isRetrying}
                                onClick={tryAgain}
                            >
                                {faults.retry}
                            </Button>
                            <p
                                className="text-16-18 font-medium text-primary-700 not-empty:mt-3"
                                role="status"
                            >
                                {isWaiting && faults.noInternet}
                            </p>
                        </div>
                        {number !== null && (
                            <ErrorNumber
                                label={faults.number}
                                number={number}
                            />
                        )}
                    </main>
                )}
                <PressesReady />
            </body>
        </html>
    );
}
