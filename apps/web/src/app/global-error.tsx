'use client';

import './globals.css';

import { directionOf } from '@minomarkt/shared/values/locale';
import { useEffect } from 'react';

import { ErrorNumber } from '~/components/page/error-number';
import { Button } from '~/components/ui/button';
import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';
import { errorNumber } from '~/lib/error-number';
import { pageFaults } from '~/lib/i18n/page-faults';

interface Fault {
    readonly error: Error;
}

export default function GlobalError({ error }: Fault) {
    const { general, locale, number: label, retry, title } = pageFaults();
    const number = errorNumber(error);

    useEffect(() => {
        if (number === null) {
            reportError(error);
        }
    }, [error, number]);

    return (
        <html className={LETTERS} dir={directionOf(locale)} lang={locale}>
            <head>
                <OtherLetters locale={locale} />
            </head>
            <body>
                <title>{title}</title>
                <main className="mx-auto flex min-h-dvh max-w-prose flex-col items-center justify-center gap-space-20-24 px-space-16-20 text-center">
                    <h1 className="text-27-32 font-extrabold desktop:text-40-48">
                        {general}
                    </h1>
                    <Button onClick={() => window.location.reload()}>
                        {retry}
                    </Button>
                    {number !== null && (
                        <ErrorNumber label={label} number={number} />
                    )}
                </main>
            </body>
        </html>
    );
}
