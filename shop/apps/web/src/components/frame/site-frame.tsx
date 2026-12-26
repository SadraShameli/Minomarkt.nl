import type { ReactNode } from 'react';

import { SLOTS } from '~/app/(site)/slots';

import { ChosenPages } from './chosen-pages';
import { FooterEdgeProvider } from './footer-edge';
import { readFrame } from './frame-data';
import { OrderBar } from './order-bar';
import { FaultBoundary, PlaceBoundary } from './place-boundary';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { CONTENT_ID, SkipLink } from './skip-link';

export async function SiteFrame({ children }: { children: ReactNode }) {
    const { bar, footer, header, pages } = await readFrame();
    const { newsletterForm: NewsletterForm, orderWindow: OrderWindow } =
        SLOTS;

    return (
        <ChosenPages addresses={pages}>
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
                            <FaultBoundary>
                                <NewsletterForm />
                            </FaultBoundary>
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
        </ChosenPages>
    );
}
