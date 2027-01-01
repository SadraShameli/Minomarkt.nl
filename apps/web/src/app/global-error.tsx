'use client';

import './globals.css';

import {
    DEFAULT_LOCALE,
    directionOf,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';
import type { ErrorInfo } from 'next/error';
import { useEffect, useSyncExternalStore } from 'react';

import { PressesReady } from '~/components/frame/presses-ready';
import { ErrorNumber } from '~/components/page/error-number';
import { Button } from '~/components/ui/button';
import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';
import { errorNumber } from '~/lib/error-number';
import { faults as ar } from '~/lib/i18n/messages/ar/faults';
import { faults as de } from '~/lib/i18n/messages/de/faults';
import { faults as en } from '~/lib/i18n/messages/en/faults';
import { faults as fa } from '~/lib/i18n/messages/fa/faults';
import { faults as nl } from '~/lib/i18n/messages/nl/faults';
import { faults as pl } from '~/lib/i18n/messages/pl/faults';
import { faults as tr } from '~/lib/i18n/messages/tr/faults';
import { faults as uk } from '~/lib/i18n/messages/uk/faults';
import { neverChanges } from '~/lib/never-changes';
import { useLeaving } from '~/lib/use-leaving';
import { useRetry } from '~/lib/use-retry';

const FAULTS = { ar, de, en, fa, nl, pl, tr, uk } satisfies Record<
    Locale,
    typeof nl
>;

function readLocale(): Locale {
    return localeOr(window.location.pathname.split('/')[1], DEFAULT_LOCALE);
}

export default function GlobalError({ error, retry }: ErrorInfo) {
    const locale = useSyncExternalStore(
        neverChanges,
        readLocale,
        () => DEFAULT_LOCALE,
    );
    const faults = FAULTS[locale];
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
                <title>{faults.title}</title>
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
