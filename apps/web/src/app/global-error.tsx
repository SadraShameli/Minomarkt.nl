'use client';

import './globals.css';

import { useEffect } from 'react';

import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { LETTERS } from '~/fonts/fonts';

interface Fault {
    readonly error: Error & { digest?: string };
}

export default function GlobalError({ error }: Fault) {
    useEffect(() => {
        if (error.digest === undefined) {
            reportError(error);
        }
    }, [error]);

    return (
        <html className={LETTERS} lang="nl">
            <body>
                <title>Er ging iets mis</title>
                <main className="mx-auto flex min-h-dvh max-w-prose flex-col items-center justify-center gap-space-20-24 px-space-16-20 text-center">
                    <h1 className="text-27-32 font-extrabold desktop:text-40-48">
                        {GENERAL_FAULT}
                    </h1>
                    <Button onClick={() => window.location.reload()}>
                        Opnieuw proberen
                    </Button>
                </main>
            </body>
        </html>
    );
}
