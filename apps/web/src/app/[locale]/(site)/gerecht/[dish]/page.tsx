import type { Metadata } from 'next';

import { PartMessages } from '~/components/part-messages';
import { LinkKind } from '~/content/fields/link';
import { DishPage } from '~/features/dish/page/dish-page';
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
    dishMetadata,
    dishNode,
    DishTags,
    organizationNode,
    restaurantNode,
    StructuredData,
    websiteNode,
} from '~/features/findability';
import { pathsOfItem } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readPreviewCode } from '~/server/preview';
import { readDish, readMenu } from '~/server/shop';

async function readShownDish(
    params: PageProps<'/[locale]/product/[dish]'>['params'],
) {
    const address = await readDutchAddress('dishes', (await params).dish);
    const code = await readPreviewCode(LinkKind.Dish, address);
    const page = answered(await readDish(address, code));
    return { address: routes.dish(page.dish), page };
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/product/[dish]'>): Promise<Metadata> {
    const [{ page }, menu, facts] = await Promise.all([
        readShownDish(params),
        readMenu(),
        readMetadataFacts(),
    ]);
    const { addresses } = answered(menu);
    return dishMetadata(
        {
            ...page.dish,
            paths: pathsOfItem(page.dish, routes.dish, addresses),
        },
        facts,
    );
}

export default async function ShownDishPage({
    params,
}: PageProps<'/[locale]/product/[dish]'>) {
    const [
        { address, page },
        menuAnswer,
        { homeName, orderPage, privacyUrl, shop },
    ] = await Promise.all([readShownDish(params), readMenu(), readPageFacts()]);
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
                      address: routes.category(firstCategory),
                      name: firstCategory.name,
                  }
                : null,
            kind: BreadcrumbKind.Dish,
        },
        { homeName, orderPage },
    );

    return (
        <main>
            <DishTags dish={dish} />
            <PartMessages parts={['dish']}>
                <DishPage
                    menu={menu}
                    orderUrl={orderPage.address}
                    page={page}
                    privacyUrl={privacyUrl}
                    settings={shop.settings}
                    trail={trailOf(breadcrumb)}
                />
            </PartMessages>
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
                    breadcrumbNode(breadcrumb, shop),
                ]}
            />
        </main>
    );
}
