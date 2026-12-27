import { isLocale } from '@minomarkt/shared/values/locale';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { PageBase } from '~/components/frame/page-base';
import { SiteFrame } from '~/components/frame/site-frame';
import { buildOnlyLocale } from '~/lib/build-only';
import { openDrafts } from '~/server/drafts';

export const generateStaticParams = buildOnlyLocale;
export const instant = false;

export default async function PreviewLayout({
    children,
    params,
}: LayoutProps<'/voorbeeld/[locale]'>) {
    await connection();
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
