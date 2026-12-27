import {
    type Dish,
    DishCard,
    type DishPage as DishPageShape,
    type Menu,
    type Package,
} from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/shapes/measuring';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import {
    DishRow,
    MeasureViewedDish,
    PackageRow,
    RowTitle,
} from '~/features/menu';
import { DishReviews } from '~/features/reviews';
import { unbroken } from '~/lib/unbroken';

import { DishOpening } from './dish-opening';

interface DishPageProps {
    readonly menu: Pick<Menu, 'dishes' | 'packages'>;
    readonly orderUrl: string;
    readonly page: DishPageShape;
    readonly privacyUrl: string;
    readonly settings: Pick<SiteSettings, 'messages' | 'ordering' | 'reviews'>;
    readonly trail: readonly TrailLink[];
}

const LONGEST_ROW = 6;
const ALL_PACKAGES = {
    title: 'Bekijk alle pakketten',
    url: PACKAGES_PAGE,
} as const;

function linkOf(button: Dish['relatedButton'], orderUrl: string): PageLink {
    return button === null
        ? { title: 'Bekijk alle gerechten', url: orderUrl }
        : {
              opensNewTab: button.opensNewTab,
              title: button.text,
              url: button.address,
          };
}

export function packagesWith(
    { id }: Pick<Dish, 'id'>,
    packages: readonly Package[],
): Package[] {
    return packages
        .filter(({ items }) => items.some(({ dishId }) => dishId === id))
        .slice(0, LONGEST_ROW);
}

function DishUsage({
    productNumber,
    usage,
}: Pick<Dish, 'productNumber' | 'usage'>) {
    const text = usage.trim();

    return (
        <Panel>
            {text !== '' && (
                <>
                    <RowTitle>Gebruiksaanwijzing</RowTitle>
                    <Enter
                        className="mt-space-16-20 max-w-[44em] text-pretty whitespace-pre-line desktop:text-[20px]"
                        effect={EntranceEffect.Text}
                        render={<p />}
                    >
                        {unbroken(text)}
                    </Enter>
                </>
            )}
            {productNumber && (
                <Enter
                    className="text-15-16 not-first:mt-space-14-16"
                    effect={EntranceEffect.Text}
                    render={<p />}
                >
                    Productnummer: {productNumber}
                </Enter>
            )}
        </Panel>
    );
}

export function DishPage({
    menu,
    orderUrl,
    page: { dish, related, reviews },
    privacyUrl,
    settings,
    trail,
}: DishPageProps) {
    const packages = packagesWith(dish, menu.packages);
    const hasUsage = dish.usage.trim() !== '' || Boolean(dish.productNumber);

    return (
        <>
            <MeasureViewedDish dish={DishCard.parse(dish)} />
            <Panels>
                <DishOpening
                    depositMode={settings.ordering.depositMode}
                    dish={dish}
                    hasReviews={reviews.length > 0}
                    hasStockAlert={settings.messages.stockAlertConfirm}
                    key={dish.id}
                    trail={trail}
                />
                {hasUsage && (
                    <DishUsage
                        productNumber={dish.productNumber}
                        usage={dish.usage}
                    />
                )}
                {packages.length > 0 && (
                    <Panel tone={PanelTone.Light}>
                        <PackageRow
                            dishes={menu.dishes}
                            link={ALL_PACKAGES}
                            packages={packages}
                            title={
                                packages.length === 1
                                    ? 'Onderdeel van dit pakket'
                                    : 'Onderdeel van deze pakketten'
                            }
                        />
                    </Panel>
                )}
                {related.length > 0 && (
                    <Panel
                        tone={
                            packages.length > 0
                                ? PanelTone.Sand
                                : PanelTone.Light
                        }
                    >
                        <DishRow
                            depositMode={settings.ordering.depositMode}
                            dishes={related}
                            link={linkOf(dish.relatedButton, orderUrl)}
                            listName={ListName.RelatedProducts}
                            text={dish.relatedText.trim() || undefined}
                            title={
                                dish.relatedTitle.trim() ||
                                'Gerelateerde gerechten'
                            }
                        />
                    </Panel>
                )}
                <Panel>
                    <DishReviews
                        dish={dish}
                        googleUrl={settings.reviews.googleUrl}
                        privacyUrl={privacyUrl}
                        reviews={reviews}
                    />
                </Panel>
            </Panels>
        </>
    );
}
