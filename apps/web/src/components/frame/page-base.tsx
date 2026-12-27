import '~/app/globals.css';

import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ReactNode } from 'react';

import { MessagePlace } from '~/components/messages';
import { CartProvider } from '~/features/cart';
import { CartMessagesPlace } from '~/features/cart/cart-messages-place';
import { ConsentPlace } from '~/features/consent/consent-place';
import { EarlyScript } from '~/features/measuring/early-script';
import { VisitorPlace } from '~/features/menu/visitor-place';
import { LETTERS } from '~/fonts/fonts';
import { cn } from '~/lib/utils';

import { EarlyPresses, EarlyPressesAnswer } from './early-presses';
import { PlaceBoundary } from './place-boundary';

export function PageBase({
    children,
    nonce,
}: {
    children: ReactNode;
    nonce?: string;
}) {
    return (
        <html
            className={cn(LETTERS, 'has-[[data-site-footer]]:bg-primary-200')}
            data-scroll-behavior="smooth"
            lang="nl"
        >
            <head>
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
