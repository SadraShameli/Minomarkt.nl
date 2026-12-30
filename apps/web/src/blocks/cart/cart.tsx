import { isProblem } from '@minomarkt/shared/shapes/answers';
import { DepositMode } from '@minomarkt/shared/values/order';
import { getLocale, getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { shownPackages } from '~/blocks/bundle/bundle';
import { shownDishes } from '~/blocks/product-selection/product-selection';
import { PassedMessages } from '~/components/messages/passed-messages';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { PageLink } from '~/content/utilities/page-link-list';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readOwnCustomer } from '~/features/account/server/own';
import { SessionPlace } from '~/features/account/server/session-place';
import { CartScreen } from '~/features/cart/page/on-demand';
import { readToldCoupons } from '~/features/cart/server/cart-cookie';
import { loadCart } from '~/features/cart/server/load-cart';
import { PackageRow, type ShownDish } from '~/features/menu';
import { OffersStrip, StripLook } from '~/features/offers';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';
import { routes } from '~/lib/routes';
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

async function readFavourites(): Promise<ShownDish[]> {
    const [home, menu] = await Promise.all([readPage(routes.home), readMenu()]);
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
    const [
        customer,
        favourites,
        links,
        loaded,
        locale,
        menu,
        settings,
        t,
        told,
        trail,
    ] = await Promise.all([
        readOwnCustomer(),
        readFavourites(),
        readPageLinks(),
        loadCart(),
        getLocale(),
        readMenu(),
        readSettings(),
        getTranslations(),
        readToldCoupons(),
        readPageBreadcrumb(page).then(trailOf),
    ]);
    const addressOf = (link: PageLink): string =>
        links[link]?.address ?? USUAL_ADDRESSES[link];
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
                <PartMessages parts={['cart']}>
                    <HandOver
                        answers={
                            loaded.kept === undefined
                                ? []
                                : [
                                      {
                                          answer: loaded,
                                          queryKey: queryKeys.cart(locale),
                                      },
                                  ]
                        }
                    >
                        <CartScreen
                            contactAddress={addressOf(PageLink.Contact)}
                            customerId={
                                isProblem(customer)
                                    ? null
                                    : customer.customer.id
                            }
                            depositMode={
                                ordering?.depositMode ?? DepositMode.Off
                            }
                            favourites={favourites}
                            introduction={text}
                            loaded={loaded}
                            orderUrl={addressOf(PageLink.Order)}
                            reopensAt={ordering?.reopensAt ?? null}
                            showsExtras={showsExtras}
                            showsPickupNote={ordering?.showPickupNote ?? false}
                            title={title || t('frame.cart')}
                            toldCoupons={told}
                            trail={trail}
                        />
                    </HandOver>
                </PartMessages>
                {!isProblem(menu) && offered.length > 0 && (
                    <Panel tone={PanelTone.White}>
                        <PackageRow
                            dishes={menu.dishes}
                            link={{
                                title: t('common.allPackages'),
                                url: routes.packages,
                            }}
                            packages={offered}
                            title={(chosen?.title ?? '') || t('cart.packages')}
                        />
                    </Panel>
                )}
                <OffersStrip look={StripLook.Bag} />
                <RestPanel
                    Blocks={Blocks}
                    blocks={rest}
                    page={page}
                    searchParams={searchParams}
                />
            </Panels>
            <PassedMessages />
            <SessionPlace
                signInAddress={accountAddress(AccountSection.Overview)}
            />
        </>
    );
}
