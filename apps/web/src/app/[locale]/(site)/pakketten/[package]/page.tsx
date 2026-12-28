import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { PartMessages } from '~/components/part-messages';
import { LinkKind } from '~/content/fields/link';
import { PackagePage } from '~/features/dish/page/package-page';
import {
    readDutchAddress,
    readMetadataFacts,
    readPageFacts,
    readShownMenu,
    trailOf,
} from '~/features/dish/page/page-facts';
import { LONGEST_ROW } from '~/features/dish/page/related';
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
import { BUILD_ONLY } from '~/lib/build-only';
import { pathsOfItem } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readPreviewCode } from '~/server/preview';

async function readShownPackage(
    params: PageProps<'/[locale]/pakketten/[package]'>['params'],
) {
    const address = await readDutchAddress('packages', (await params).package);
    const code = await readPreviewCode(LinkKind.Package, address);
    const menu = await readShownMenu(code);
    const offered =
        menu.packages.find((placed) => placed.address === address) ??
        notFound();
    return { menu, offered };
}

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ package: BUILD_ONLY }];
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/pakketten/[package]'>): Promise<Metadata> {
    const [{ menu, offered }, facts] = await Promise.all([
        readShownPackage(params),
        readMetadataFacts(),
    ]);
    return packageMetadata(
        {
            ...offered,
            paths: pathsOfItem(offered, routes.package, menu.addresses),
        },
        menu.dishes,
        facts,
    );
}

export default async function ShownPackagePage({
    params,
}: PageProps<'/[locale]/pakketten/[package]'>) {
    const [{ menu, offered }, { homeName, orderPage, shop }, t] =
        await Promise.all([
            readShownPackage(params),
            readPageFacts(),
            getTranslations('common.package'),
        ]);
    const address = routes.package(offered);
    const { categories, dishes, packages } = menu;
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
            <PartMessages parts={['dish']}>
                <PackagePage
                    categories={categories}
                    dishes={dishes}
                    more={packages
                        .filter(({ id }) => id !== offered.id)
                        .slice(0, LONGEST_ROW)}
                    offered={offered}
                    orderUrl={orderPage.address}
                    settings={shop.settings}
                    trail={trailOf(breadcrumb)}
                />
            </PartMessages>
            <StructuredData
                address={address}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    packageNode(
                        {
                            address,
                            categories,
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
