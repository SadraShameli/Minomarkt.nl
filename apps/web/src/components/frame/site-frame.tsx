import type { ReactNode } from 'react';

import { OrderWindowPlace } from '~/features/dish';

import { ChosenPages } from './chosen-pages';
import { FooterEdgeProvider } from './footer-edge';
import { readFrame } from './frame-data';
import { OrderBar } from './order-bar';
import { PageFooter } from './page-footer';
import { PlaceBoundary } from './place-boundary';
import { SiteHeader } from './site-header';
import { CONTENT_ID, SkipLink } from './skip-link';

const LEAVING_FADE =
    'transition-opacity duration-380 in-data-leaving:opacity-50 in-data-leaving:delay-100 in-data-leaving:duration-180';

export async function SiteFrame({ children }: { children: ReactNode }) {
    const { bar, header, pages } = await readFrame();

    return (
        <ChosenPages addresses={pages}>
            <FooterEdgeProvider>
                <SkipLink />
                <SiteHeader {...header} />
                <div className={LEAVING_FADE} id={CONTENT_ID} tabIndex={-1}>
                    {children}
                </div>
                <PageFooter />
                <OrderBar {...bar} />
                <PlaceBoundary>
                    <OrderWindowPlace />
                </PlaceBoundary>
            </FooterEdgeProvider>
        </ChosenPages>
    );
}
