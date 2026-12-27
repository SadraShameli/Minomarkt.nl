import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { shownPackages } from '~/blocks/bundle/bundle';
import { shownDishes } from '~/blocks/product-selection/product-selection';
import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import { PassedMessages } from '~/components/messages/passed-messages';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { HOME_ADDRESS } from '~/content/fields/address';
import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { CartScreen } from '~/features/cart/page/cart-screen';
import { readToldCoupons } from '~/features/cart/server/cart-cookie';
import { loadCart } from '~/features/cart/server/load-cart';
import { PackageRow } from '~/features/menu';
import { readPageLinks } from '~/server/content/page-links';
import { readPage } from '~/server/content/pages';
import { readMenu, readSettings } from '~/server/shop';
import { ShopItemIds, Words } from '~/views/parts/block-values';
import { firstBlock, otherBlocks } from '~/views/parts/page-blocks';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { RestPanel } from '~/views/parts/rest-panel';
import type { OuterBlockProps } from '~/views/types';

const MOST_PACKAGES = 6;
const PACKAGES = 'bundle';

const Values = z.object({
    showsExtras: z
        .boolean()
        .nullish()
        .transform((isOn) => isOn !== false),
    text: Words,
    title: Words,
});
const PackageValues = z.object({ packages: ShopItemIds, title: Words });
const HomeValues = z.object({ dishes: ShopItemIds });

async function readFavourites(): Promise<DishCard[]> {
    const [home, menu] = await Promise.all([
        readPage(HOME_ADDRESS),
        readMenu(),
    ]);
    if (home === null || home.needsPassword || isProblem(menu)) {
        return [];
    }
    const block = firstBlock(home.blocks, PageBlock.Home);
    return block === null
        ? []
        : shownDishes(HomeValues.parse(block).dishes, menu.dishes);
}

export async function Cart({
    Blocks,
    block,
    page,
    searchParams,
}: OuterBlockProps) {
    const { showsExtras, text, title } = Values.parse(block);
    const { blocks } = page;
    const [favourites, links, loaded, menu, settings, told, trail] =
        await Promise.all([
            readFavourites(),
            readPageLinks(),
            loadCart(),
            readMenu(),
            readSettings(),
            readToldCoupons(),
            readPageBreadcrumb(page).then(trailOf),
        ]);
    const addressOf = (link: PageLink): string =>
        links[link]?.address ?? `/${PAGE_LINKS[link].usualAddress}/`;
    const ordering = isProblem(settings) ? null : settings.ordering;
    const packages = firstBlock(blocks, PACKAGES);
    const chosen = packages && PackageValues.parse(packages);
    const offered =
        chosen === null || isProblem(menu)
            ? []
            : shownPackages(chosen.packages, menu.packages).slice(
                  0,
                  MOST_PACKAGES,
              );
    const rest = otherBlocks(blocks, [block, packages]);

    return (
        <>
            <Panels>
                <CartScreen
                    contactAddress={addressOf(PageLink.Contact)}
                    depositMode={ordering?.depositMode ?? DepositMode.Off}
                    favourites={favourites}
                    introduction={text}
                    loaded={loaded}
                    orderUrl={addressOf(PageLink.Order)}
                    reopensAt={ordering?.reopensAt ?? null}
                    showsExtras={showsExtras}
                    showsPickupNote={ordering?.showPickupNote ?? false}
                    title={title || 'Winkelmandje'}
                    toldCoupons={told}
                    trail={trail}
                />
                {!isProblem(menu) && offered.length > 0 && (
                    <Panel tone={PanelTone.White}>
                        <PackageRow
                            dishes={menu.dishes}
                            link={{
                                title: 'Bekijk alle pakketten',
                                url: PACKAGES_PAGE,
                            }}
                            packages={offered}
                            title={
                                (chosen?.title ?? '') || 'Bekijk onze pakketten'
                            }
                        />
                    </Panel>
                )}
                <RestPanel
                    Blocks={Blocks}
                    blocks={rest}
                    page={page}
                    searchParams={searchParams}
                />
            </Panels>
            <PassedMessages />
        </>
    );
}
