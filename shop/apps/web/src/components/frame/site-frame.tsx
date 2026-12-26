import type { ReactNode } from 'react';

import { SLOTS } from '~/app/(site)/slots';

import { FooterEdgeProvider } from './footer-edge';
import { readFrame } from './frame-data';
import { OrderBar } from './order-bar';
import { PlaceBoundary } from './place-boundary';
import { SiteFooter } from './site-footer';

export async function SiteFrame({ children }: { children: ReactNode }) {
    const { bar, footer } = await readFrame();
    const { newsletterForm: NewsletterForm, orderWindow: OrderWindow } =
        SLOTS;

    return (
        <FooterEdgeProvider>
            <div id="content" tabIndex={-1}>
                {children}
            </div>
            <PlaceBoundary>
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
            </PlaceBoundary>
            <PlaceBoundary>
                <OrderBar {...bar} />
            </PlaceBoundary>
            {OrderWindow && (
                <PlaceBoundary>
                    <OrderWindow />
                </PlaceBoundary>
            )}
        </FooterEdgeProvider>
    );
}
