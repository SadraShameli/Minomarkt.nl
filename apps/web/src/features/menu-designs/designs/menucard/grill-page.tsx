import type { Id } from '@minomarkt/shared/shapes/basics';

import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import {
    CaptionPlace,
    DishPhoto,
    FillingPhoto,
} from '~/features/menu-designs/kit/photos';
import { PriceBadge } from '~/features/menu-designs/kit/price-badge';
import { sectionsOf } from '~/features/menu-designs/menu/sections';

import {
    CardColumn,
    CardDivider,
    CardPage,
    type CardSource,
    LABEL,
    QUIET,
} from './card-page';
import { CardSections } from './card-section';

interface GrillPageProps extends CardSource {
    readonly columns: Readonly<Record<'left' | 'right', readonly Id[]>>;
}

export function GrillPage({ columns, menu, values }: GrillPageProps) {
    const leftIds = values.menucard_grill_left_categories;
    const described = values.menucard_described_categories;
    const [dish] = menu.itemsById(values.menucard_grill_photo);

    return (
        <CardPage
            aside={
                <div className="flex items-center gap-[12px]">
                    <span className="flex flex-col gap-[3px] text-end">
                        <span className={LABEL}>
                            {values.menucard_halal_title}
                        </span>
                        <span className={QUIET}>
                            {values.menucard_halal_note}
                        </span>
                    </span>
                    <HalalSeal className="size-[48px]" />
                </div>
            }
            business={menu.business}
            title={values.menucard_grill_title}
        >
            <CardColumn>
                <CardSections
                    describedCategories={described}
                    sections={sectionsOf(menu, columns.left)}
                />
                <FillingPhoto
                    item={menu.photoBelow(
                        leftIds,
                        new Set(dish ? [dish.id] : []),
                    )}
                />
            </CardColumn>
            <CardDivider />
            <CardColumn>
                {dish && (
                    <div className="relative mb-[4px] h-[232px] flex-none">
                        <DishPhoto
                            captionPlace={CaptionPlace.Inside}
                            className="size-full [--kit-photo-tilt:2.5deg]"
                            hasName
                            item={dish}
                        />
                        <PriceBadge
                            className="absolute end-[4px] -bottom-[14px] z-2 [--kit-scale:0.38]"
                            item={dish}
                        />
                    </div>
                )}
                <CardSections
                    describedCategories={described}
                    sections={sectionsOf(menu, columns.right)}
                />
            </CardColumn>
        </CardPage>
    );
}
