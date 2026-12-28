import type { Id } from '@minomarkt/shared/shapes/basics';
import type { SearchParams } from 'nuqs/server';
import * as z from 'zod';

import { PanelTone } from '~/components/page/panels';
import { readPageFacts } from '~/features/dish/page/page-facts';
import {
    breadcrumbNode,
    listNode,
    restaurantNode,
    StructuredData,
} from '~/features/findability';
import {
    CatalogueScreen,
    type PlaceTexts,
} from '~/features/menu/catalogue/catalogue-screen';
import {
    catalogueBreadcrumb,
    pathOfList,
} from '~/features/menu/catalogue/catalogue-trail';
import { readCatalogue } from '~/features/menu/catalogue/read-catalogue';
import type { CataloguePlace } from '~/features/menu/catalogue/selection';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import type { ContentBlock } from '~/server/content-view';
import { anchorsOf } from '~/views/anchors';
import { MenuFacts } from '~/views/menu/menu-facts';
import { ShopItemIds, Words } from '~/views/parts/block-values';
import { RestPanel } from '~/views/parts/rest-panel';
import type { BlocksView, PageContent } from '~/views/types';

interface OrderPageProps {
    readonly Blocks: BlocksView;
    readonly page: PageContent;
    readonly path: string;
    readonly place: CataloguePlace | null;
    readonly placeTexts: PlaceTexts | null;
    readonly searchParams: Promise<SearchParams>;
}

const PARAGRAPHS = /\n\s*\n/u;

const Hero = z.object({ title: Words });
const Overview = z.object({
    firstCategories: ShopItemIds,
    showsText: z.boolean().nullish(),
    text: Words,
    title: Words,
});
const Packages = z.object({ packages: ShopItemIds, title: Words });

function firstOf(
    { blocks }: PageContent,
    slug: string,
): ContentBlock | undefined {
    return blocks.find(({ blockType }) => blockType === slug);
}

function overviewOf(block: ContentBlock | undefined) {
    const values = block && Overview.parse(block);
    const firstCategoryIds: readonly Id[] = values?.firstCategories ?? [];
    const isShown =
        values !== undefined &&
        values.showsText !== false &&
        values.text !== '';
    return {
        about: isShown
            ? {
                  text: values.text.split(PARAGRAPHS).map((part) => (
                      <p className="whitespace-pre-line" key={part}>
                          {unbroken(part)}
                      </p>
                  )),
                  title: values.title,
              }
            : null,
        firstCategoryIds,
    };
}

export async function OrderPage({
    Blocks,
    page,
    path,
    place,
    placeTexts,
    searchParams,
}: OrderPageProps) {
    const hero = firstOf(page, 'hero-header-compact');
    const overview = firstOf(page, 'product-overview');
    const packages = firstOf(page, 'bundle');
    const facts = firstOf(page, 'split-icon');
    const placed = new Set([hero, overview, packages, facts]);
    const rest = page.blocks.filter((block) => !placed.has(block));
    const anchors = anchorsOf(page);
    const heroTitle = hero === undefined ? '' : Hero.parse(hero).title;
    const { about, firstCategoryIds } = overviewOf(overview);
    const offered = packages && Packages.parse(packages);
    const [catalogue, { shop }] = await Promise.all([
        searchParams.then((asked) =>
            readCatalogue({ asked, firstCategoryIds, path, place }),
        ),
        readPageFacts(),
    ]);
    const {
        base: { book, groups },
        view: { dishes, selection },
    } = catalogue;
    const address = pathOfList(selection.place, book);

    return (
        <>
            <CatalogueScreen
                catalogue={catalogue}
                overview={about}
                packages={
                    packages && offered
                        ? {
                              anchor: anchors.get(packages.id),
                              ids: offered.packages,
                              title: offered.title,
                          }
                        : null
                }
                placeTexts={placeTexts}
                title={heroTitle || page.title}
            >
                {facts && (
                    <MenuFacts
                        block={facts}
                        id={anchors.get(facts.id)}
                        tone={PanelTone.Light}
                    />
                )}
                <RestPanel
                    Blocks={Blocks}
                    blocks={rest}
                    page={page}
                    searchParams={searchParams}
                />
            </CatalogueScreen>
            <StructuredData
                address={address}
                nodes={[
                    listNode(
                        address,
                        dishes.map(({ dish }) => ({
                            address: routes.dish(dish),
                            name: dish.name,
                        })),
                        shop,
                    ),
                    restaurantNode(shop),
                    breadcrumbNode(
                        catalogueBreadcrumb(
                            { ...catalogue, book, groups, selection },
                            placeTexts?.title,
                        ),
                        shop,
                    ),
                ]}
            />
        </>
    );
}
