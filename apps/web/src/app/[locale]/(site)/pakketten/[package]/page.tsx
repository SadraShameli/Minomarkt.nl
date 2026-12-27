import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LinkKind } from '~/content/fields/link';
import { PackagePage } from '~/features/dish/page/package-page';
import {
    answered,
    readDutchAddress,
    readMetadataFacts,
    readPageFacts,
    trailOf,
} from '~/features/dish/page/page-facts';
import {
    BreadcrumbKind,
    breadcrumbNode,
    breadcrumbOf,
    organizationNode,
    packageMetadata,
    packageNode,
    restaurantNode,
    StructuredData,
    websiteNode,
} from '~/features/findability';
import { pathsOfItem } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readPreviewCode } from '~/server/preview';
import { readMenu, readPackage } from '~/server/shop';

async function readShownPackage(
    params: PageProps<'/[locale]/pakketten/[package]'>['params'],
) {
    const address = await readDutchAddress(
        'packages',
        (await params).package,
    );
    const code = await readPreviewCode(LinkKind.Package, address);
    const page = answered(await readPackage(address, code));
    return {
        address: routes.package(page.package),
        dishes: page.dishes,
        offered: page.package,
        related: page.related,
    };
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/pakketten/[package]'>): Promise<Metadata> {
    const [{ dishes, offered }, menu, facts] = await Promise.all([
        readShownPackage(params),
        readMenu(),
        readMetadataFacts(),
    ]);
    const { addresses } = answered(menu);
    return packageMetadata(
        { ...offered, paths: pathsOfItem(offered, routes.package, addresses) },
        dishes,
        facts,
    );
}

export default async function ShownPackagePage({
    params,
}: PageProps<'/[locale]/pakketten/[package]'>) {
    const [
        { address, dishes, offered, related },
        menuAnswer,
        { homeName, orderPage, shop },
        t,
    ] = await Promise.all([
        readShownPackage(params),
        readMenu(),
        readPageFacts(),
        getTranslations('common.package'),
    ]);
    const menu = answered(menuAnswer);
    const breadcrumb = breadcrumbOf(
        {
            current: { address, name: offered.name },
            kind: BreadcrumbKind.Package,
            packagesPage: { address: routes.packages, name: t('title') },
        },
        { homeName, orderPage },
    );

    return (
        <main>
            <PackagePage
                categories={menu.categories}
                dishes={dishes}
                more={related}
                moreDishes={menu.dishes}
                offered={offered}
                settings={shop.settings}
                trail={trailOf(breadcrumb)}
            />
            <StructuredData
                address={address}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    packageNode(
                        {
                            address,
                            categories: menu.categories,
                            dishes,
                            shownPackage: offered,
                        },
                        shop,
                    ),
                    restaurantNode(shop),
                    breadcrumbNode(breadcrumb, shop),
                ]}
            />
        </main>
    );
}
