import type { Id } from '@minomarkt/shared/shapes/basics';

import type { grillmenuSettings } from '~/content/designs/grillmenu';
import type { DesignSource } from '~/features/menu-designs/designs/design';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import {
    GroupedItems,
    Legend,
    SectionTitle,
} from '~/features/menu-designs/kit/items/index';
import { OpeningHours } from '~/features/menu-designs/kit/opening-hours';
import {
    DishPhoto,
    FillingPhoto,
    ShopLogo,
} from '~/features/menu-designs/kit/photos';
import { PriceBadge } from '~/features/menu-designs/kit/price-badge';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import { sectionsOf } from '~/features/menu-designs/menu/sections';
import { cn } from '~/lib/utils';

import { LABEL, LINE, SHEET, STRONG } from './looks';

const COLUMNS =
    'grid grid-cols-[minmax(0,1fr)_minmax(0,1.07fr)_minmax(0,1fr)] gap-x-[18px]';
const DETAIL = 'text-[12px] leading-[1.35] font-medium text-kit-quiet';

interface BackColumnProps {
    readonly categoryIds: readonly Id[];
    readonly featured?: MenuItem | null;
    readonly filling: MenuItem | null;
    readonly menu: MenuIndex;
}

function FeaturedDish({ item }: { readonly item: MenuItem }) {
    return (
        <figure className="relative flex min-h-[120px] flex-[1_1_0%] flex-col gap-[10px] pt-[6px]">
            <DishPhoto className="min-h-0 w-full flex-[1_1_0%]" item={item} />
            <figcaption className="text-kit-ink pe-[80px] text-[13px] font-bold">
                {item.title}
            </figcaption>
            <PriceBadge
                className="absolute end-[4px] bottom-[4px] z-2 [--kit-scale:0.33]"
                item={item}
            />
        </figure>
    );
}

function BackColumn({
    categoryIds,
    featured = null,
    filling,
    menu,
}: BackColumnProps) {
    return (
        <div
            className="flex min-h-0 min-w-0 flex-col gap-[calc(26px*var(--kit-fit,1))] overflow-hidden"
            data-fit-column
        >
            {sectionsOf(menu, categoryIds).map(({ category, items }) => (
                <section
                    className="flex flex-col [--kit-title-size:16px] [--kit-title-space:4px]"
                    key={category.id}
                >
                    <SectionTitle hasLine title={category.name} />
                    <GroupedItems items={items} />
                </section>
            ))}
            <FillingPhoto item={filling} />
            {featured && <FeaturedDish item={featured} />}
        </div>
    );
}

function idsOf(...items: readonly (MenuItem | null)[]): ReadonlySet<Id> {
    return new Set(items.flatMap((item) => item?.id ?? []));
}

interface GrillMenuBackProps extends DesignSource<typeof grillmenuSettings> {
    readonly columns: Readonly<
        Record<'left' | 'middle' | 'right', readonly Id[]>
    >;
}

export function GrillMenuBack({
    columns,
    menu,
    t,
    values,
}: GrillMenuBackProps) {
    const { business } = menu;
    const {
        grillmenu_back_left_categories: left,
        grillmenu_back_middle_categories: middle,
        grillmenu_back_right_categories: right,
    } = values;
    const [featured = null] = menu.itemsById(values.grillmenu_back_photo);
    const leftPhoto = menu.photoBelow(left, idsOf(featured));
    const middlePhoto = menu.photoBelow(middle, idsOf(featured, leftPhoto));
    const rightPhoto = featured
        ? null
        : menu.photoBelow(right, idsOf(leftPhoto, middlePhoto));

    return (
        <Sheet className={SHEET}>
            <div
                className={cn(
                    COLUMNS,
                    'min-h-0 flex-[1_1_0%] px-[34px] pt-[32px] pb-[18px]',
                )}
            >
                <BackColumn
                    categoryIds={columns.left}
                    filling={leftPhoto}
                    menu={menu}
                />
                <BackColumn
                    categoryIds={columns.middle}
                    filling={middlePhoto}
                    menu={menu}
                />
                <BackColumn
                    categoryIds={columns.right}
                    featured={featured}
                    filling={rightPhoto}
                    menu={menu}
                />
            </div>
            <footer
                className={cn(
                    COLUMNS,
                    'bg-kit-tint gap-y-[12px] px-[34px] pt-[18px] pb-[24px]',
                )}
                data-screen-theme={ScreenTheme.Light}
            >
                <div className="flex min-w-0 flex-col gap-[3px]">
                    <span className="mb-[8px] flex items-center gap-[14px]">
                        <ShopLogo
                            business={business}
                            className="block h-[54px] w-auto"
                        />
                        <HalalSeal className="size-[54px]" />
                    </span>
                    <span className={STRONG}>{business.name}</span>
                    <span className={DETAIL}>{business.addressLine}</span>
                    <span className={DETAIL}>{business.locality}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-[6px]">
                    <span className={LABEL}>{t('orderAndPickUp')}</span>
                    <span className="text-kit-ink text-[26px] leading-none font-bold tracking-[-0.01em] tabular-nums">
                        {business.phone}
                    </span>
                    <span className={STRONG}>{business.siteHost}</span>
                    <span className={DETAIL}>
                        {t('orOrderVia', {
                            service: business.deliveryService,
                        })}
                    </span>
                </div>
                <OpeningHours groups={business.openingGroups} isStacked />
                <div className={cn(LINE, 'col-span-full')}>
                    <span className="inline-flex items-center gap-[14px]">
                        {values.grillmenu_tagline}
                        <Legend />
                    </span>
                </div>
            </footer>
        </Sheet>
    );
}
