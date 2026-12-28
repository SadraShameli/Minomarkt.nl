import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PartMessages } from '~/components/part-messages';
import { LinkKind } from '~/content/fields/link';
import { DishPage } from '~/features/dish/page/dish-page';
import {
    readDutchAddress,
    readMetadataFacts,
    readPageFacts,
    readShownMenu,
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
import { BUILD_ONLY } from '~/lib/build-only';
import { pathsOfItem } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readPreviewCode } from '~/server/preview';
import { readDishReviews } from '~/server/shop';

async function readShownDish(
    params: PageProps<'/[locale]/gerecht/[dish]'>['params'],
) {
    const address = await readDutchAddress('dishes', (await params).dish);
    const code = await readPreviewCode(LinkKind.Dish, address);
    const menu = await readShownMenu(code);
    const dish =
        menu.dishes.find((placed) => placed.address === address) ?? notFound();
    return { dish, menu };
}

async function readReviewedDish(
    params: PageProps<'/[locale]/gerecht/[dish]'>['params'],
) {
    const shown = await readShownDish(params);
    const answer = await readDishReviews(shown.dish.id);
    return { ...shown, reviews: isProblem(answer) ? [] : answer.reviews };
}

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ dish: BUILD_ONLY }];
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/gerecht/[dish]'>): Promise<Metadata> {
    const [{ dish, menu }, facts] = await Promise.all([
        readShownDish(params),
        readMetadataFacts(),
    ]);
    return dishMetadata(
        { ...dish, paths: pathsOfItem(dish, routes.dish, menu.addresses) },
        facts,
    );
}

export default async function ShownDishPage({
    params,
}: PageProps<'/[locale]/gerecht/[dish]'>) {
    const [{ dish, menu, reviews }, { homeName, orderPage, privacyUrl, shop }] =
        await Promise.all([readReviewedDish(params), readPageFacts()]);
    const address = routes.dish(dish);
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
                    dish={dish}
                    menu={menu}
                    orderUrl={orderPage.address}
                    privacyUrl={privacyUrl}
                    reviews={reviews}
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
