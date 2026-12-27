import '~/app/globals.css';

import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';

import { MessagePlace } from '~/components/messages';
import { CartProvider } from '~/features/cart';
import { CartMessagesPlace } from '~/features/cart/cart-messages-place';
import { ConsentPlace } from '~/features/consent/consent-place';
import { ReportSettings } from '~/features/error-reports';
import { EarlyScript } from '~/features/measuring/early-script';
import { VisitorPlace } from '~/features/menu/visitor-place';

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

    return (
        <html
            className="has-[[data-site-footer]]:bg-primary-200"
            data-scroll-behavior="smooth"
            lang="nl"
        >
            <head>
                <ReportSettings />
                <EarlyScript nonce={nonce} />
                <EarlyPresses nonce={nonce} />
            </head>
            <body>
                <NuqsAdapter>
                    <VisitorPlace>
                        <CartProvider>
                            {children}
                            <MessagePlace />
                            <PlaceBoundary>
                                <CartMessagesPlace />
                            </PlaceBoundary>
                            <PlaceBoundary>
                                <ConsentPlace nonce={nonce} />
                            </PlaceBoundary>
                        </CartProvider>
                    </VisitorPlace>
                </NuqsAdapter>
                <EarlyPressesAnswer />
            </body>
        </html>
    );
}
