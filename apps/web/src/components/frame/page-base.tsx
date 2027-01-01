import '~/app/globals.css';

import { DirectionProvider } from '@base-ui/react/direction-provider';
import { directionOf } from '@minomarkt/shared/values/locale';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

import { MessagesPlace } from '~/components/messages/messages-place';
import { FIRST_PANEL_COLOR } from '~/components/page/panels';
import { PhotoScripts } from '~/components/photo/photo-scripts';
import { CartMessagesPlace } from '~/features/cart/cart-messages-place';
import { CartPlace } from '~/features/cart/cart-place';
import { ConsentPlace } from '~/features/consent/consent-place';
import { RecorderPlace } from '~/features/error-reports/recorder-place';
import { EarlyScript } from '~/features/measuring/early-script';
import { VisitorPlace } from '~/features/menu/visitor-place';
import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';
import { PARTS_OF_EVERY_PAGE, pickParts } from '~/lib/i18n/message-parts';
import { MovingProvider } from '~/lib/moving';
import { QueryProvider } from '~/lib/query/query-provider';
import { cn } from '~/lib/utils';

import { EarlyPressesAnswer } from './early-presses';
import { HoldFaults } from './hold-faults';
import { PlaceBoundary } from './place-boundary';
import { PressScript } from './press-script';

export async function PageBase({
    children,
    nonce,
}: {
    children: ReactNode;
    nonce?: string | undefined;
}) {
    const locale = await getLocale();
    const direction = directionOf(locale);
    const messages = pickParts(await getMessages(), PARTS_OF_EVERY_PAGE);

    return (
        <html
            className={cn(
                LETTERS,
                'overflow-x-hidden overflow-y-scroll has-[[data-site-footer]]:bg-primary-200',
            )}
            data-scroll-behavior="smooth"
            dir={direction}
            lang={locale}
        >
            <head>
                <OtherLetters locale={locale} />
                <EarlyScript nonce={nonce} />
                <PressScript nonce={nonce} />
                <PhotoScripts nonce={nonce} />
            </head>
            <body className={cn('overflow-x-visible', FIRST_PANEL_COLOR)}>
                <NextIntlClientProvider messages={messages}>
                    <HoldFaults />
                    <DirectionProvider direction={direction}>
                        <MovingProvider>
                            <QueryProvider>
                                <VisitorPlace>
                                    <CartPlace>
                                        {children}
                                        <MessagesPlace />
                                        <PlaceBoundary>
                                            <CartMessagesPlace />
                                        </PlaceBoundary>
                                        <PlaceBoundary>
                                            <ConsentPlace nonce={nonce} />
                                        </PlaceBoundary>
                                    </CartPlace>
                                </VisitorPlace>
                            </QueryProvider>
                        </MovingProvider>
                    </DirectionProvider>
                </NextIntlClientProvider>
                <EarlyPressesAnswer />
                <RecorderPlace />
            </body>
        </html>
    );
}
