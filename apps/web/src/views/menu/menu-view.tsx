import { isProblem } from '@minomarkt/shared/shapes/answers';

import { MenuBook } from '~/blocks/menu-book/menu-book';
import { MENU_BOOK } from '~/blocks/menu-book/menu-settings';
import { Panels, PanelTone } from '~/components/page/panels';
import type { ContentBlock } from '~/server/content-view';
import { readMenu } from '~/server/shop';
import { anchorsOf } from '~/views/anchors';
import { BlockBoundary } from '~/views/block-boundary';
import { ShopItemIds } from '~/views/parts/block-values';
import { dishPhotos } from '~/views/parts/dish-photos';
import { openingOf } from '~/views/parts/opening-of';
import { firstBlock, otherBlocks } from '~/views/parts/page-blocks';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { Rest } from '~/views/parts/rest';
import { BlockPlace, type ViewProps } from '~/views/types';

import { MenuFacts } from './menu-facts';
import { MenuOpening } from './menu-opening';
import { MenuOrder } from './menu-order';

const PHOTOS_IN_OPENING = 3;
const PHOTOS_AT_ORDER = 2;

export async function MenuView({ page, searchParams }: ViewProps) {
    const { blocks } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const book = firstBlock(blocks, MENU_BOOK);
    const order = firstBlock(blocks, 'split-content');
    const facts = firstBlock(blocks, 'split-icon');
    const [menu, breadcrumb] = await Promise.all([
        readMenu(),
        readPageBreadcrumb(page),
    ]);
    const anchors = anchorsOf(page);
    const photosOf = (block: ContentBlock | null, most: number) =>
        dishPhotos(
            ShopItemIds.parse(block?.dishes),
            isProblem(menu) ? [] : menu.dishes,
            most,
        );

    return (
        <Panels>
            <MenuOpening
                opening={openingOf(hero, page)}
                photos={photosOf(hero, PHOTOS_IN_OPENING)}
                trail={trailOf(breadcrumb)}
            />
            {book && (
                <BlockBoundary name={MENU_BOOK}>
                    <MenuBook
                        block={book}
                        page={page}
                        place={BlockPlace.Whole}
                        searchParams={searchParams}
                    />
                </BlockBoundary>
            )}
            {order && (
                <MenuOrder
                    block={order}
                    id={anchors.get(order.id)}
                    photos={photosOf(order, PHOTOS_AT_ORDER)}
                />
            )}
            {facts && <MenuFacts block={facts} id={anchors.get(facts.id)} />}
            <Rest
                blocks={otherBlocks(blocks, [hero, book, order, facts])}
                page={page}
                searchParams={searchParams}
                tone={PanelTone.Light}
            />
        </Panels>
    );
}
