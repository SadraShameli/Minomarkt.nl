import type { Id } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import { Panel, PanelTone } from '~/components/page/panels';
import { LinkKind } from '~/content/fields/link';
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
import { RowTitle } from '~/features/menu/row-title';
import { unbroken } from '~/lib/unbroken';
import type { ContentBlock } from '~/server/content';
import { addressOf } from '~/server/content-address';
import { anchorsOf } from '~/views/anchors';
import { ShopItemIds, Words } from '~/views/parts/block-values';
import { DrawingList, PartValues } from '~/views/parts/drawing-list';
import { Blocks } from '~/views/render-blocks';
import type { PageContent, SearchParams } from '~/views/types';

interface OrderPageProps {
    readonly page: PageContent;
    readonly path: string;
    readonly place: CataloguePlace | null;
    readonly placeTexts: PlaceTexts | null;
    readonly searchParams: SearchParams;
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
const Facts = z.object({ parts: PartValues, title: Words });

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
    const placed = [hero, overview, packages, facts];
    const rest = page.blocks.filter((block) => !placed.includes(block));
    const anchors = anchorsOf(page);
    const { about, firstCategoryIds } = overviewOf(overview);
    const offered = packages && Packages.parse(packages);
    const told = facts && Facts.parse(facts);
    const catalogue = await readCatalogue({
        asked: await searchParams,
        firstCategoryIds,
        path,
        place,
    });
    const { shop } = await readPageFacts();
    const address = pathOfList(catalogue.selection.place, catalogue.book);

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
                title={(hero && Hero.parse(hero).title) || page.title}
            >
                {facts && told && told.parts.length > 0 && (
                    <Panel id={anchors.get(facts.id)} tone={PanelTone.Light}>
                        <RowTitle>{told.title}</RowTitle>
                        <DrawingList parts={told.parts} />
                    </Panel>
                )}
                {rest.length > 0 && (
                    <Panel className="not-has-[[data-slot=block]:not(:empty)]:hidden">
                        <Blocks
                            blocks={rest}
                            className="desktop:gap-[88px]"
                            page={page}
                            searchParams={searchParams}
                        />
                    </Panel>
                )}
            </CatalogueScreen>
            <StructuredData
                address={address}
                nodes={[
                    listNode(
                        address,
                        catalogue.slice.dishes.map((dish) => ({
                            address: addressOf(LinkKind.Dish, dish.address),
                            name: dish.name,
                        })),
                        shop,
                    ),
                    restaurantNode(shop),
                    breadcrumbNode(
                        catalogueBreadcrumb(catalogue, placeTexts?.title),
                        shop.siteAddress,
                    ),
                ]}
            />
        </>
    );
}
