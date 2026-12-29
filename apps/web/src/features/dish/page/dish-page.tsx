import { isolated } from '@minomarkt/shared/isolated';
import type {
    Dish,
    DishReview,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ListName } from '@minomarkt/shared/values/measuring';
import { useLocale, useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import { localPathsOf, typedAddressIn } from '~/features/addresses/menu-places';
import {
    DishRow,
    ItemsNowPlace,
    MeasureViewedDish,
    MenuNowPlace,
    PackageRow,
    RowTitle,
    ShownDish,
} from '~/features/menu';
import { DishReviews } from '~/features/reviews';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';

import { DishOpening } from './dish-opening';
import { LONGEST_ROW, relatedDishes } from './related';

interface DishPageProps {
    readonly dish: Dish;
    readonly menu: Menu;
    readonly orderUrl: string;
    readonly privacyUrl: string;
    readonly reviews: readonly DishReview[];
    readonly settings: Pick<SiteSettings, 'messages' | 'ordering' | 'reviews'>;
    readonly trail: readonly TrailLink[];
}

function linkOf(
    button: Dish['relatedButton'],
    { menu, orderUrl }: Pick<DishPageProps, 'menu' | 'orderUrl'>,
    usualTitle: string,
    locale: Locale,
): PageLink {
    return button === null
        ? { title: usualTitle, url: orderUrl }
        : {
              opensNewTab: button.opensNewTab,
              title: button.text,
              url: typedAddressIn(button.address, localPathsOf(menu, locale)),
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
    const t = useTranslations('dish');
    const locale = useLocale();
    const text = usage.trim();

    return (
        <Panel>
            {text !== '' && (
                <>
                    <RowTitle>{t('usage')}</RowTitle>
                    <Enter
                        className="mt-space-16-20 max-w-[44em] text-pretty whitespace-pre-line desktop:text-[20px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {unbroken(text)}
                    </Enter>
                </>
            )}
            {productNumber && (
                <Enter
                    className="text-15-16 not-first:mt-space-14-16"
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {t('productNumber', {
                        number: isolated(productNumber, locale),
                    })}
                </Enter>
            )}
        </Panel>
    );
}

export function DishPage({
    dish,
    menu,
    orderUrl,
    privacyUrl,
    reviews,
    settings,
    trail,
}: DishPageProps) {
    const t = useTranslations('dish');
    const common = useTranslations('common');
    const locale = useLocale();
    const packages = packagesWith(dish, menu.packages);
    const related = relatedDishes(dish, menu);
    const hasUsage = dish.usage.trim() !== '' || Boolean(dish.productNumber);

    return (
        <MenuNowPlace>
            <MeasureViewedDish dish={ShownDish.parse(dish)} />
            <Panels>
                <ItemsNowPlace ids={[dish.id]}>
                    <DishOpening
                        depositMode={settings.ordering.depositMode}
                        dish={dish}
                        hasReviews={reviews.length > 0}
                        hasStockAlert={settings.messages.stockAlertConfirm}
                        key={dish.id}
                        trail={trail}
                    />
                </ItemsNowPlace>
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
                            link={{
                                title: common('allPackages'),
                                url: routes.packages,
                            }}
                            packages={packages}
                            title={t(
                                packages.length === 1
                                    ? 'inPackages.one'
                                    : 'inPackages.several',
                            )}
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
                            dishes={related.map((one) => ShownDish.parse(one))}
                            link={linkOf(
                                dish.relatedButton,
                                { menu, orderUrl },
                                common('allDishes'),
                                locale,
                            )}
                            listName={ListName.RelatedProducts}
                            text={dish.relatedText.trim() || undefined}
                            title={dish.relatedTitle.trim() || t('related')}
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
        </MenuNowPlace>
    );
}
