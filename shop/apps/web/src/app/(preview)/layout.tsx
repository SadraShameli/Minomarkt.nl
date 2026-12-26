import type { ReactNode } from 'react';

import { PageBase } from '~/components/frame/page-base';
import { SiteFrame } from '~/components/frame/site-frame';
import { openDrafts } from '~/server/drafts';

export default async function PreviewLayout({
    children,
}: {
    readonly children: ReactNode;
}) {
    await openDrafts();
    return (
        <PageBase>
            <SiteFrame>{children}</SiteFrame>
        </PageBase>
    );
}
