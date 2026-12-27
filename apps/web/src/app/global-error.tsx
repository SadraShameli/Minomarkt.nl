'use client';

import './globals.css';

import { DEFAULT_LOCALE, directionOf } from '@minomarkt/shared/values/locale';
import { useEffect, useSyncExternalStore } from 'react';

import { Button } from '~/components/ui/button';
import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';
import { documentLocale } from '~/lib/i18n/document-locale';
import { faultsIn } from '~/lib/i18n/faults-in';

interface Fault {
    readonly error: Error & { digest?: string };
}

function neverChanges(): () => void {
    return () => undefined;
}

export default function GlobalError({ error }: Fault) {
    const locale = useSyncExternalStore(
        neverChanges,
        documentLocale,
        () => DEFAULT_LOCALE,
    );
    const { general, retry, title } = faultsIn(locale);

    useEffect(() => {
        if (error.digest === undefined) {
            reportError(error);
        }
    }, [error]);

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
                </main>
            </body>
        </html>
    );
}
