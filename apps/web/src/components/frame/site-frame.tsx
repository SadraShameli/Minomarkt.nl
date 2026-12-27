import type { ReactNode } from 'react';

import { SLOTS } from '~/app/(site)/slots';

import { ChosenPages } from './chosen-pages';
import { FooterEdgeProvider } from './footer-edge';
import { readFrame } from './frame-data';
import { OrderBar } from './order-bar';
import { PageFooter } from './page-footer';
import { PlaceBoundary } from './place-boundary';
import { SiteHeader } from './site-header';
import { CONTENT_ID, SkipLink } from './skip-link';

export async function SiteFrame({ children }: { children: ReactNode }) {
    const { bar, header, pages } = await readFrame();
    const { orderWindow: OrderWindow } = SLOTS;

    return (
        <ChosenPages addresses={pages}>
            <FooterEdgeProvider>
                <SkipLink />
                <SiteHeader {...header} />
                <div id={CONTENT_ID} tabIndex={-1}>
                    {children}
                </div>
                <PageFooter />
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
