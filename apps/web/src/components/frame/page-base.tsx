import '~/app/globals.css';

import type { ReactNode } from 'react';
import { preload } from 'react-dom';

import { SLOTS } from '~/app/(site)/slots';
import { MessagePlace } from '~/components/messages';

import { EarlyPresses, EarlyPressesAnswer } from './early-presses';
import { PlaceBoundary } from './place-boundary';

const LATIN_LETTERS = new URL(
    '@minomarkt/theme/fonts/gabarito-latin.woff2',
    import.meta.url,
).toString();

export function PageBase({
    children,
    nonce,
}: {
    children: ReactNode;
    nonce?: string;
}) {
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
            {MessagesFromCart && (
                <PlaceBoundary>
                    <MessagesFromCart />
                </PlaceBoundary>
            )}
            {Consent && (
                <PlaceBoundary>
                    <Consent nonce={nonce} />
                </PlaceBoundary>
            )}
        </>
    );

    return (
        <html
            className="has-[[data-site-footer]]:bg-primary-200"
            data-scroll-behavior="smooth"
            lang="nl"
        >
            <head>
                {Early && <Early nonce={nonce} />}
                <EarlyPresses nonce={nonce} />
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
