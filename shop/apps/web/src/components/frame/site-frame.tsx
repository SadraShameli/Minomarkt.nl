import type { ReactNode } from 'react';

import { SLOTS } from '~/app/(site)/slots';

import { FooterEdgeProvider } from './footer-edge';
import { readFrame } from './frame-data';
import { OrderBar } from './order-bar';
import { PlaceBoundary } from './place-boundary';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { CONTENT_ID, SkipLink } from './skip-link';

export async function SiteFrame({ children }: { children: ReactNode }) {
    const { bar, footer, header } = await readFrame();
    const { newsletterForm: NewsletterForm, orderWindow: OrderWindow } =
        SLOTS;

    return (
        <FooterEdgeProvider>
            <SkipLink />
            <SiteHeader {...header} />
            <div id={CONTENT_ID} tabIndex={-1}>
                {children}
            </div>
            <SiteFooter
                {...footer}
                newsletterForm={
                    NewsletterForm && (
                        <PlaceBoundary>
                            <NewsletterForm />
                        </PlaceBoundary>
                    )
                }
            />
            <OrderBar {...bar} />
            {OrderWindow && (
                <PlaceBoundary>
                    <OrderWindow />
                </PlaceBoundary>
            )}
        </FooterEdgeProvider>
    );
}
