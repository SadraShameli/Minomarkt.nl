import type { Metadata } from 'next';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import { LinkKind } from '~/content/fields/link';
import { PackagePage } from '~/features/dish/page/package-page';
import {
    answered,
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
import { addressOf } from '~/server/content-address';
import { readPreviewCode } from '~/server/preview';
import { readMenu, readPackage } from '~/server/shop';

interface PackageAddress {
    readonly params: Promise<{ readonly package: string }>;
}

async function readShownPackage(params: PackageAddress['params']) {
    const address = (await params).package;
    const code = await readPreviewCode(LinkKind.Package, address);
    const page = answered(await readPackage(address, code));
    return {
        address: addressOf(LinkKind.Package, address),
        dishes: page.dishes,
        offered: page.package,
        related: page.related,
    };
}

export async function generateMetadata({
    params,
}: PackageAddress): Promise<Metadata> {
    const [{ address, dishes, offered }, facts] = await Promise.all([
        readShownPackage(params),
        readMetadataFacts(),
    ]);
    return packageMetadata({ ...offered, address }, dishes, facts);
}

export default async function ShownPackagePage({ params }: PackageAddress) {
    const [
        { address, dishes, offered, related },
        menuAnswer,
        { orderPage, shop },
    ] = await Promise.all([
        readShownPackage(params),
        readMenu(),
        readPageFacts(),
    ]);
    const menu = answered(menuAnswer);
    const breadcrumb = breadcrumbOf(
        {
            current: { address, name: offered.name },
            kind: BreadcrumbKind.Package,
            packagesPage: { address: PACKAGES_PAGE, name: 'Pakketten' },
        },
        orderPage,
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
                    breadcrumbNode(breadcrumb, shop.siteAddress),
                ]}
            />
        </main>
    );
}
