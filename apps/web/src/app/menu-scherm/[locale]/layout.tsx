import '~/app/globals.css';
import '~/features/menu-designs/screens.css';

import { directionOf, isLocale } from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { PartMessages } from '~/components/part-messages';
import { LETTERS } from '~/fonts/fonts';
import { OtherLetters } from '~/fonts/other-letters';
import { PARTS_OF_EVERY_PAGE, pickParts } from '~/lib/i18n/message-parts';
import { NO_OWN_LINKS } from '~/lib/no-own-links';

export { buildOnlyLocale as generateStaticParams } from '~/lib/build-only';
export const instant = false;

export const metadata: Metadata = {
    formatDetection: NO_OWN_LINKS,
    robots: { follow: false, index: false },
};

export default async function FileLayout({
    children,
    params,
}: LayoutProps<'/menu-scherm/[locale]'>) {
    await connection();
    const { locale } = await params;
    if (!isLocale(locale)) {
        notFound();
    }
    const messages = pickParts(await getMessages(), PARTS_OF_EVERY_PAGE);

    return (
        <html className={LETTERS} dir={directionOf(locale)} lang={locale}>
            <head>
                <OtherLetters locale={locale} />
            </head>
            <body>
                <NextIntlClientProvider messages={messages}>
                    <PartMessages parts={['menuSheets']}>
                        {children}
                    </PartMessages>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
