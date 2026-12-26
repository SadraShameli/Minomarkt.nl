import '~/app/globals.css';

import type { ReactNode } from 'react';
import { preload } from 'react-dom';

import { SLOTS } from '~/app/(site)/slots';
import { MessagePlace } from '~/components/messages';

import { EarlyPresses, EarlyPressesAnswer } from './early-presses';

const LATIN_LETTERS = new URL(
    '@minomarkt/theme/fonts/gabarito-latin.woff2',
    import.meta.url,
).toString();

export function PageBase({ children }: { children: ReactNode }) {
    preload(LATIN_LETTERS, {
        as: 'font',
        crossOrigin: 'anonymous',
        type: 'font/woff2',
    });
    const {
        consent: Consent,
        early: Early,
        messagesFromCart: MessagesFromCart,
        providers,
    } = SLOTS;
    const page = (
        <>
            {children}
            <MessagePlace />
            {MessagesFromCart && <MessagesFromCart />}
            {Consent && <Consent />}
        </>
    );

    return (
        <html data-scroll-behavior="smooth" lang="nl">
            <head>
                {Early && <Early />}
                <EarlyPresses />
            </head>
            <body>
                {providers.reduceRight(
                    (inside, Provider) => (
                        <Provider>{inside}</Provider>
                    ),
                    page,
                )}
                <EarlyPressesAnswer />
            </body>
        </html>
    );
}
