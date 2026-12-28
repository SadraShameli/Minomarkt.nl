import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';
import { SiteFrame } from '~/components/frame/site-frame';
import { environment } from '~/environment';
import { siteMetadata } from '~/features/findability';
import { readSite } from '~/server/content/site';

export async function generateMetadata(): Promise<Metadata> {
    await connection();
    return siteMetadata({
        site: await readSite(),
        siteAddress: environment.SITE_ADDRESS,
    });
}

export default async function SiteLayout({
    children,
}: {
    children: ReactNode;
}) {
    await connection();
    return (
        <PageBase>
            <SiteFrame>{children}</SiteFrame>
        </PageBase>
    );
}
