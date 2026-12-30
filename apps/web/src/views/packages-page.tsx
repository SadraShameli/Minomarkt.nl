import { isProblem } from '@minomarkt/shared/shapes/answers';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import type { Metadata } from 'next';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';
import * as z from 'zod';

import { PartMessages } from '~/components/part-messages';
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
import { packagesBase } from '~/features/menu/packages/packages-base';
import { PackagesScreen } from '~/features/menu/packages/packages-screen';
import { packagesView } from '~/features/menu/packages/packages-view';
import { searchOf } from '~/lib/list-question';
import { routes } from '~/lib/routes';
import { readGlobal, readSite } from '~/server/content/site';
import { readFixedTitleLanguages } from '~/server/content/title-languages';
import { readMenu, readSettings } from '~/server/shop';

const PackagesPageFields = z.object({
    googleText: z.string().nullable(),
    photoOfPackage: z.string().nullable(),
    question: z.string().nullable(),
    text: z.string().nullable(),
    title: z.string().nullable(),
});

async function readPackagesPage(searchParams: Promise<SearchParams>) {
    const [asked, fields, menu, settings, t, common, kinds, locale, { pages }] =
        await Promise.all([
            searchParams,
            readGlobal('packages-page', PackagesPageFields),
            readMenu(),
            readSettings(),
            getTranslations('menu'),
            getTranslations('common'),
            getTranslations('dish.kinds'),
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
    const base = packagesBase(menu, { kinds, locale, t });
    return {
        base,
        photo: pictured?.squarePhoto ?? pictured?.photo ?? null,
        texts: packagesTexts(fields, pages.packages, {
            name: SHOP_NAME,
            town: (locale === DEFAULT_LOCALE && locality) || city,
        }),
        settings,
        town: settings.company.address,
        search: searchOf(asked),
        view: packagesView(base, asked, { common, t }),
    };
}

export async function describePackages(
    searchParams: Promise<SearchParams>,
): Promise<Metadata> {
    const [{ photo, texts, town, view }, site, titleLanguages, language] =
        await Promise.all([
            readPackagesPage(searchParams),
            readSite(),
            readFixedTitleLanguages('packages-page'),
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

export async function PackagesPage({
    searchParams,
}: {
    readonly searchParams: Promise<SearchParams>;
}) {
    const [
        { base, search, settings, texts, view },
        { homeName, orderPage, shop },
        t,
    ] = await Promise.all([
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
            <PartMessages parts={['menu']}>
                <PackagesScreen
                    base={base}
                    question={texts.question}
                    search={search}
                    settings={settings}
                    text={texts.text}
                    title={texts.title}
                    trail={trailOf(breadcrumb)}
                />
            </PartMessages>
            <StructuredData
                address={routes.packages}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    listNode(
                        routes.packages,
                        view.packages.map((offered) => ({
                            address: routes.package(offered),
                            name: offered.name,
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
