import { isProblem } from '@minomarkt/shared/shapes/answers';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import type { SearchParams } from 'nuqs/server';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import { packagesTexts } from '~/content/utilities/packages-page-texts';
import { environment } from '~/environment';
import { readPageFacts, trailOf } from '~/features/dish/page/page-facts';
import {
    BreadcrumbKind,
    breadcrumbNode,
    breadcrumbOf,
    listNode,
    organizationNode,
    packagesMetadata,
    restaurantNode,
    StructuredData,
    websiteNode,
} from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { PackagesScreen } from '~/features/menu/packages/packages-screen';
import { packagesView } from '~/features/menu/packages/packages-selection';
import { routes } from '~/lib/routes';
import { addressOf } from '~/server/content-address';
import { readGlobal, readSite } from '~/server/content/site';
import { readPackagesTitleLanguages } from '~/server/content/title-languages';
import { readMenu, readSettings } from '~/server/shop';

const PackagesPageFields = z.object({
    googleText: z.string().nullable(),
    photoOfPackage: z.string().nullable(),
    question: z.string().nullable(),
    text: z.string().nullable(),
    title: z.string().nullable(),
});

async function readPackagesPage(searchParams: Promise<SearchParams>) {
    const [asked, fields, menu, settings, t, common, locale, { pages }] =
        await Promise.all([
            searchParams,
            readGlobal('packages-page', PackagesPageFields),
            readMenu(),
            readSettings(),
            getTranslations('menu'),
            getTranslations('common'),
            getLocale(),
            getMessages(),
        ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    if (isProblem(settings)) {
        throw new Error(`The settings gave no answer: ${settings.code}`);
    }
    const { city, locality } = settings.company.address;
    const pictured = menu.packages.find(
        ({ id }) => id === fields.photoOfPackage,
    );
    return {
        menu,
        photo: pictured?.squarePhoto ?? pictured?.photo ?? null,
        texts: packagesTexts(fields, pages.packages, {
            name: SHOP_NAME,
            town: (locale === DEFAULT_LOCALE && locality) || city,
        }),
        settings,
        town: settings.company.address,
        view: packagesView(menu, asked, { common, locale, t }),
    };
}

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/pakketten'>): Promise<Metadata> {
    await connection();
    const [{ photo, texts, town, view }, site, titleLanguages, language] =
        await Promise.all([
            readPackagesPage(searchParams),
            readSite(),
            readPackagesTitleLanguages(),
            readInLanguage(),
        ]);
    return packagesMetadata(
        {
            address: routes.packages,
            description: texts.googleText,
            photo,
            title: texts.title,
            titleLanguages,
        },
        {
            ...language,
            place: town,
            site,
            siteAddress: environment.SITE_ADDRESS,
        },
        view.page,
    );
}

export default async function PackagesPage({
    searchParams,
}: PageProps<'/[locale]/pakketten'>) {
    await connection();
    const [{ menu, settings, texts, view }, { homeName, orderPage, shop }, t] =
        await Promise.all([
            readPackagesPage(searchParams),
            readPageFacts(),
            getTranslations('common.package'),
        ]);
    const breadcrumb = breadcrumbOf(
        {
            above: [],
            current: { address: routes.packages, name: t('title') },
            kind: BreadcrumbKind.Page,
        },
        { homeName, orderPage },
    );

    return (
        <main>
            <PackagesScreen
                categories={menu.categories}
                dishes={menu.dishes}
                question={texts.question}
                settings={settings}
                text={texts.text}
                title={texts.title}
                trail={trailOf(breadcrumb)}
                view={view}
            />
            <StructuredData
                address={routes.packages}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    listNode(
                        routes.packages,
                        view.packages.map(({ address, name }) => ({
                            address: addressOf(LinkKind.Package, address),
                            name,
                        })),
                        shop,
                    ),
                    restaurantNode(shop),
                    breadcrumbNode(breadcrumb, shop),
                ]}
            />
        </main>
    );
}
