import type { Metadata } from 'next';

import { LinkKind } from '~/content/fields/link';
import { DishPage } from '~/features/dish/page/dish-page';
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
    dishMetadata,
    dishNode,
    DishTags,
    organizationNode,
    restaurantNode,
    StructuredData,
    websiteNode,
} from '~/features/findability';
import { addressOf } from '~/server/content-address';
import { readPreviewCode } from '~/server/preview';
import { readDish, readMenu } from '~/server/shop';

type DishAddress = PageProps<'/product/[dish]'>;

async function readShownDish(params: DishAddress['params']) {
    const address = (await params).dish;
    const code = await readPreviewCode(LinkKind.Dish, address);
    return {
        address: addressOf(LinkKind.Dish, address),
        page: answered(await readDish(address, code)),
    };
}

export function generateStaticParams(): Awaited<DishAddress['params']>[] {
    return [];
}

export async function generateMetadata({
    params,
}: DishAddress): Promise<Metadata> {
    const [{ address, page }, facts] = await Promise.all([
        readShownDish(params),
        readMetadataFacts(),
    ]);
    return dishMetadata({ ...page.dish, address }, facts);
}

export default async function ShownDishPage({ params }: DishAddress) {
    const { address, page } = await readShownDish(params);
    const [menuAnswer, { orderPage, privacyUrl, shop }] = await Promise.all([
        readMenu(),
        readPageFacts(),
    ]);
    const menu = answered(menuAnswer);
    const { dish, reviews } = page;
    const firstCategory = menu.categories.find(
        ({ id }) => id === dish.categoryIds[0],
    );
    const breadcrumb = breadcrumbOf(
        {
            current: { address, name: dish.name },
            firstCategory: firstCategory
                ? {
                      address: addressOf(
                          LinkKind.Category,
                          firstCategory.address,
                      ),
                      name: firstCategory.name,
                  }
                : null,
            kind: BreadcrumbKind.Dish,
        },
        orderPage,
    );

    return (
        <main>
            <DishTags dish={dish} />
            <DishPage
                menu={menu}
                orderUrl={orderPage.address}
                page={page}
                privacyUrl={privacyUrl}
                settings={shop.settings}
                trail={trailOf(breadcrumb)}
            />
            <StructuredData
                address={address}
                nodes={[
                    organizationNode(shop),
                    websiteNode(shop),
                    dishNode(
                        {
                            address,
                            categories: menu.categories,
                            dish,
                            reviews,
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
