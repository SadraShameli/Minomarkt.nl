import { isLocale } from '@minomarkt/shared/values/locale';
import { notFound } from 'next/navigation';

import { PageBase } from '~/components/frame/page-base';
import { SiteFrame } from '~/components/frame/site-frame';
import { openDrafts } from '~/server/drafts';

export default async function PreviewLayout({
    children,
    params,
}: LayoutProps<'/voorbeeld/[locale]'>) {
    const { locale } = await params;
    if (!isLocale(locale)) {
        notFound();
    }
    await openDrafts();
    return (
        <PageBase>
            <SiteFrame>{children}</SiteFrame>
        </PageBase>
    );
}
