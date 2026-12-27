import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';
import { SiteFrame } from '~/components/frame/site-frame';
import { environment } from '~/environment';
import { siteMetadata } from '~/features/findability';
import { buildOnlyLocale } from '~/lib/build-only';
import { readSite } from '~/server/content/site';

export const generateStaticParams = buildOnlyLocale;
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    return siteMetadata({
        site: await readSite(),
        siteAddress: environment.SITE_ADDRESS,
    });
}

export default function SiteLayout({ children }: { children: ReactNode }) {
    return (
        <PageBase>
            <SiteFrame>{children}</SiteFrame>
        </PageBase>
    );
}
