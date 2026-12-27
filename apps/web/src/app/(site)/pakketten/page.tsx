import { isProblem } from '@minomarkt/shared/shapes/answers';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import * as z from 'zod';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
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
import type { AskedParameters } from '~/features/menu/catalogue/selection';
import { PackagesScreen } from '~/features/menu/packages/packages-screen';
import { packagesView } from '~/features/menu/packages/packages-selection';
import { readGlobal, readSite } from '~/server/content';
import { addressOf } from '~/server/content-address';
import { readMenu, readSettings } from '~/server/shop';

interface PackagesPageProps {
    readonly searchParams: Promise<AskedParameters>;
}

const PackagesPageFields = z.object({
    googleText: z.string().nullable(),
    photoOfPackage: z.string().nullable(),
    text: z.string().nullable(),
    title: z.string().nullable(),
});

async function readPackagesPage(searchParams: Promise<AskedParameters>) {
    const [asked, fields, menu, settings] = await Promise.all([
        searchParams,
        readGlobal('packages-page', PackagesPageFields),
        readMenu(),
        readSettings(),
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
        texts: packagesTexts(fields, {
            name: SHOP_NAME,
            town: locality || city,
        }),
        town: settings.company.address,
        view: packagesView(menu, asked),
    };
}

export async function generateMetadata({
    searchParams,
}: PackagesPageProps): Promise<Metadata> {
    await connection();
    const [{ photo, texts, town, view }, site] = await Promise.all([
        readPackagesPage(searchParams),
        readSite(),
    ]);
    return packagesMetadata(
        {
            address: PACKAGES_PAGE,
            description: texts.googleText,
            photo,
            title: texts.title,
        },
        {
            place: town,
            site,
            siteAddress: environment.SITE_ADDRESS,
        },
        view.page,
    );
}

export default async function PackagesPage({
    searchParams,
}: PackagesPageProps) {
    await connection();
    const [{ menu, photo, texts, view }, { orderPage, shop }] =
        await Promise.all([readPackagesPage(searchParams), readPageFacts()]);
    const breadcrumb = breadcrumbOf(
        {
            above: [],
            current: { address: PACKAGES_PAGE, name: 'Pakketten' },
            kind: BreadcrumbKind.Page,
        },
        orderPage,
    );

    return (
        <main>
            <PackagesScreen
                dishes={menu.dishes}
                photo={photo}
                text={texts.text}
                title={texts.title}
                trail={trailOf(breadcrumb)}
                view={view}
            />
            <StructuredData
                address={PACKAGES_PAGE}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    listNode(
                        PACKAGES_PAGE,
                        view.packages.map(({ address, name }) => ({
                            address: addressOf(LinkKind.Package, address),
                            name,
                        })),
                        shop,
                    ),
                    restaurantNode(shop),
                    breadcrumbNode(breadcrumb, shop.siteAddress),
                ]}
            />
        </main>
    );
}
