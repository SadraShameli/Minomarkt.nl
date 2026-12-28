import type { ReactNode } from 'react';

import { OrderWindowPlace } from '~/features/dish';

import { ChosenPages } from './chosen-pages';
import { readFrame } from './frame-data';
import { OrderBar } from './order-bar';
import { PageFooter } from './page-footer';
import { PlaceBoundary } from './place-boundary';
import { SiteHeader } from './site-header';
import { CONTENT_ID, SkipLink } from './skip-link';

export async function SiteFrame({ children }: { children: ReactNode }) {
    const { bar, header, pages } = await readFrame();

    return (
        <ChosenPages addresses={pages}>
                <SkipLink />
                <SiteHeader {...header} />
                <OrderBar {...bar} />
                <div className="fades-inside" id={CONTENT_ID} tabIndex={-1}>
                    {children}
                </div>
                <PageFooter />
                <PlaceBoundary>
                    <OrderWindowPlace />
                </PlaceBoundary>
        </ChosenPages>
    );
}
